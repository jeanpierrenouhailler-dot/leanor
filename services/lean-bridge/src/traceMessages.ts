import { extractPlainTextFromTaggedText } from '@lvl/lean-protocol';

/**
 * A client that accepts widgets gets "(trace)" in place of each trace in a plain
 * diagnostic. Lean keeps the content in its structured answer: it is written back
 * here, laid out the way Lean prints it.
 */
export const TRACE_PLACEHOLDER = '(trace)';

/** Reads the children of a trace that Lean only sends on demand. */
export type ReadLazyChildren = (reference: unknown) => Promise<unknown>;

const MAX_TRACES = 3000;
const MAX_CHARACTERS = 400_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

class TraceWriter {
  private traces = 0;
  private characters = 0;

  public constructor(private readonly readLazy: ReadLazyChildren) {}

  /** Text of each outermost trace of a message, in order. */
  public async outermost(message: unknown): Promise<string[]> {
    if (isRecord(message) && Array.isArray(message.append)) {
      const texts: string[] = [];
      for (const part of message.append) {
        texts.push(...(await this.outermost(part)));
      }
      return texts;
    }
    if (isRecord(message) && Array.isArray(message.tag)) {
      const [embed, rest] = message.tag as unknown[];
      if (isRecord(embed) && isRecord(embed.trace)) {
        return [await this.trace(embed.trace)];
      }
      return isRecord(embed) && isRecord(embed.widget)
        ? this.outermost(embed.widget.alt)
        : this.outermost(rest);
    }
    return [];
  }

  private async text(message: unknown): Promise<string> {
    if (isRecord(message) && Array.isArray(message.append)) {
      let text = '';
      for (const part of message.append) {
        text += await this.text(part);
      }
      return text;
    }
    if (isRecord(message) && Array.isArray(message.tag)) {
      const [embed, rest] = message.tag as unknown[];
      if (isRecord(embed)) {
        if (isRecord(embed.trace)) {
          return this.trace(embed.trace);
        }
        if (isRecord(embed.widget)) {
          return this.text(embed.widget.alt);
        }
        if (isRecord(embed.goal)) {
          return `⊢ ${extractPlainTextFromTaggedText(embed.goal.type)}`;
        }
        if (embed.expr !== undefined) {
          return extractPlainTextFromTaggedText(embed.expr);
        }
      }
      return this.text(rest);
    }
    return extractPlainTextFromTaggedText(message);
  }

  private async trace(trace: Record<string, unknown>): Promise<string> {
    this.traces += 1;
    if (this.traces > MAX_TRACES || this.characters > MAX_CHARACTERS) {
      return '…';
    }
    const header = await this.text(trace.msg);
    this.characters += header.length;
    // Lean groups long lists for editors; in its plain text they are not grouped.
    const isGroup = /^\d+ more entries\.\.\.$/.test(header);
    const lines = isGroup ? [] : [`[${String(trace.cls)}] ${header}`];
    const children = isRecord(trace.children) ? trace.children : {};
    const nodes =
      children.lazy !== undefined ? await this.readLazy(children.lazy) : children.strict;
    for (const child of Array.isArray(nodes) ? nodes : []) {
      if (this.traces > MAX_TRACES || this.characters > MAX_CHARACTERS) {
        lines.push('…');
        break;
      }
      lines.push(await this.text(child));
    }
    const text = lines.join('\n');
    return isGroup ? text : text.replace(/\n/g, '\n  ');
  }
}

/**
 * The plain message with its traces, or null when the structured message does not
 * match it: nothing is guessed.
 */
export async function writeTraces(
  plain: string,
  structured: unknown,
  readLazy: ReadLazyChildren,
): Promise<string | null> {
  const parts = plain.split(TRACE_PLACEHOLDER);
  const traces = await new TraceWriter(readLazy).outermost(structured);
  return traces.length > 0 && traces.length === parts.length - 1
    ? parts.map((part, index) => part + (traces[index] ?? '')).join('')
    : null;
}
