import type { DecodedSemanticToken } from '@lvl/lean-protocol';
import {
  comparePositions,
  isProvableDeclaration,
  rangeContains,
  type DocumentDeclaration,
  type DocumentRange,
  type Goal,
  type TacticBlockObservation,
  type TacticObservation,
  type ValidationFlowObservation,
} from '@lvl/proof-model';
import type { LeanLspClient } from './lspClient';

/** Upper bound on observed tactics: each one costs up to four LSP requests. */
export const MAX_FLOW_TACTICS = 200;
const PARALLEL_QUERIES = 8;
const MAX_DOC_CHARS = 1200;

/** Keywords of the tactic grammar that are never a tactic by themselves. */
const SYNTAX_PARTICLES: ReadonlySet<string> = new Set(['by', 'with', 'at', 'only', 'using']);

/**
 * Lean's hover falls back on the enclosing tactic sequence when a tactic has no
 * documentation: the range is then the sequence, not the tactic.
 */
const TACTIC_SEQUENCE_DOC = 'A sequence of tactics in brackets';

async function mapLimited<T, R>(items: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL_QUERIES, items.length) }, worker));
  return results;
}

/** Keeps texts only: interactive references belong to the RPC session. */
function withoutRpcReferences(goals: Goal[] | null): Goal[] | null {
  return (
    goals?.map((goal) => ({
      ...goal,
      targetTypeNodes: null,
      hypotheses: goal.hypotheses.map((hyp) => ({ ...hyp, typeNodes: null })),
    })) ?? null
  );
}

const sameGoals = (a: Goal[] | null, b: Goal[] | null) =>
  JSON.stringify(a?.map((g) => g.mvarId)) === JSON.stringify(b?.map((g) => g.mvarId));

export interface ObserveDeclarationParams {
  client: LeanLspClient;
  uri: string;
  relativePath: string;
  version: number;
  content: string;
  declaration: DocumentDeclaration;
  occurrence: number;
  elaboration: ValidationFlowObservation['elaboration'];
  signal?: AbortSignal;
}

/**
 * Observes one declaration of an elaborated document. Tactic boundaries come
 * from Lean (semantic tokens locate them, hover gives their syntax range) and
 * every goal from `getInteractiveGoals`; the source text is never parsed here.
 */
export async function observeDeclaration(
  params: ObserveDeclarationParams,
): Promise<ValidationFlowObservation> {
  const { client, uri, declaration, signal } = params;
  const blocks: TacticBlockObservation[] = [];
  const tactics: TacticObservation[] = [];
  let signatureText: string | null = null;
  let containsSorryToken = false;
  let goalsAvailable = true;
  let truncated = false;

  if (params.elaboration === 'complete') {
    const name = await client.getHover(uri, declaration.selectionRange.start, signal);
    // Lean answers in Markdown: the signature is its first code block.
    signatureText = /```lean\n([\s\S]*?)\n?```/.exec(name?.text ?? '')?.[1] || name?.text || null;

    const tokens = (await client.getSemanticTokens(uri, params.content, signal)) ?? [];
    const inside = tokens.filter((token) => rangeContains(declaration.range, token.range));
    containsSorryToken = inside.some((token) => token.type === 'leanSorryLike');

    if (isProvableDeclaration(declaration)) {
      const goalsAt = async (position: { line: number; character: number }) =>
        withoutRpcReferences(
          await client.getInteractiveGoals(uri, position.line, position.character, signal),
        );

      const byRanges: DocumentRange[] = [];
      for (const token of inside.filter((t) => t.type === 'keyword' && t.text === 'by')) {
        const previous = byRanges[byRanges.length - 1];
        if (previous && rangeContains(previous, token.range)) {
          continue; // nested block: its goals are reached through the tactics
        }
        const hover = await client.getHover(uri, token.range.start, signal);
        const range =
          hover?.range && comparePositions(hover.range.start, token.range.start) === 0
            ? hover.range
            : { start: token.range.start, end: declaration.range.end };
        byRanges.push(range);
      }

      const candidates = inside.filter(
        (token) =>
          (token.type === 'keyword' || token.type === 'leanSorryLike') &&
          !SYNTAX_PARTICLES.has(token.text) &&
          byRanges.some((range) => rangeContains(range, token.range)),
      );
      truncated = candidates.length > MAX_FLOW_TACTICS;

      try {
        for (const range of byRanges) {
          blocks.push({ range, initialGoals: await goalsAt(range.start) });
        }
      } catch (err) {
        if (signal?.aborted || client.isDocumentLost(err)) {
          throw err;
        }
        goalsAvailable = false;
        blocks.length = 0;
        blocks.push(...byRanges.map((range) => ({ range, initialGoals: null })));
      }

      const observe = async (token: DecodedSemanticToken): Promise<TacticObservation | null> => {
        const hover = await client.getHover(uri, token.range.start, signal);
        const isSequence = Boolean(hover?.text.includes(TACTIC_SEQUENCE_DOC));
        const rangeIsExact = Boolean(
          hover?.range &&
          !isSequence &&
          comparePositions(hover.range.start, token.range.start) === 0,
        );
        if (!rangeIsExact && hover && !isSequence) {
          return null; // inner keyword (`then`, `else`…) of an observed tactic
        }
        const range = rangeIsExact ? hover!.range! : token.range;
        const [before, after] = goalsAvailable
          ? await Promise.all([goalsAt(range.start), goalsAt(range.end)])
          : [null, null];
        if (sameGoals(before, after)) {
          // No transition: keep genuine tactics (failed, no-op, not reached),
          // drop term syntax such as `fun`, which Lean reports as a term.
          if (!rangeIsExact || (await client.hasTermGoal(uri, range.start, signal))) {
            return null;
          }
        }
        return {
          keyword: token.text,
          range,
          rangeIsExact,
          documentation: rangeIsExact
            ? hover!.text.split('\n***\n')[0]!.trim().slice(0, MAX_DOC_CHARS) || null
            : null,
          before,
          after,
          isSorry: token.type === 'leanSorryLike',
        };
      };
      const observed = await mapLimited(candidates.slice(0, MAX_FLOW_TACTICS), observe);
      tactics.push(...observed.filter((t): t is TacticObservation => t !== null));
    }
  }

  return {
    documentUri: uri,
    relativePath: params.relativePath,
    documentVersion: params.version,
    documentText: params.content,
    declaration,
    occurrence: params.occurrence,
    signatureText,
    containsSorryToken,
    blocks,
    tactics,
    goalsAvailable,
    truncated,
    diagnostics: client.getDiagnostics(uri),
    elaboration: params.elaboration,
    capturedAt: new Date().toISOString(),
  };
}
