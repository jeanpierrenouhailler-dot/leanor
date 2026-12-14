/**
 * Authoritative origin of any record in Lean Visual Lab.
 * Strictly separates formal Lean 4 output from application-derived metadata,
 * static examples, pedagogical notes, and future AI proposals.
 */
export type DataOrigin =
  | 'lean-lsp'
  | 'lean-rpc'
  | 'lean-cli'
  | 'app-derived'
  | 'static-example'
  | 'pedagogical'
  | 'ai-proposal';

export type AvailabilityStatus = 'available' | 'partial' | 'unknown' | 'unavailable';

export type ConfidenceLevel = 'formal-lean' | 'high' | 'medium' | 'low' | 'unverified';

export interface DocumentPosition {
  line: number; // 0-indexed LSP line
  character: number; // 0-indexed UTF-16 character offset
}

export interface DocumentRange {
  start: DocumentPosition;
  end: DocumentPosition;
}

export interface ProjectFileEntry {
  relativePath: string;
  name: string;
  extension: string;
  sizeBytes: number;
}

export type ProjectTrustStatus = 'trusted-demo' | 'trusted-user' | 'untrusted';

export interface Project {
  id: string;
  name: string;
  rootPath: string;
  isIsolatedDemo: boolean;
  readOnly: boolean;
  trustStatus: ProjectTrustStatus;
  leanToolchain: string | null;
  lakefileKind: 'toml' | 'lean' | 'none';
  hasMathlib: boolean;
  mathlibVersion: string | null;
  files: ProjectFileEntry[];
  status: 'open' | 'closed' | 'error';
  origin: DataOrigin;
  inspectedAt: string;
}

export interface Document {
  id: string;
  uri: string;
  relativePath: string;
  languageId: 'lean4';
  version: number;
  content: string;
  isDirty: boolean;
  isStaticExample: boolean;
  origin: DataOrigin;
  updatedAt: string;
}

export type EngineConnectionState =
  | 'not_installed'
  | 'unavailable'
  | 'ready'
  | 'connecting'
  | 'connected'
  | 'disconnecting'
  | 'error';

export interface ToolBinaryStatus {
  installed: boolean;
  path: string | null;
  version: string | null;
}

export interface LeanEnvironment {
  osPlatform: string;
  osRelease: string;
  elan: ToolBinaryStatus;
  lean: ToolBinaryStatus;
  lake: ToolBinaryStatus;
  readyForFormalVerification: boolean;
  checkedAt: string;
  origin: 'lean-cli' | 'app-derived';
  notes: string[];
}

export type SessionState =
  'idle' | 'starting' | 'initializing_lsp' | 'ready' | 'stopping' | 'stopped' | 'error';

export interface LeanSession {
  id: string;
  projectId: string;
  projectPath: string;
  state: SessionState;
  pid: number | null;
  command: string | null;
  serverCapabilities: Record<string, unknown> | null;
  rpcAvailable: boolean;
  startedAt: string;
  lastActivityAt: string;
  errorMessage: string | null;
  origin: 'lean-lsp' | 'app-derived';
}

export type DiagnosticSeverity = 'error' | 'warning' | 'information' | 'hint';

export interface Diagnostic {
  id: string;
  documentUri: string;
  documentVersion: number | null;
  range: DocumentRange;
  severity: DiagnosticSeverity;
  message: string;
  code: string | number | null;
  source: string;
  origin: 'lean-lsp' | 'lean-cli' | 'static-example';
  receivedAt: string;
}

export interface Hypothesis {
  id: string;
  fvarId: string | null;
  names: string[];
  typeText: string;
  valueText: string | null;
  isInstance: boolean;
  isHidden: boolean;
  origin: 'lean-lsp' | 'lean-rpc' | 'static-example';
}

export interface Goal {
  id: string;
  mvarId: string | null;
  userName: string | null;
  hypotheses: Hypothesis[];
  targetTypeText: string;
  rawPrettyText: string;
  origin: 'lean-lsp' | 'lean-rpc' | 'static-example';
}

export interface ProofSnapshot {
  id: string;
  documentUri: string;
  documentVersion: number;
  position: DocumentPosition;
  availability: AvailabilityStatus;
  goals: Goal[];
  termGoalText: string | null;
  rawPlainGoal: string | null;
  errorMessage: string | null;
  origin: DataOrigin;
  capturedAt: string;
}

export interface ProofStep {
  id: string;
  index: number;
  range: DocumentRange;
  tacticSource: string;
  goalsBeforeCount: number | null;
  goalsAfterCount: number | null;
  availability: AvailabilityStatus;
  origin: DataOrigin;
}

export interface Dependency {
  id: string;
  name: string;
  kind: 'theorem' | 'lemma' | 'definition' | 'axiom' | 'module' | 'unknown';
  moduleName: string | null;
  range: DocumentRange | null;
  availability: AvailabilityStatus;
  origin: DataOrigin;
}

export interface ProofTimelineStep {
  step: ProofStep;
  snapshot: ProofSnapshot;
  pedagogicalNote?: Explanation | null;
}

export interface ProofTimeline {
  id: string;
  documentUri: string;
  documentVersion: number;
  theoremName: string | null;
  steps: ProofTimelineStep[];
  dependencies: Dependency[];
  availability: AvailabilityStatus;
  origin: DataOrigin;
  capturedAt: string;
}

export type VerificationStatus =
  | 'verified_by_lean'
  | 'failed_in_lean'
  | 'checking'
  | 'not_verified'
  | 'engine_unavailable'
  | 'unknown';

export interface VerificationResult {
  id: string;
  documentUri: string;
  documentVersion: number;
  status: VerificationStatus;
  authority: 'lean-4' | 'none';
  errorCount: number;
  warningCount: number;
  infoCount: number;
  checkedAt: string;
  summary: string;
  origin: 'lean-lsp' | 'lean-cli' | 'app-derived';
}

export interface Explanation {
  id: string;
  targetId: string;
  kind: 'pedagogical-note' | 'ai-suggestion' | 'static-annotation';
  language: 'fr' | 'en';
  title: string;
  body: string;
  /**
   * Pedagogical/AI explanations NEVER confer formal validity.
   * This field must always remain false so UI cannot confuse explanation with Lean verification.
   */
  isFormalProof: false;
  confidence: ConfidenceLevel;
  origin: 'pedagogical' | 'ai-proposal' | 'static-example';
  createdAt: string;
}
