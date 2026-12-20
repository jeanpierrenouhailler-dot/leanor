import type { LspRange } from './types';

export interface SemanticTokensLegend {
  tokenTypes: string[];
}

export interface SemanticTokensResult {
  data: number[];
}

export interface DecodedSemanticToken {
  type: string;
  text: string;
  range: LspRange;
}

/**
 * Decodes the LSP relative encoding (5 integers per token) returned by
 * `textDocument/semanticTokens/full`. Malformed tails are ignored.
 */
export function decodeSemanticTokens(
  result: SemanticTokensResult | null | undefined,
  legend: SemanticTokensLegend,
  documentText: string,
): DecodedSemanticToken[] {
  const data = result?.data;
  if (!Array.isArray(data)) {
    return [];
  }
  const lines = documentText.split('\n');
  const tokens: DecodedSemanticToken[] = [];
  let line = 0;
  let character = 0;
  for (let i = 0; i + 4 < data.length; i += 5) {
    const deltaLine = data[i]!;
    const deltaStart = data[i + 1]!;
    const length = data[i + 2]!;
    line += deltaLine;
    character = deltaLine > 0 ? deltaStart : character + deltaStart;
    tokens.push({
      type: legend.tokenTypes[data[i + 3]!] ?? 'unknown',
      text: (lines[line] ?? '').slice(character, character + length),
      range: { start: { line, character }, end: { line, character: character + length } },
    });
  }
  return tokens;
}
