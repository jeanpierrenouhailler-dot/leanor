import type { Diagnostic } from '@lvl/proof-model';

/**
 * Search by statement shape with Mathlib's `#find` command, run by Lean itself.
 *
 * The command is elaborated in a hidden document of the session's language
 * server, never written to disk. Its worker stays alive between searches, so the
 * index `#find` builds over every declaration (minutes on Mathlib) is built once
 * per session; later searches only change the document's last line.
 */

/** File name of the hidden document, at the project root. Never written. */
export const PATTERN_SEARCH_FILE = 'LeanVisualLabPatternSearch.lean';

export const MATHLIB_PATTERN_MAX_LENGTH = 300;

/** Line of the `#find` command in the hidden document, 0-based. */
export const PATTERN_SEARCH_LINE = 3;

export type MathlibPatternState = 'running' | 'done' | 'error';

export interface MathlibPatternResult {
  name: string;
  /** Statement as Lean printed it. */
  type: string;
}

export interface MathlibPatternResponse {
  state: MathlibPatternState;
  pattern: string;
  /** Time since this search was sent to Lean. */
  elapsedMs: number;
  results: MathlibPatternResult[];
  /** `#find` stops after 20 results. */
  truncated: boolean;
  /** Errors Lean reported (bad pattern, heartbeat limit, import failure). */
  errors: string[];
}

/** One line, no control character, within the length limit. */
export function isValidPattern(pattern: unknown): pattern is string {
  return (
    typeof pattern === 'string' &&
    pattern.trim().length > 0 &&
    pattern.length <= MATHLIB_PATTERN_MAX_LENGTH &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f]/.test(pattern)
  );
}

/** Text of the hidden document. The header never changes: Lean keeps the imports. */
export function patternSearchText(pattern: string): string {
  return `import Mathlib\n\nset_option maxHeartbeats 1000000 in\n#find ${pattern.trim()}\n`;
}

const TRUNCATED_MESSAGE = 'maximum number of search results reached';

/** Reads the results of `#find`: one information message `name: type` each. */
export function parsePatternDiagnostics(
  diagnostics: Diagnostic[],
): Pick<MathlibPatternResponse, 'results' | 'truncated' | 'errors'> {
  const results: MathlibPatternResult[] = [];
  const errors: string[] = [];
  let truncated = false;
  for (const diagnostic of diagnostics) {
    const message = diagnostic.message.trim();
    if (diagnostic.severity === 'error') {
      errors.push(message);
      continue;
    }
    if (diagnostic.range.start.line !== PATTERN_SEARCH_LINE) {
      continue;
    }
    if (message === TRUNCATED_MESSAGE) {
      truncated = true;
      continue;
    }
    const separator = message.indexOf(': ');
    const name = separator > 0 ? message.slice(0, separator) : '';
    if (!name || /\s/.test(name)) {
      continue;
    }
    results.push({ name, type: message.slice(separator + 2).trim() });
  }
  return { results, truncated, errors };
}
