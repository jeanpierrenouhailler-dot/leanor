import { describe, expect, it } from 'vitest';
import {
  computeStepContextDiff,
  createStaticBranchingShowcaseProofTimeline,
  createStaticPedagogicalExplanation,
  createStaticShowcaseProofTimeline,
  createUnavailableProofSnapshot,
  createUnavailableProofTimeline,
  createUnresolvedDependency,
  deriveProofGraphFromTimeline,
  deriveVerificationResultFromDiagnostics,
  isAuthoritativeLeanOrigin,
  type Diagnostic,
} from '@lvl/proof-model';

describe('@lvl/proof-model authority & contracts', () => {
  it('distinguishes formal Lean origins from pedagogical, static, and AI origins', () => {
    expect(isAuthoritativeLeanOrigin('lean-lsp')).toBe(true);
    expect(isAuthoritativeLeanOrigin('lean-rpc')).toBe(true);
    expect(isAuthoritativeLeanOrigin('lean-cli')).toBe(true);
    expect(isAuthoritativeLeanOrigin('static-example')).toBe(false);
    expect(isAuthoritativeLeanOrigin('pedagogical')).toBe(false);
    expect(isAuthoritativeLeanOrigin('ai-proposal')).toBe(false);
    expect(isAuthoritativeLeanOrigin('app-derived')).toBe(false);
  });

  it('never marks a document verified when Lean is disconnected', () => {
    const result = deriveVerificationResultFromDiagnostics({
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 1,
      diagnostics: [],
      leanConnected: false,
      hasReceivedLspDiagnostics: false,
    });
    expect(result.status).toBe('engine_unavailable');
    expect(result.authority).toBe('none');
  });

  it('marks document failed_in_lean when Lean LSP reports an error diagnostic', () => {
    const diagnostics: Diagnostic[] = [
      {
        id: 'd1',
        documentUri: 'file:///demo/ControlledErrors.lean',
        documentVersion: 1,
        range: { start: { line: 4, character: 2 }, end: { line: 4, character: 10 } },
        severity: 'error',
        message: 'unsolved goals',
        code: null,
        source: 'lean4',
        origin: 'lean-lsp',
        receivedAt: new Date().toISOString(),
      },
    ];

    const result = deriveVerificationResultFromDiagnostics({
      documentUri: 'file:///demo/ControlledErrors.lean',
      documentVersion: 1,
      diagnostics,
      leanConnected: true,
      hasReceivedLspDiagnostics: true,
    });
    expect(result.status).toBe('failed_in_lean');
    expect(result.authority).toBe('lean-4');
    expect(result.errorCount).toBe(1);
  });

  it('marks document verified_by_lean only when Lean LSP confirms zero errors', () => {
    const result = deriveVerificationResultFromDiagnostics({
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 2,
      diagnostics: [],
      leanConnected: true,
      hasReceivedLspDiagnostics: true,
      elaboration: 'complete',
    });
    expect(result.status).toBe('verified_by_lean');
    expect(result.authority).toBe('lean-4');
    expect(result.errorCount).toBe(0);
  });

  it.each([
    [undefined, 'checking'],
    ['in-progress', 'checking'],
    ['failed', 'not_verified'],
  ] as const)(
    'never reads an empty batch as a verdict (elaboration: %s)',
    (elaboration, status) => {
      const result = deriveVerificationResultFromDiagnostics({
        documentUri: 'file:///demo/Basic.lean',
        documentVersion: 2,
        diagnosticVersion: 2,
        diagnostics: [],
        leanConnected: true,
        hasReceivedLspDiagnostics: true,
        elaboration,
      });
      expect(result.status).toBe(status);
      expect(result.authority).toBe('none');
    },
  );

  it('never marks dirty or version-mismatched documents as verified_by_lean', () => {
    const dirtyResult = deriveVerificationResultFromDiagnostics({
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 2,
      diagnosticVersion: 2,
      diagnostics: [],
      leanConnected: true,
      hasReceivedLspDiagnostics: true,
      documentDirty: true,
    });
    expect(dirtyResult.status).toBe('not_verified');
    expect(dirtyResult.authority).toBe('none');

    const staleVersionParam = deriveVerificationResultFromDiagnostics({
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 3,
      diagnosticVersion: 2,
      diagnostics: [],
      leanConnected: true,
      hasReceivedLspDiagnostics: true,
    });
    expect(staleVersionParam.status).toBe('checking');
    expect(staleVersionParam.authority).toBe('none');

    const mismatchedDiagItem = deriveVerificationResultFromDiagnostics({
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 3,
      diagnosticVersion: 3,
      diagnostics: [
        {
          id: 'old-diag',
          documentUri: 'file:///demo/Basic.lean',
          documentVersion: 2,
          range: { start: { line: 1, character: 0 }, end: { line: 1, character: 4 } },
          severity: 'warning',
          message: 'stale warning',
          code: null,
          source: 'lean4',
          origin: 'lean-lsp',
          receivedAt: new Date().toISOString(),
        },
      ],
      leanConnected: true,
      hasReceivedLspDiagnostics: true,
    });
    expect(mismatchedDiagItem.status).toBe('checking');
    expect(mismatchedDiagItem.authority).toBe('none');
  });

  it('creates explicit unavailable snapshots and non-formal pedagogical explanations', () => {
    const snapshot = createUnavailableProofSnapshot({
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 1,
      position: { line: 3, character: 2 },
    });
    expect(snapshot.availability).toBe('unavailable');
    expect(snapshot.goals).toHaveLength(0);

    const explanation = createStaticPedagogicalExplanation({
      id: 'exp-1',
      targetId: 'doc-1',
      language: 'fr',
      title: 'Note',
      body: 'Exemple statique',
    });
    expect(explanation.isFormalProof).toBe(false);
    expect(explanation.origin).toBe('static-example');
  });

  it('marks Phase 1 static showcase timeline as non-formal and supports unavailable timeline', () => {
    const unavailable = createUnavailableProofTimeline({
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 1,
    });
    expect(unavailable.availability).toBe('unavailable');
    expect(unavailable.steps).toHaveLength(0);
    expect(unavailable.origin).toBe('app-derived');

    const showcaseFr = createStaticShowcaseProofTimeline('fr');
    expect(showcaseFr.origin).toBe('static-example');
    expect(showcaseFr.steps).toHaveLength(4);
    expect(showcaseFr.steps[3]?.step.goalsAfterCount).toBe(0);
    for (const item of showcaseFr.steps) {
      expect(item.snapshot.origin).toBe('static-example');
      expect(item.pedagogicalNote?.isFormalProof).toBe(false);
    }

    const showcaseEn = createStaticShowcaseProofTimeline('en');
    expect(showcaseEn.steps[0]?.pedagogicalNote?.language).toBe('en');
    expect(showcaseEn.graph?.nodes).toHaveLength(4);
    expect(showcaseEn.steps[1]?.diff?.addedHypotheses).toContain('hP : P');
  });

  it('computes StepContextDiff and ProofGraph for branching conj_branching_demo showcase (non-formal)', () => {
    const branching = createStaticBranchingShowcaseProofTimeline('fr');
    expect(branching.origin).toBe('static-example');
    expect(branching.theoremName).toBe('conj_branching_demo');
    expect(branching.graph?.maxBranchWidth).toBe(2);
    expect(branching.graph?.nodes[1]?.status).toBe('branched');
    expect(branching.graph?.nodes[3]?.status).toBe('closed');
    expect(branching.graph?.edges).toHaveLength(3);
    for (const entry of branching.steps) {
      expect(entry.pedagogicalNote?.isFormalProof).toBe(false);
    }

    const diffCheck = computeStepContextDiff(
      branching.steps[0]?.snapshot ?? null,
      branching.steps[1]?.snapshot ?? branching.steps[0]!.snapshot,
    );
    expect(diffCheck.goalsBefore).toBe(1);
    expect(diffCheck.goalsAfter).toBe(2);
    expect(deriveProofGraphFromTimeline([], 'app-derived').nodes).toHaveLength(0);
  });

  it('tracks individual subgoal branches by authoritative mvarId across spawn and closure', () => {
    const now = new Date().toISOString();
    const graph = deriveProofGraphFromTimeline(
      [
        {
          step: {
            id: 'm0-step',
            index: 0,
            range: { start: { line: 1, character: 2 }, end: { line: 1, character: 10 } },
            tacticSource: 'by',
            goalsBeforeCount: 1,
            goalsAfterCount: 1,
            availability: 'available',
            origin: 'lean-rpc',
          },
          snapshot: {
            id: 'm0-snap',
            documentUri: 'file:///demo/Basic.lean',
            documentVersion: 1,
            position: { line: 1, character: 10 },
            availability: 'available',
            goals: [
              {
                id: 'g0',
                mvarId: 'mvar-root',
                userName: null,
                hypotheses: [],
                targetTypeText: 'P ∧ Q',
                rawPrettyText: '⊢ P ∧ Q',
                origin: 'lean-rpc',
              },
            ],
            termGoalText: null,
            rawPlainGoal: null,
            errorMessage: null,
            origin: 'lean-rpc',
            capturedAt: now,
          },
        },
        {
          step: {
            id: 'm1-step',
            index: 1,
            range: { start: { line: 2, character: 2 }, end: { line: 2, character: 13 } },
            tacticSource: 'constructor',
            goalsBeforeCount: 1,
            goalsAfterCount: 2,
            availability: 'available',
            origin: 'lean-rpc',
          },
          snapshot: {
            id: 'm1-snap',
            documentUri: 'file:///demo/Basic.lean',
            documentVersion: 1,
            position: { line: 2, character: 13 },
            availability: 'available',
            goals: [
              {
                id: 'g1',
                mvarId: 'mvar-left',
                userName: 'left',
                hypotheses: [],
                targetTypeText: 'P',
                rawPrettyText: '⊢ P',
                origin: 'lean-rpc',
              },
              {
                id: 'g2',
                mvarId: 'mvar-right',
                userName: 'right',
                hypotheses: [],
                targetTypeText: 'Q',
                rawPrettyText: '⊢ Q',
                origin: 'lean-rpc',
              },
            ],
            termGoalText: null,
            rawPlainGoal: null,
            errorMessage: null,
            origin: 'lean-rpc',
            capturedAt: now,
          },
        },
        {
          step: {
            id: 'm2-step',
            index: 2,
            range: { start: { line: 3, character: 2 }, end: { line: 3, character: 10 } },
            tacticSource: 'exact hP',
            goalsBeforeCount: 2,
            goalsAfterCount: 1,
            availability: 'available',
            origin: 'lean-rpc',
          },
          snapshot: {
            id: 'm2-snap',
            documentUri: 'file:///demo/Basic.lean',
            documentVersion: 1,
            position: { line: 3, character: 10 },
            availability: 'available',
            goals: [
              {
                id: 'g3',
                mvarId: 'mvar-right',
                userName: 'right',
                hypotheses: [],
                targetTypeText: 'Q',
                rawPrettyText: '⊢ Q',
                origin: 'lean-rpc',
              },
            ],
            termGoalText: null,
            rawPlainGoal: null,
            errorMessage: null,
            origin: 'lean-rpc',
            capturedAt: now,
          },
        },
        {
          step: {
            id: 'm3-step',
            index: 3,
            range: { start: { line: 4, character: 2 }, end: { line: 4, character: 10 } },
            tacticSource: 'exact hQ',
            goalsBeforeCount: 1,
            goalsAfterCount: 0,
            availability: 'available',
            origin: 'lean-rpc',
          },
          snapshot: {
            id: 'm3-snap',
            documentUri: 'file:///demo/Basic.lean',
            documentVersion: 1,
            position: { line: 4, character: 10 },
            availability: 'available',
            goals: [],
            termGoalText: null,
            rawPlainGoal: null,
            errorMessage: null,
            origin: 'lean-rpc',
            capturedAt: now,
          },
        },
      ],
      'lean-rpc',
    );

    expect(graph.branches).toHaveLength(3);
    const root = graph.branches?.find((b) => b.goalKey === 'mvar-root');
    const left = graph.branches?.find((b) => b.goalKey === 'mvar-left');
    const right = graph.branches?.find((b) => b.goalKey === 'mvar-right');
    expect(root?.status).toBe('closed');
    expect(root?.closedAtStepIndex).toBe(1);
    expect(left?.parentGoalKey).toBe('mvar-root');
    expect(left?.closedAtStepIndex).toBe(2);
    expect(right?.parentGoalKey).toBe('mvar-root');
    expect(right?.stepIndices).toEqual([1, 2]);
    expect(right?.closedAtStepIndex).toBe(3);

    expect(graph.nodes[1]?.spawnedGoalKeys).toEqual(['mvar-left', 'mvar-right']);
    expect(graph.nodes[2]?.closedGoalKeys).toEqual(['mvar-left']);
    expect(graph.nodes[3]?.closedGoalKeys).toEqual(['mvar-right']);
    expect(graph.edges[0]?.kind).toBe('branch-spawn');
    expect(graph.edges[1]?.kind).toBe('branch-close');
  });

  it('builds explicit unresolved dependencies without inventing resolved data', () => {
    const dep = createUnresolvedDependency({
      id: 'dep-unresolved-Foo-0',
      name: 'Foo',
      stepIndices: [2, 0, 1, 1],
    });
    expect(dep.kind).toBe('unknown');
    expect(dep.availability).toBe('unavailable');
    expect(dep.origin).toBe('lean-lsp');
    expect(dep.moduleName).toBeNull();
    expect(dep.range).toBeNull();
    expect(dep.signatureText).toBeNull();
    // Step indices are deduplicated and sorted for deterministic display.
    expect(dep.stepIndices).toEqual([0, 1, 2]);
  });
});
