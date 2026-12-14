import { describe, expect, it } from 'vitest';
import {
  computeStepContextDiff,
  createStaticBranchingShowcaseProofTimeline,
  createStaticPedagogicalExplanation,
  createStaticShowcaseProofTimeline,
  createUnavailableProofSnapshot,
  createUnavailableProofTimeline,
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
    });
    expect(result.status).toBe('verified_by_lean');
    expect(result.authority).toBe('lean-4');
    expect(result.errorCount).toBe(0);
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
});
