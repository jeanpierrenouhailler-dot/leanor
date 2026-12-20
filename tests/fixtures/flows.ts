/** Validation flows built from fixed Lean observations, for the tests. */
import {
  buildValidationFlow,
  type Diagnostic,
  type Goal,
  type ValidationFlow,
} from '@lvl/proof-model';

const at = (line: number, from: number, to: number) => ({
  start: { line, character: from },
  end: { line, character: to },
});
const goal = (mvarId: string, target: string): Goal => ({
  id: mvarId,
  mvarId,
  userName: null,
  hypotheses: [],
  targetTypeText: target,
  rawPrettyText: target,
  origin: 'lean-rpc',
});

/** A proof `constructor` then one `exact` per tactic given. */
export function flowOf(
  tactics: string[],
  options: { version?: number; error?: boolean; statement?: string } = {},
): ValidationFlow {
  const lines = ['theorem demo (P Q : Prop) : P ∧ Q := by', ...tactics.map((x) => `  ${x}`)];
  const text = lines.join('\n');
  const root = goal(`r${options.version ?? 1}`, 'P ∧ Q');
  const goals = tactics.map((_, i) => goal(`g${options.version ?? 1}-${i}`, i ? 'Q' : 'P'));
  const diagnostics: Diagnostic[] = options.error
    ? [
        {
          id: 'e',
          documentUri: 'file:///home/someone/A.lean',
          documentVersion: options.version ?? 1,
          range: at(2, 2, 5),
          severity: 'error',
          message: 'type mismatch',
          source: 'Lean 4',
          origin: 'lean-lsp',
          code: null,
          receivedAt: '2026-01-01T00:00:00.000Z',
        },
      ]
    : [];
  return buildValidationFlow({
    documentUri: 'file:///home/someone/A.lean',
    relativePath: 'A.lean',
    documentVersion: options.version ?? 1,
    documentText: text,
    declaration: {
      id: 'demo',
      name: 'demo',
      kind: 'theorem',
      keyword: 'theorem',
      detail: null,
      range: { start: { line: 0, character: 0 }, end: { line: lines.length - 1, character: 20 } },
      selectionRange: at(0, 8, 12),
      origin: 'lean-lsp',
    },
    occurrence: 0,
    signatureText: options.statement ?? 'demo (P Q : Prop) : P ∧ Q',
    containsSorryToken: false,
    blocks: [{ range: at(0, 38, 40), initialGoals: [root] }],
    tactics: tactics.map((tactic, i) => ({
      keyword: tactic.split(' ')[0]!,
      range: at(i + 1, 2, 2 + tactic.length),
      rangeIsExact: true,
      documentation: null,
      before: i === 0 ? [root] : goals.slice(i),
      after: i === 0 ? goals.slice(1) : goals.slice(i + 1),
      isSorry: false,
    })),
    goalsAvailable: true,
    truncated: false,
    diagnostics,
    elaboration: 'complete',
    capturedAt: `2026-01-01T00:00:0${options.version ?? 1}.000Z`,
  });
}
