import type { FlowDictionary } from '@lvl/i18n';
import type { FlowStatus, ProjectGraph, ValidationFlow } from '@lvl/proof-model';
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, type FlowLayout } from './layout';
import { fill, kindLabel, nodeSummary, nodeTitle, relationLabel } from './presentation';

/**
 * Picture of a map, described once and drawn twice: as SVG text, or on a canvas for
 * PNG. Loading the SVG into an image would need a wider security policy on desktop.
 */
export type Shape =
  | {
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      radius: number;
      fill: string;
      stroke: string | null;
      dashed: boolean;
    }
  | { type: 'path'; d: string; fill: string | null; stroke: string | null; dashed: boolean }
  | {
      type: 'text';
      x: number;
      y: number;
      text: string;
      size: number;
      bold: boolean;
      mono: boolean;
      fill: string;
      anchor: 'start' | 'middle' | 'end';
      /** Keeps the text readable over a line. */
      halo: boolean;
    };

/** Text of the AI assistant about an element, exported apart from what Lean reported. */
export interface MapExplanation {
  nodeId: string;
  text: string;
  model: string | null;
  /** The element, or the document, changed since it was written. */
  forEarlierVersion: boolean;
}

export interface Scene {
  title: string;
  width: number;
  height: number;
  shapes: Shape[];
}

const COLORS: Record<FlowStatus, string> = {
  validated: '#047857',
  'in-progress': '#1d4ed8',
  error: '#b91c1c',
  warning: '#92400e',
  unverified: '#475569',
  'not-applicable': '#64748b',
  pedagogical: '#6d28d9',
  ai: '#a21caf',
};
const INK = '#0f172a';
const MUTED = '#475569';
const LINE = '#94a3b8';
const MARGIN = 32;
const HEADER = 92;
const LINE_HEIGHT = 17;
/** Average widths, on the safe side: no font is measured. */
const MONO_CHARACTERS = 25;
const SANS_CHARACTERS = 34;

const cut = (text: string, length: number) => {
  const characters = [...text.replace(/\s+/g, ' ').trim()];
  return characters.length <= length
    ? characters.join('')
    : `${characters.slice(0, length - 1).join('')}…`;
};

/** Two lines at most, cut at a space when there is one. */
function wrap(text: string, length: number): string[] {
  const flat = text.replace(/\s+/g, ' ').trim();
  const characters = [...flat];
  if (characters.length <= length) {
    return [flat];
  }
  const space = characters.lastIndexOf(' ', length);
  const end = space > length / 2 ? space : length;
  return [characters.slice(0, end).join(''), cut(characters.slice(end).join(''), length)];
}

/** Lines of a long text, its own line breaks kept. */
function paragraph(text: string, length: number): string[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const lines: string[] = [];
    let rest = [...line.trimEnd()];
    while (rest.length > length) {
      const space = rest.lastIndexOf(' ', length);
      const end = space > 0 ? space : length;
      lines.push(rest.slice(0, end).join(''));
      rest = rest.slice(space > 0 ? end + 1 : end);
    }
    return [...lines, rest.join('')];
  });
}

export const mapName = (flow: ValidationFlow | ProjectGraph, t: FlowDictionary): string =>
  'scope' in flow ? (flow.relativePath ?? t.levels.project) : flow.declaration.name;

