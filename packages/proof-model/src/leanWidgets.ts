import type { DocumentRange } from './types';

/**
 * Content of a Lean widget, reduced by the bridge to what can be drawn without
 * running any code: known elements, known attributes, text.
 */
export type LeanWidgetNode =
  | {
      kind: 'element';
      tag: string;
      /** React attribute names. */
      attributes: Record<string, string>;
      style: Record<string, string | number>;
      children: LeanWidgetNode[];
    }
  | { kind: 'text'; text: string }
  /** Lean code, as Lean printed it. */
  | { kind: 'code'; text: string }
  /** Markdown source: shown as it is, never interpreted. */
  | { kind: 'markdown'; text: string }
  /** Component whose own JavaScript would be needed; its children are kept. */
  | { kind: 'component'; children: LeanWidgetNode[] };

/** What was left out of a widget, so that the reader is never misled. */
export type LeanWidgetOmission =
  'component' | 'external-resource' | 'interaction' | 'unknown-content' | 'too-large';

export interface LeanWidgetView {
  /** Declaration of the widget in Lean, such as `ProofWidgets.HtmlDisplayPanel`. */
  name: string;
  /** Shown at a position, or part of a message such as the one of `#html`. */
  source: 'panel' | 'message';
  range: DocumentRange | null;
  /** Null when the widget only exists as JavaScript, which is never run. */
  content: LeanWidgetNode | null;
  /** Text Lean gives to editors without widgets. */
  alternative: string | null;
  omissions: LeanWidgetOmission[];
}

export interface LeanWidgetsResponse {
  documentVersion: number;
  widgets: LeanWidgetView[];
}
