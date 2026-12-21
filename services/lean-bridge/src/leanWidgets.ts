import type {
  DocumentRange,
  LeanWidgetNode,
  LeanWidgetOmission,
  LeanWidgetView,
} from '@lvl/proof-model';
import { extractPlainTextFromTaggedText } from '@lvl/lean-protocol';

/**
 * Widgets of Lean and ProofWidgets4, without their JavaScript. A widget is a module
 * written by a library plus data; `HtmlDisplay` only draws its data, a tree of HTML
 * and SVG. That tree is rebuilt here from closed lists: whatever is not listed is
 * left out and reported, never passed on.
 */
const HTML_WIDGETS = new Set(['ProofWidgets.HtmlDisplay', 'ProofWidgets.HtmlDisplayPanel']);

const ELEMENTS = new Set(
  (
    'b blockquote br caption code dd details div dl dt em h1 h2 h3 h4 h5 h6 hr i kbd li ol p pre s ' +
    'small span strong sub summary sup table tbody td tfoot th thead tr u ul var ' +
    'circle ellipse g line path polygon polyline rect svg text tspan'
  ).split(' '),
);
const VOID_ELEMENTS = new Set(['br', 'hr']);
/** Drawn as plain text blocks: their action is what is left out. */
const INERT_ELEMENTS: Record<string, LeanWidgetOmission> = {
  a: 'interaction',
  button: 'interaction',
  form: 'interaction',
  label: 'interaction',
};
const EXTERNAL_ELEMENTS = new Set(['audio', 'image', 'img', 'picture', 'video']);

const byPlainName = (names: string) =>
  new Map(names.split(' ').map((name) => [name.toLowerCase(), name]));
const plainName = (name: string) => name.replace(/-/g, '').toLowerCase();

