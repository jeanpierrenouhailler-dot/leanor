import type { TaggedDiffStatus, TaggedTextNode } from '@lvl/proof-model';
import type { JsonRpcMessage } from './types';

const MAX_CONTENT_LENGTH_BYTES = 16 * 1024 * 1024; // 16 MiB safety cap

/**
 * Encodes a JSON-RPC payload with standard LSP Content-Length header framing.
 */
export function encodeLspMessage(payload: JsonRpcMessage): Buffer {
  const json = JSON.stringify(payload);
  const bodyBuffer = Buffer.from(json, 'utf8');
  const headerBuffer = Buffer.from(`Content-Length: ${bodyBuffer.byteLength}\r\n\r\n`, 'ascii');
  return Buffer.concat([headerBuffer, bodyBuffer]);
}

/**
 * Stateful incremental parser for LSP Content-Length framed streams.
 * Handles partial chunks, multi-message chunks, and UTF-8 multi-byte boundaries safely.
 */
export class LspMessageParser {
  private buffer: Buffer = Buffer.alloc(0);

  public push(chunk: Buffer | Uint8Array): JsonRpcMessage[] {
    const incoming = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    this.buffer = Buffer.concat([this.buffer, incoming]);
    const messages: JsonRpcMessage[] = [];

    while (true) {
      const headerEndIndex = this.findHeaderTerminator(this.buffer);
      if (headerEndIndex === -1) {
        break;
      }

      const headerBlock = this.buffer.subarray(0, headerEndIndex).toString('ascii');
      const contentLength = this.parseContentLength(headerBlock);

      if (contentLength === null) {
        throw new Error(`Invalid LSP frame header: missing Content-Length`);
      }
      if (contentLength < 0 || contentLength > MAX_CONTENT_LENGTH_BYTES) {
        throw new Error(`LSP frame Content-Length out of bounds: ${contentLength}`);
      }

      const bodyStart = headerEndIndex + 4; // skips "\r\n\r\n"
      const bodyEnd = bodyStart + contentLength;
      if (this.buffer.byteLength < bodyEnd) {
        break;
      }

      const bodyText = this.buffer.subarray(bodyStart, bodyEnd).toString('utf8');
      this.buffer = this.buffer.subarray(bodyEnd);

      const parsed = JSON.parse(bodyText) as JsonRpcMessage;
      messages.push(parsed);
    }

    return messages;
  }

  public reset(): void {
    this.buffer = Buffer.alloc(0);
  }

  private findHeaderTerminator(buf: Buffer): number {
    return buf.indexOf('\r\n\r\n');
  }

  private parseContentLength(headerBlock: string): number | null {
    const lines = headerBlock.split(/\r\n/);
    for (const line of lines) {
      const match = /^Content-Length:\s*(\d+)$/i.exec(line.trim());
      if (match && match[1]) {
        return Number.parseInt(match[1], 10);
      }
    }
    return null;
  }
}

const VALID_DIFF_STATUSES = new Set<TaggedDiffStatus>([
  'wasChanged',
  'willChange',
  'wasInserted',
  'willInsert',
]);

/**
 * Extracts a structured TaggedTextNode tree from Lean 4 CodeWithInfos payloads,
 * preserving diffStatus and RPC SubexprInfo references when provided by Lean RPC.
 */
export function extractTaggedTextTree(node: unknown): TaggedTextNode {
  if (typeof node === 'string') {
    return { kind: 'text', text: node };
  }
  if (Array.isArray(node)) {
    return {
      kind: 'append',
      children: node.map((item) => extractTaggedTextTree(item)),
    };
  }
  if (node && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (typeof record['text'] === 'string') {
      return { kind: 'text', text: record['text'] };
    }
    if (Array.isArray(record['append'])) {
      return {
        kind: 'append',
        children: record['append'].map((item) => extractTaggedTextTree(item)),
      };
    }
    if (Array.isArray(record['tag']) && record['tag'].length >= 2) {
      const infoRaw = record['tag'][0];
      const inner = extractTaggedTextTree(record['tag'][1]);
      let diffStatus: TaggedDiffStatus | null = null;
      let subexprPos: string | null = null;
      let rpcInfo: unknown = null;

      if (infoRaw && typeof infoRaw === 'object') {
        const infoObj = infoRaw as Record<string, unknown>;
        const diffRaw = infoObj['diffStatus'];
        if (typeof diffRaw === 'string' && VALID_DIFF_STATUSES.has(diffRaw as TaggedDiffStatus)) {
          diffStatus = diffRaw as TaggedDiffStatus;
        }
        if (typeof infoObj['subexprPos'] === 'string') {
          subexprPos = infoObj['subexprPos'];
        }
        rpcInfo = infoObj['info'] !== undefined ? infoObj['info'] : infoRaw;
      }

      return {
        kind: 'tag',
        children: [inner],
        diffStatus,
        subexprPos,
        rpcInfo,
      };
    }
  }
  return { kind: 'text', text: '' };
}

/**
 * Extracts plain text recursively from Lean 4 CodeWithInfos tagged-text structures.
 * Lean RPC returns nested `{ text: string } | { append: CodeWithInfos[] } | { tag: [info, CodeWithInfos] }`.
 */
export function extractPlainTextFromTaggedText(node: unknown): string {
  if (typeof node === 'string') {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map((item) => extractPlainTextFromTaggedText(item)).join('');
  }
  if (node && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (typeof record['text'] === 'string') {
      return record['text'];
    }
    if (Array.isArray(record['append'])) {
      return record['append'].map((item) => extractPlainTextFromTaggedText(item)).join('');
    }
    if (Array.isArray(record['tag']) && record['tag'].length >= 2) {
      return extractPlainTextFromTaggedText(record['tag'][1]);
    }
  }
  return '';
}
