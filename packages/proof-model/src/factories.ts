import type {
  DataOrigin,
  Diagnostic,
  DocumentPosition,
  Explanation,
  ProofSnapshot,
  VerificationResult,
} from './types';

export function isAuthoritativeLeanOrigin(origin: DataOrigin): boolean {
  return origin === 'lean-lsp' || origin === 'lean-rpc' || origin === 'lean-cli';
}

export function createUnavailableProofSnapshot(params: {
  documentUri: string;
  documentVersion: number;
  position: DocumentPosition;
  reason?: string;
}): ProofSnapshot {
  return {
    id: `snapshot-unavail-${Date.now()}`,
    documentUri: params.documentUri,
    documentVersion: params.documentVersion,
    position: params.position,
    availability: 'unavailable',
    goals: [],
    termGoalText: null,
    rawPlainGoal: null,
    errorMessage: params.reason ?? null,
    origin: 'app-derived',
    capturedAt: new Date().toISOString(),
  };
}

export function deriveVerificationResultFromDiagnostics(params: {
  documentUri: string;
  documentVersion: number;
  diagnostics: Diagnostic[];
  leanConnected: boolean;
  hasReceivedLspDiagnostics: boolean;
}): VerificationResult {
  const now = new Date().toISOString();

  if (!params.leanConnected) {
    return {
      id: `verify-${params.documentVersion}-${Date.now()}`,
      documentUri: params.documentUri,
      documentVersion: params.documentVersion,
      status: 'engine_unavailable',
      authority: 'none',
      errorCount: 0,
      warningCount: 0,
      infoCount: 0,
      checkedAt: now,
      summary: 'Lean 4 engine is not connected; formal verification cannot be performed.',
      origin: 'app-derived',
    };
  }

  const authoritativeDiagnostics = params.diagnostics.filter((d) =>
    isAuthoritativeLeanOrigin(d.origin),
  );
  const errorCount = authoritativeDiagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = authoritativeDiagnostics.filter((d) => d.severity === 'warning').length;
  const infoCount = authoritativeDiagnostics.filter((d) => d.severity === 'information').length;

  if (!params.hasReceivedLspDiagnostics) {
    return {
      id: `verify-${params.documentVersion}-${Date.now()}`,
      documentUri: params.documentUri,
      documentVersion: params.documentVersion,
      status: 'checking',
      authority: 'none',
      errorCount,
      warningCount,
      infoCount,
      checkedAt: now,
      summary: 'Waiting for Lean 4 LSP publishDiagnostics result.',
      origin: 'lean-lsp',
    };
  }

  if (errorCount > 0) {
    return {
      id: `verify-${params.documentVersion}-${Date.now()}`,
      documentUri: params.documentUri,
      documentVersion: params.documentVersion,
      status: 'failed_in_lean',
      authority: 'lean-4',
      errorCount,
      warningCount,
      infoCount,
      checkedAt: now,
      summary: `Lean 4 reported ${errorCount} error(s).`,
      origin: 'lean-lsp',
    };
  }

  return {
    id: `verify-${params.documentVersion}-${Date.now()}`,
    documentUri: params.documentUri,
    documentVersion: params.documentVersion,
    status: 'verified_by_lean',
    authority: 'lean-4',
    errorCount: 0,
    warningCount,
    infoCount,
    checkedAt: now,
    summary: 'Lean 4 LSP reported 0 errors for this document version.',
    origin: 'lean-lsp',
  };
}

export function createStaticPedagogicalExplanation(params: {
  id: string;
  targetId: string;
  language: 'fr' | 'en';
  title: string;
  body: string;
}): Explanation {
  return {
    id: params.id,
    targetId: params.targetId,
    kind: 'static-annotation',
    language: params.language,
    title: params.title,
    body: params.body,
    isFormalProof: false,
    confidence: 'unverified',
    origin: 'static-example',
    createdAt: new Date().toISOString(),
  };
}