/** `class` and `id` are absent on purpose: they would reach the styles of the page. */
const ATTRIBUTES = byPlainName(
  'colSpan cx cy d dominantBaseline dx dy fill fillOpacity fillRule fontFamily fontSize ' +
    'fontStyle fontWeight height opacity points preserveAspectRatio r rowSpan rx ry stroke ' +
    'strokeDasharray strokeLinecap strokeLinejoin strokeOpacity strokeWidth textAnchor title ' +
    'transform viewBox width x x1 x2 y y1 y2',
);
/** Without effect here: leaving them out hides nothing from the reader. */
const SILENT_ATTRIBUTES = new Set(['class', 'classname', 'id', 'key', 'xmlns', 'version', 'open']);
const STYLES = byPlainName(
  'alignItems background backgroundColor border borderBottom borderCollapse borderColor ' +
    'borderLeft borderRadius borderRight borderSpacing borderStyle borderTop borderWidth color ' +
    'columnGap display fill flex flexDirection flexWrap fontFamily fontSize fontStyle fontWeight ' +
    'gap gridTemplateColumns gridTemplateRows height justifyContent lineHeight margin marginBottom ' +
    'marginLeft marginRight marginTop maxHeight maxWidth minHeight minWidth opacity overflow ' +
    'padding paddingBottom paddingLeft paddingRight paddingTop rowGap stroke strokeWidth ' +
    'textAlign textDecoration transform verticalAlign whiteSpace width',
);
/** Values that load something, or escape the declaration they are written in. */
const UNSAFE_VALUE = /url\s*\(|image\s*\(|image-set|expression|var\s*\(|attr\s*\(|[\\;{}<>@]/i;

const MAX_WIDGETS = 20;
const MAX_NODES = 4000;
const MAX_DEPTH = 60;
const MAX_CHARACTERS = 400_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

class Reducer {
  public readonly omissions = new Set<LeanWidgetOmission>();
  private nodes = 0;
  private characters = 0;

  private fits(text: string): boolean {
    this.characters += text.length;
    if (this.characters > MAX_CHARACTERS) {
      this.omissions.add('too-large');
      return false;
    }
    return true;
  }

  private leave(omission: LeanWidgetOmission): LeanWidgetNode[] {
    this.omissions.add(omission);
    return [];
  }

  private text(kind: 'text' | 'code' | 'markdown', text: string): LeanWidgetNode[] {
    return this.fits(text) ? [{ kind, text }] : [];
  }

  private list(children: unknown, depth: number): LeanWidgetNode[] {
    return Array.isArray(children) ? children.flatMap((child) => this.reduce(child, depth)) : [];
  }

  /** The `Html` type of ProofWidgets: `text`, `element` or `component`. */
  public reduce(html: unknown, depth = 0): LeanWidgetNode[] {
    this.nodes += 1;
    if (this.nodes > MAX_NODES || depth > MAX_DEPTH) {
      return this.leave('too-large');
    }
    if (!isRecord(html)) {
      return this.leave('unknown-content');
    }
    if (typeof html.text === 'string') {
      return this.text('text', html.text);
    }
    if (Array.isArray(html.element)) {
      const [tag, attributes, children] = html.element as unknown[];
      return typeof tag === 'string'
        ? this.element(tag, attributes, children, depth)
        : this.leave('unknown-content');
    }
    if (Array.isArray(html.component)) {
      const [, , props, children] = html.component as unknown[];
      return this.component(props, children, depth);
    }
    return this.leave('unknown-content');
  }

  /** Lean only names a component by the hash of its code: its data tells what to show. */
  private component(props: unknown, children: unknown, depth: number): LeanWidgetNode[] {
    if (isRecord(props) && typeof props.contents === 'string') {
      return this.text('markdown', props.contents);
    }
    if (isRecord(props) && isRecord(props.fmt)) {
      return this.text('code', extractPlainTextFromTaggedText(props.fmt));
    }
    if (isRecord(props) && isRecord(props.html)) {
      return this.reduce(props.html, depth + 1);
    }
    this.omissions.add('component');
    return [{ kind: 'component', children: this.list(children, depth + 1) }];
  }

  private element(
    tag: string,
    rawAttributes: unknown,
    children: unknown,
    depth: number,
  ): LeanWidgetNode[] {
    const pairs = (Array.isArray(rawAttributes) ? rawAttributes : []).filter(
      (pair): pair is [string, unknown] => Array.isArray(pair) && typeof pair[0] === 'string',
    );
    if (EXTERNAL_ELEMENTS.has(tag)) {
      this.omissions.add('external-resource');
      const alt = pairs.find(([name]) => name === 'alt')?.[1];
      return typeof alt === 'string' && alt ? this.text('text', `[${alt}]`) : [];
    }
    const inert = INERT_ELEMENTS[tag];
    if (inert && Object.hasOwn(INERT_ELEMENTS, tag)) {
      this.omissions.add(inert);
    } else if (!ELEMENTS.has(tag)) {
      return this.leave('unknown-content');
    }
    const attributes: Record<string, string> = {};
    const style: Record<string, string | number> = {};
    for (const [name, value] of pairs) {
      if (name === 'style') {
        this.style(value, style);
      } else {
        this.attribute(name, value, attributes);
      }
    }
    return [
      {
        kind: 'element',
        tag: inert ? 'span' : tag,
        attributes: inert ? {} : attributes,
        style,
        children: VOID_ELEMENTS.has(tag) ? [] : this.list(children, depth + 1),
      },
    ];
  }

  private attribute(name: string, value: unknown, attributes: Record<string, string>): void {
    const plain = plainName(name);
    const known = ATTRIBUTES.get(plain);
    if (known) {
      const text = typeof value === 'number' ? String(value) : value;
      if (typeof text === 'string' && (known === 'title' || !UNSAFE_VALUE.test(text))) {
        if (this.fits(text)) {
          attributes[known] = text;
        }
        return;
      }
    } else if (SILENT_ATTRIBUTES.has(plain)) {
      return;
    }
    this.omissions.add(plain.startsWith('on') ? 'interaction' : 'unknown-content');
  }

  private style(value: unknown, style: Record<string, string | number>): void {
    if (!isRecord(value)) {
      this.omissions.add('unknown-content');
      return;
    }
    for (const [name, raw] of Object.entries(value)) {
      const known = STYLES.get(plainName(name));
      const isSafe =
        typeof raw === 'number' ||
        (typeof raw === 'string' && raw.length <= 300 && !UNSAFE_VALUE.test(raw));
      if (known && isSafe) {
        style[known] = raw;
      } else {
        this.omissions.add('unknown-content');
      }
    }
  }
}

const rangeOf = (value: unknown): DocumentRange | null => {
  const range = value as DocumentRange | undefined;
  return Number.isInteger(range?.start?.line) && Number.isInteger(range?.end?.line) ? range! : null;
};

function toView(
  instance: Record<string, unknown>,
  source: LeanWidgetView['source'],
  range: DocumentRange | null,
  alternative: string | null,
): LeanWidgetView {
  const name = typeof instance.id === 'string' ? instance.id.slice(0, 300) : '?';
  const reducer = new Reducer();
  const html = isRecord(instance.props) ? instance.props.html : undefined;
  let content: LeanWidgetNode | null = null;
  if (HTML_WIDGETS.has(name) && html !== undefined) {
    const nodes = reducer.reduce(html);
    content =
      nodes.length === 1
        ? nodes[0]!
        : { kind: 'element', tag: 'div', attributes: {}, style: {}, children: nodes };
  } else {
    reducer.omissions.add('component');
  }
  return { name, source, range, content, alternative, omissions: [...reducer.omissions] };
}

/** Widgets inside a structured message, wherever it nests them. */
function embeddedWidgets(
  message: unknown,
  depth = 0,
): { instance: Record<string, unknown>; alternative: string }[] {
  if (depth > 100) {
    return [];
  }
  if (Array.isArray(message)) {
    return message.flatMap((part) => embeddedWidgets(part, depth + 1));
  }
  if (!isRecord(message)) {
    return [];
  }
  if (isRecord(message.widget) && isRecord(message.widget.wi)) {
    return [
      { instance: message.widget.wi, alternative: plainMessage(message.widget.alt).slice(0, 2000) },
    ];
  }
  return Object.values(message).flatMap((part) => embeddedWidgets(part, depth + 1));
}

/** Text of a message: unlike in code, the text of an `expr` is inside its tag. */
function plainMessage(message: unknown): string {
  if (isRecord(message) && Array.isArray(message.tag)) {
    const [embed, rest] = message.tag as unknown[];
    return isRecord(embed) && embed.expr !== undefined
      ? extractPlainTextFromTaggedText(embed.expr)
      : plainMessage(rest);
  }
  if (isRecord(message) && Array.isArray(message.append)) {
    return message.append.map(plainMessage).join('');
  }
  return extractPlainTextFromTaggedText(message);
}

/** Answers of `getWidgets` and `getInteractiveDiagnostics`, ready to be drawn. */
export function readLeanWidgets(panels: unknown, messages: unknown): LeanWidgetView[] {
  const instances = isRecord(panels) && Array.isArray(panels.widgets) ? panels.widgets : [];
  const views = instances
    .filter(isRecord)
    .slice(0, MAX_WIDGETS)
    .map((instance) => toView(instance, 'panel', rangeOf(instance.range), null));
  for (const diagnostic of Array.isArray(messages) ? messages : []) {
    if (!isRecord(diagnostic)) {
      continue;
    }
    for (const { instance, alternative } of embeddedWidgets(diagnostic.message)) {
      if (views.length < MAX_WIDGETS) {
        views.push(toView(instance, 'message', rangeOf(diagnostic.range), alternative || null));
      }
    }
  }
  return views;
}
