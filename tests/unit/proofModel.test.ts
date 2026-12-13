import { describe, expect, it } from 'vitest';
import {
  createStaticPedagogicalExplanation,
  createUnavailableProofSnapshot,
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
});