/** The visible map: folded branches stay folded, and say how much they hide. */
export function buildScene(
  flow: ValidationFlow | ProjectGraph,
  layout: FlowLayout,
  t: FlowDictionary,
  explanations: readonly MapExplanation[] = [],
): Scene {
  const shapes: Shape[] = [];
  const text = (
    x: number,
    y: number,
    value: string,
    options: Partial<Omit<Extract<Shape, { type: 'text' }>, 'type' | 'x' | 'y' | 'text'>> = {},
  ) =>
    shapes.push({
      type: 'text',
      x,
      y,
      text: value,
      size: 12,
      bold: false,
      mono: false,
      fill: INK,
      anchor: 'start',
      halo: false,
      ...options,
    });

  const title = mapName(flow, t);
  const width = Math.max(560, layout.width) + 2 * MARGIN;
  const mapHeight = layout.height + HEADER + 2 * MARGIN;
  const blocks = explanations.flatMap((explanation) => {
    const node = flow.nodes.find((candidate) => candidate.id === explanation.nodeId);
    return node
      ? [
          {
            title: `${kindLabel(node, t)} · ${node.kind === 'validation' ? node.label : nodeTitle(node, t)}`,
            note: [
              explanation.model ? fill(t.ai.writtenBy, { model: explanation.model }) : '',
              explanation.forEarlierVersion ? t.export.aiEarlier : '',
            ]
              .filter(Boolean)
              .join(' '),
            lines: paragraph(explanation.text, Math.floor((width - 2 * MARGIN - 24) / 6.8)),
          },
        ]
      : [];
  });
  const height =
    mapHeight +
    (blocks.length > 0
      ? 48 + blocks.reduce((sum, block) => sum + 62 + block.lines.length * LINE_HEIGHT, 0)
      : 0);
  shapes.push({
    type: 'rect',
    x: 0,
    y: 0,
    width,
    height,
    radius: 0,
    fill: '#ffffff',
    stroke: null,
    dashed: false,
  });
  text(MARGIN, MARGIN + 14, cut(title, Math.floor(width / 13)), {
    size: 18,
    bold: true,
    mono: true,
  });
  text(
    MARGIN,
    MARGIN + 36,
    fill(flow.documentVersion === null ? t.inspector.readAt : t.inspector.version, {
      version: flow.documentVersion ?? '',
      time: new Date(flow.capturedAt).toLocaleString(),
    }),
    { fill: MUTED },
  );
  text(MARGIN, MARGIN + 54, flow.freshness === 'stale' ? t.export.stale : t.export.notAProof, {
    fill: flow.freshness === 'stale' ? COLORS.warning : MUTED,
    bold: flow.freshness === 'stale',
  });

  const left = MARGIN + Math.max(0, (width - 2 * MARGIN - layout.width) / 2);
  const top = MARGIN + HEADER;
  const labels: { x: number; y: number; text: string }[] = [];
  for (const edge of layout.edges) {
    const from = layout.byId.get(edge.from)!;
    const to = layout.byId.get(edge.to)!;
    const x1 = left + from.x + FLOW_NODE_WIDTH / 2;
    const y1 = top + from.y + FLOW_NODE_HEIGHT;
    const x2 = left + to.x + FLOW_NODE_WIDTH / 2;
    const y2 = top + to.y - 3;
    const bend = Math.max(24, (y2 - y1) / 2);
    shapes.push(
      {
        type: 'path',
        d: `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${y2 - bend}, ${x2} ${y2 - 8}`,
        fill: null,
        stroke: LINE,
        dashed: edge.provenance.category === 'unavailable',
      },
      {
        type: 'path',
        d: `M ${x2 - 5} ${y2 - 10} L ${x2 + 5} ${y2 - 10} L ${x2} ${y2} Z`,
        fill: LINE,
        stroke: null,
        dashed: false,
      },
    );
    // In a graph the relations cross: their labels would be unreadable.
    if (layout.mode === 'tree') {
      labels.push({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 + 4, text: relationLabel(edge, t) });
    }
  }
  labels.forEach((label) =>
    text(label.x, label.y, label.text, { size: 11, fill: MUTED, anchor: 'middle', halo: true }),
  );

  for (const item of layout.nodes) {
    const { node } = item;
    const x = left + item.x;
    const y = top + item.y;
    const color = COLORS[node.status];
    shapes.push(
      {
        type: 'rect',
        x,
        y,
        width: FLOW_NODE_WIDTH,
        height: FLOW_NODE_HEIGHT,
        radius: 8,
        fill: '#ffffff',
        stroke: LINE,
        dashed: flow.freshness === 'stale',
      },
      {
        type: 'rect',
        x,
        y: y + 6,
        width: 4,
        height: FLOW_NODE_HEIGHT - 12,
        radius: 2,
        fill: color,
        stroke: null,
        dashed: false,
      },
    );
    text(x + 13, y + 19, cut(kindLabel(node, t), 17), { size: 11, fill: MUTED });
    text(x + FLOW_NODE_WIDTH - 10, y + 19, t.statuses[node.status], {
      size: 11,
      bold: true,
      fill: color,
      anchor: 'end',
    });
    if (node.kind !== 'validation') {
      wrap(nodeTitle(node, t), MONO_CHARACTERS).forEach((line, index) =>
        text(x + 13, y + 41 + index * 17, line, { size: 13, mono: true }),
      );
    }
    text(x + 13, y + FLOW_NODE_HEIGHT - 11, cut(nodeSummary(node, t), SANS_CHARACTERS), {
      size: 11,
      fill: MUTED,
    });
    if (item.collapsed) {
      const label = fill(t.canvas.hidden, { count: item.hiddenCount });
      text(x + FLOW_NODE_WIDTH / 2, y + FLOW_NODE_HEIGHT + 14, `+ ${label}`, {
        size: 11,
        bold: true,
        anchor: 'middle',
        halo: true,
      });
    }
  }
  if (blocks.length > 0) {
    // Below the map, in its own frames: never mixed with what Lean reported.
    let y = mapHeight;
    text(MARGIN, y + 14, t.export.aiTitle, { size: 14, bold: true, fill: COLORS.ai });
    y += 32;
    for (const block of blocks) {
      const blockHeight = 48 + block.lines.length * LINE_HEIGHT;
      shapes.push({
        type: 'rect',
        x: MARGIN,
        y,
        width: width - 2 * MARGIN,
        height: blockHeight,
        radius: 8,
        fill: '#fdf4ff',
        stroke: COLORS.ai,
        dashed: true,
      });
      text(MARGIN + 12, y + 20, cut(block.title, Math.floor((width - 2 * MARGIN) / 8)), {
        bold: true,
      });
      text(MARGIN + 12, y + 36, block.note, { size: 11, fill: MUTED });
      block.lines.forEach((line, index) =>
        text(MARGIN + 12, y + 56 + index * LINE_HEIGHT, line, {}),
      );
      y += blockHeight + 14;
    }
  }
  return { title, width, height, shapes };
}

