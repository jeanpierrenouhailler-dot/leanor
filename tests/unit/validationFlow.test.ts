import { describe, expect, it } from 'vitest';
import { decodeSemanticTokens } from '@lvl/lean-protocol';
import {
  buildValidationFlow,
  isProvableDeclaration,
  markFlowStale,
  type Diagnostic,
  type DocumentRange,
  type Goal,
  type TacticObservation,
  type ValidationFlow,
  type ValidationFlowObservation,
} from '@lvl/proof-model';
import {
  AUTO_COLLAPSE_THRESHOLD,
  clampViewport,
  fitViewport,
  initialCollapsedNodes,
  layoutFlow,
  neighbourOf,
  pathToNode,
  revealBox,
  zoomAt,
} from '@lvl/visualizations';

const TEXT = `theorem t (P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q := by
  constructor
  exact hP
  exact hQ

theorem next : True := trivial`;

const range = (l1: number, c1: number, l2: number, c2: number): DocumentRange => ({
  start: { line: l1, character: c1 },
  end: { line: l2, character: c2 },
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
const tactic = (
  line: number,
  text: string,
  before: Goal[] | null,
  after: Goal[] | null,
  extra: Partial<TacticObservation> = {},
): TacticObservation => ({
  keyword: text.split(' ')[0]!,
  range: range(line, 2, line, 2 + text.length),
  rangeIsExact: true,
  documentation: null,
  before,
  after,
  isSorry: false,
  ...extra,
});
const diagnostic = (
  severity: Diagnostic['severity'],
  message: string,
  at: DocumentRange,
): Diagnostic => ({
  id: `${severity}:${message}`,
  documentUri: 'file:///t.lean',
  documentVersion: 3,
  range: at,
  severity,
  message,
  code: null,
  source: 'Lean 4',
  receivedAt: '2026-01-01T00:00:00.000Z',
  origin: 'lean-lsp',
});
const [root, left, right] = [goal('m0', 'P ∧ Q'), goal('m1', 'P'), goal('m2', 'Q')];

function observation(change: Partial<ValidationFlowObservation> = {}): ValidationFlowObservation {
  return {
    documentUri: 'file:///t.lean',
    relativePath: 't.lean',
    documentVersion: 3,
    documentText: TEXT,
    declaration: {
      id: 'd',
      name: 't',
      kind: 'theorem',
      keyword: 'theorem',
      detail: null,
      range: range(0, 0, 3, 10),
      selectionRange: range(0, 8, 0, 9),
      origin: 'lean-lsp',
    },
    occurrence: 0,
    signatureText: 't (P Q : Prop) … : P ∧ Q',
    containsSorryToken: false,
    blocks: [{ range: range(0, 53, 3, 10), initialGoals: [root!] }],
    tactics: [
      tactic(1, 'constructor', [root!], [left!, right!]),
      tactic(2, 'exact hP', [left!, right!], [right!]),
      tactic(3, 'exact hQ', [right!], []),
    ],
    goalsAvailable: true,
    truncated: false,
    diagnostics: [],
    elaboration: 'complete',
    capturedAt: '2026-01-01T00:00:00.000Z',
    ...change,
  };
}

const rootOf = (flow: ValidationFlow) => flow.nodes.find((n) => n.id === flow.rootNodeId)!;
const stepOf = (flow: ValidationFlow, label: string) =>
  flow.nodes.find((n) => n.kind === 'step' && n.label === label)!;
const relations = (flow: ValidationFlow) =>
  flow.edges.map((e) => {
    const label = (id: string) => flow.nodes.find((n) => n.id === id)!.label;
    return `${label(e.from)} -${e.kind === 'proof' ? e.relation : e.kind}-> ${label(e.to)}`;
  });

describe('validation flow model', () => {
  it('relates goals and tactics from the goal identifiers Lean reports', () => {
    const flow = buildValidationFlow(observation());
    expect(relations(flow).sort()).toEqual(
      [
        't -verdict-> t',
        't -states-> P ∧ Q',
        'P ∧ Q -consumes-> constructor',
        'constructor -produces-> P',
        'constructor -produces-> Q',
        'P -consumes-> exact hP',
        'Q -consumes-> exact hQ',
      ].sort(),
    );
    expect(flow.nodes.every((n) => n.status === 'validated')).toBe(true);
    expect(flow.limitations).toEqual([]);
    for (const element of [...flow.nodes, ...flow.edges]) {
      expect(element.provenance.category).toMatch(/^lean-/);
      expect(element.provenance.sources.length).toBeGreaterThan(0);
      expect(element.documentVersion).toBe(3);
    }
  });

  it('never relates steps that Lean reported no goal for, whatever their names', () => {
    const flow = buildValidationFlow(
      observation({
        goalsAvailable: false,
        blocks: [{ range: range(0, 53, 3, 10), initialGoals: null }],
        tactics: [tactic(1, 'constructor', null, null), tactic(2, 'exact hP', null, null)],
      }),
    );
    expect(flow.limitations).toContain('goals-unavailable');
    const steps = flow.nodes.filter((n) => n.kind === 'step');
    expect(steps.every((n) => n.status === 'unverified')).toBe(true);
    expect(relations(flow)).toEqual([
      't -verdict-> t',
      't -contains-> constructor',
      't -contains-> exact hP',
    ]);
  });

  it('shows the kernel, proof term and axioms as not observable, even when accepted', () => {
    const validation = buildValidationFlow(observation()).nodes.find(
      (n) => n.kind === 'validation',
    );
    const outcomes = Object.fromEntries(
      validation?.kind === 'validation' ? validation.checks.map((c) => [c.id, c.outcome]) : [],
    );
    expect(outcomes).toEqual({
      elaboration: 'confirmed',
      diagnostics: 'confirmed',
      sorry: 'confirmed',
      'prior-declarations': 'confirmed',
      'proof-term': 'not-observable',
      kernel: 'not-observable',
      'transitive-axioms': 'not-observable',
    });
  });

  it.each<[string, Partial<ValidationFlowObservation>, string, string]>([
    ['still elaborating', { elaboration: 'in-progress' }, 'in-progress', 'elaborating'],
    ['fatal stop', { elaboration: 'failed' }, 'error', 'elaboration-failed'],
    ['unknown constant', { signatureText: null }, 'unverified', 'not-elaborated'],
    ['sorry token', { containsSorryToken: true }, 'warning', 'uses-sorry'],
    [
      'sorry warning',
      { diagnostics: [diagnostic('warning', "declaration uses 'sorry'", range(0, 8, 0, 9))] },
      'warning',
      'uses-sorry',
    ],
    [
      'own error',
      { diagnostics: [diagnostic('error', 'type mismatch', range(2, 8, 2, 10))] },
      'error',
      'errors-in-declaration',
    ],
    [
      'plain warning',
      { diagnostics: [diagnostic('warning', 'unused variable', range(0, 11, 0, 12))] },
      'validated',
      'accepted-with-warnings',
    ],
    [
      'parse error reported on the next token',
      { diagnostics: [diagnostic('error', 'unexpected token', range(5, 0, 5, 7))] },
      'error',
      'errors-in-declaration',
    ],
    [
      'other error right after',
      { diagnostics: [diagnostic('error', 'unknown identifier', range(5, 0, 5, 7))] },
      'warning',
      'adjacent-error',
    ],
    [
      'unrelated error further down',
      { diagnostics: [diagnostic('error', 'unknown identifier', range(5, 23, 5, 30))] },
      'validated',
      'accepted-by-lean',
    ],
  ])('derives the verdict: %s', (_name, change, status, reason) => {
    expect(rootOf(buildValidationFlow(observation(change)))).toMatchObject({
      status,
      statusReason: reason,
    });
  });

  it('warns when an earlier declaration of the file is broken', () => {
    const shifted = observation({
      documentText: `theorem broken : 1 = 2 := rfl\n${TEXT}`,
      declaration: {
        ...observation().declaration,
        range: range(1, 0, 4, 10),
        selectionRange: range(1, 8, 1, 9),
      },
      blocks: [],
      tactics: [],
      diagnostics: [diagnostic('error', 'type mismatch', range(0, 26, 0, 29))],
    });
    expect(rootOf(buildValidationFlow(shifted))).toMatchObject({
      status: 'warning',
      statusReason: 'prior-problems',
    });
  });

  it('locates an error on its step and does not claim the following ones were run', () => {
    const flow = buildValidationFlow(
      observation({
        tactics: [
          tactic(1, 'constructor', [root!], [left!, right!]),
          tactic(2, 'exact hP', [left!, right!], [left!, right!]),
          tactic(3, 'exact hQ', [left!, right!], [left!, right!]),
        ],
        diagnostics: [diagnostic('error', 'type mismatch', range(2, 8, 2, 10))],
      }),
    );
    expect(stepOf(flow, 'constructor').status).toBe('in-progress');
    expect(stepOf(flow, 'exact hP').status).toBe('error');
    expect(stepOf(flow, 'exact hQ')).toMatchObject({
      status: 'unverified',
      statusReason: 'step-after-error',
    });
    expect(flow.nodes.some((n) => n.status === 'validated')).toBe(false);
  });

  it('marks a goal admitted by sorry, never closed', () => {
    const flow = buildValidationFlow(
      observation({
        containsSorryToken: true,
        tactics: [tactic(1, 'sorry', [root!], [], { isSorry: true })],
      }),
    );
    expect(flow.nodes.find((n) => n.kind === 'goal')).toMatchObject({
      lifecycle: 'admitted',
      status: 'warning',
    });
  });

  it('reports term proofs and non-theorems without inventing steps', () => {
    const term = buildValidationFlow(observation({ blocks: [], tactics: [] }));
    expect(term.limitations).toEqual(['term-proof']);
    expect(term.nodes).toHaveLength(2);

    const def = buildValidationFlow(
      observation({
        declaration: { ...observation().declaration, kind: 'def', keyword: 'def' },
      }),
    );
    expect(rootOf(def).kind).toBe('definition');
    expect(def.nodes.some((n) => n.kind === 'goal' || n.kind === 'step')).toBe(false);
    expect(isProvableDeclaration({ keyword: 'def' })).toBe(false);
    expect(isProvableDeclaration({ keyword: null })).toBe(false);
    expect(isProvableDeclaration({ keyword: 'lemma' })).toBe(true);
  });

  it('keeps element ids when an edit moves the declaration', () => {
    const before = buildValidationFlow(observation());
    const shift = (r: DocumentRange) =>
      range(r.start.line + 2, r.start.character, r.end.line + 2, r.end.character);
    const base = observation();
    const after = buildValidationFlow({
      ...base,
      documentText: `-- a\n-- b\n${TEXT}`,
      declaration: {
        ...base.declaration,
        range: shift(base.declaration.range),
        selectionRange: shift(base.declaration.selectionRange),
      },
      blocks: base.blocks.map((b) => ({ ...b, range: shift(b.range) })),
      tactics: base.tactics.map((t) => ({ ...t, range: shift(t.range) })),
    });
    expect(after.nodes.map((n) => n.id)).toEqual(before.nodes.map((n) => n.id));
    expect(after.edges.map((e) => e.id)).toEqual(before.edges.map((e) => e.id));
  });

  it('removes every confirmed status from an outdated flow', () => {
    const stale = markFlowStale(buildValidationFlow(observation()));
    expect(stale.freshness).toBe('stale');
    for (const element of [...stale.nodes, ...stale.edges]) {
      expect(element).toMatchObject({ status: 'unverified', statusReason: 'stale' });
    }
    const validation = stale.nodes.find((n) => n.kind === 'validation');
    expect(
      validation?.kind === 'validation' &&
        validation.checks.every((c) => c.outcome !== 'confirmed'),
    ).toBe(true);
    expect(markFlowStale(stale)).toBe(stale);
  });
});

describe('semantic token decoding', () => {
  it('decodes relative positions and ignores malformed tails', () => {
    const tokens = decodeSemanticTokens(
      { data: [0, 0, 7, 0, 0, 1, 2, 5, 1, 0, 0, 6, 2, 0, 0, 9, 9] },
      { tokenTypes: ['keyword', 'leanSorryLike'] },
      'theorem t := by\n  sorry ok',
    );
    expect(tokens.map((t) => [t.type, t.text])).toEqual([
      ['keyword', 'theorem'],
      ['leanSorryLike', 'sorry'],
      ['keyword', 'ok'],
    ]);
    expect(tokens[1]!.range).toEqual(range(1, 2, 1, 7));
    expect(decodeSemanticTokens(null, { tokenTypes: [] }, '')).toEqual([]);
  });
});

/** A proof of `count` successive steps, as Lean would report it. */
function longFlow(count: number): ValidationFlow {
  const goals = Array.from({ length: count + 1 }, (_, i) => goal(`g${i}`, `P${i}`));
  const lines = Array.from({ length: count }, (_, i) => `  step${i}`);
  return buildValidationFlow(
    observation({
      documentText: ['theorem t : P := by', ...lines].join('\n'),
      declaration: { ...observation().declaration, range: range(0, 0, count, 12) },
      blocks: [{ range: range(0, 17, count, 12), initialGoals: [goals[0]!] }],
      tactics: lines.map((line, i) =>
        tactic(i + 1, line.trim(), [goals[i]!], i + 1 < count ? [goals[i + 1]!] : []),
      ),
    }),
  );
}

describe('validation flow layout', () => {
  const flow = buildValidationFlow(observation());
  const constructorId = stepOf(flow, 'constructor').id;

  it('places parents above their children without overlap', () => {
    const layout = layoutFlow(flow, new Set());
    expect(layout.nodes).toHaveLength(flow.nodes.length);
    expect(layout.edges).toHaveLength(flow.edges.length);
    const places = new Set(layout.nodes.map((n) => `${n.x}:${n.y}`));
    expect(places.size).toBe(layout.nodes.length);
    for (const item of layout.nodes) {
      if (item.parentId) {
        expect(item.y).toBeGreaterThan(layout.byId.get(item.parentId)!.y);
      }
    }
  });

  it('folds a branch, counts what it hides and keeps the rest', () => {
    const layout = layoutFlow(flow, new Set([constructorId]));
    expect(layout.byId.get(constructorId)).toMatchObject({ collapsed: true, hiddenCount: 4 });
    expect(layout.nodes).toHaveLength(flow.nodes.length - 4);
    expect(layout.edges.every((e) => layout.byId.has(e.to))).toBe(true);
  });

  it('navigates with the arrows and traces the path from the root', () => {
    const layout = layoutFlow(flow, new Set());
    expect(neighbourOf(layout, flow.rootNodeId, 'up')).toBeNull();
    expect(neighbourOf(layout, flow.rootNodeId, 'down')).toBe('goal:initial:0');
    expect(neighbourOf(layout, 'goal:initial:0', 'right')).toBe('validation');
    expect(neighbourOf(layout, 'validation', 'left')).toBe('goal:initial:0');
    expect([...pathToNode(layout, constructorId)]).toEqual([
      constructorId,
      'goal:initial:0',
      'declaration',
    ]);
  });

  it('stays finite on cyclic relations and never drops an isolated node', () => {
    const [first] = flow.edges;
    const layout = layoutFlow(
      {
        ...flow,
        edges: [
          { ...first!, id: 'a', from: 'declaration', to: 'goal:initial:0' },
          { ...first!, id: 'b', from: 'goal:initial:0', to: 'declaration' },
        ],
      },
      new Set(),
    );
    expect(layout.nodes).toHaveLength(flow.nodes.length);
    expect(layout.edges).toHaveLength(2);
  });

  it('handles thousands of nodes and opens large proofs partly folded', () => {
    const large = longFlow(5000);
    expect(large.nodes.length).toBeGreaterThan(10_000);
    const started = performance.now();
    const collapsed = initialCollapsedNodes(large);
    const layout = layoutFlow(large, new Set(collapsed));
    expect(performance.now() - started).toBeLessThan(2000);
    expect(collapsed).toHaveLength(1);
    expect(layout.nodes.length).toBeLessThan(AUTO_COLLAPSE_THRESHOLD);
    expect(layoutFlow(large, new Set()).nodes).toHaveLength(large.nodes.length);
    expect(initialCollapsedNodes(flow)).toEqual([]);
  });
});

describe('validation flow viewport', () => {
  const content = { width: 1000, height: 2000 };
  const size = { width: 800, height: 500 };

  it('fits the whole map and never enlarges a small one', () => {
    const view = fitViewport(content, size);
    expect(content.height * view.scale).toBeLessThanOrEqual(size.height);
    expect(fitViewport({ width: 100, height: 50 }, size).scale).toBe(1);
  });

  it('zooms around the pointer within limits', () => {
    const view = zoomAt({ x: 10, y: 20, scale: 1 }, 1.5, { x: 110, y: 120 });
    expect(view.scale).toBe(1.5);
    expect((110 - view.x) / view.scale).toBeCloseTo(100);
    expect(zoomAt(view, 1000, { x: 0, y: 0 }).scale).toBe(2);
    expect(zoomAt(view, 0.0001, { x: 0, y: 0 }).scale).toBe(0.1);
  });

  it('keeps part of the map reachable and reveals a node', () => {
    const lost = clampViewport({ x: 9999, y: -9999, scale: 1 }, content, size);
    expect(lost.x).toBeLessThan(size.width);
    expect(lost.y + content.height).toBeGreaterThan(0);
    const box = { x: 900, y: 1500, width: 100, height: 50 };
    const seen = revealBox({ x: 0, y: 0, scale: 1 }, box, size);
    expect(seen.x + box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(seen.y + box.y + box.height).toBeLessThanOrEqual(size.height);
    expect(revealBox(seen, box, size)).toEqual(seen);
  });
});