const SANS = 'system-ui, sans-serif';
const MONO = 'ui-monospace, monospace';
const DASH = [6, 5];

/** Lean texts are data: nothing in them may become markup. */
const escapeXml = (value: string) =>
  value
    // Characters XML forbids, even escaped.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '\ufffd')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function sceneToSvg(scene: Scene): string {
  const body = scene.shapes.map((shape) => {
    const dash = 'dashed' in shape && shape.dashed ? ` stroke-dasharray="${DASH.join(' ')}"` : '';
    switch (shape.type) {
      case 'rect':
        return `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}" rx="${shape.radius}" fill="${shape.fill}"${shape.stroke ? ` stroke="${shape.stroke}"` : ''}${dash}/>`;
      case 'path':
        return `<path d="${shape.d}" fill="${shape.fill ?? 'none'}"${shape.stroke ? ` stroke="${shape.stroke}" stroke-width="1.75"` : ''}${dash}/>`;
      case 'text':
        return `<text x="${shape.x}" y="${shape.y}" font-family="${shape.mono ? MONO : SANS}" font-size="${shape.size}"${shape.bold ? ' font-weight="600"' : ''} text-anchor="${shape.anchor}" fill="${shape.fill}"${shape.halo ? ' stroke="#ffffff" stroke-width="4" paint-order="stroke"' : ''}>${escapeXml(shape.text)}</text>`;
    }
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}" height="${scene.height}" viewBox="0 0 ${scene.width} ${scene.height}">`,
    `<title>${escapeXml(scene.title)}</title>`,
    ...body,
    '</svg>',
    '',
  ].join('\n');
}

const MAX_SIDE = 8000;
const MAX_PIXELS = 40_000_000;

/** Twice the size on screen, less for a map no browser could draw. */
export function pngScale({ width, height }: Pick<Scene, 'width' | 'height'>): number {
  return Math.min(2, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_PIXELS / (width * height)));
}

export async function sceneToPng(scene: Scene): Promise<Blob> {
  const scale = pngScale(scene);
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(scene.width * scale);
  canvas.height = Math.floor(scene.height * scale);
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('No canvas');
  }
  context.scale(scale, scale);
  context.lineJoin = 'round';
  for (const shape of scene.shapes) {
    context.setLineDash('dashed' in shape && shape.dashed ? DASH : []);
    if (shape.type === 'text') {
      context.font = `${shape.bold ? '600 ' : ''}${shape.size}px ${shape.mono ? MONO : SANS}`;
      context.textAlign = shape.anchor === 'middle' ? 'center' : shape.anchor;
      if (shape.halo) {
        context.lineWidth = 4;
        context.strokeStyle = '#ffffff';
        context.strokeText(shape.text, shape.x, shape.y);
      }
      context.fillStyle = shape.fill;
      context.fillText(shape.text, shape.x, shape.y);
      continue;
    }
    let path: Path2D;
    if (shape.type === 'rect') {
      path = new Path2D();
      path.roundRect(shape.x, shape.y, shape.width, shape.height, shape.radius);
    } else {
      path = new Path2D(shape.d);
    }
    if (shape.fill) {
      context.fillStyle = shape.fill;
      context.fill(path);
    }
    if (shape.stroke) {
      context.lineWidth = shape.type === 'rect' ? 1 : 1.75;
      context.strokeStyle = shape.stroke;
      context.stroke(path);
    }
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Empty image'))), 'image/png'),
  );
}

/**
 * Everything the map holds, folded branches included. Document addresses are left
 * out: they give away the folders of the reader. Messages of Lean are kept as they are.
 */
export function mapToJson(
  flow: ValidationFlow | ProjectGraph,
  exportedAt: string,
  explanations: readonly MapExplanation[] = [],
): string {
  const withoutAddress = (key: string, value: unknown) =>
    key === 'documentUri' ? undefined : value;
  return `${JSON.stringify(
    {
      format: 'lean-visual-lab/validation-map',
      formatVersion: 1,
      exportedAt,
      map: flow,
      // Outside the map, which only holds what comes from Lean.
      ...(explanations.length > 0
        ? {
            aiExplanations: explanations.map((explanation) => ({
              ...explanation,
              origin: 'ai-proposal',
              verifiedByLean: false,
            })),
          }
        : {}),
    },
    withoutAddress,
    2,
  )}\n`;
}

/** Safe on every system, and still recognizable. */
export function exportFileName(name: string, extension: string, now: Date): string {
  const safe = name
    .replace(/[^\p{L}\p{N}._-]+/gu, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80);
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${safe || 'map'}-${stamp}.${extension}`;
}
