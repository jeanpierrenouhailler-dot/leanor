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
  | 'starting'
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
  /** Version printed by the Lean this session runs; null when it was not read. */
  leanVersion?: string | null;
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

export type TaggedDiffStatus = 'wasChanged' | 'willChange' | 'wasInserted' | 'willInsert';

export interface TaggedTextNode {
  kind: 'text' | 'append' | 'tag';
  text?: string;
  children?: TaggedTextNode[];
  diffStatus?: TaggedDiffStatus | null;
  subexprPos?: string | null;
  rpcInfo?: unknown;
}

export interface SubexprPopupInfo {
  exprText: string;
  typeText: string | null;
  explicitExprText: string | null;
  docString: string | null;
  origin: 'lean-rpc' | 'lean-lsp' | 'static-example';
}

export interface DocumentDeclaration {
  id: string;
  name: string;
  kind: 'theorem' | 'lemma' | 'def' | 'example' | 'inductive' | 'structure' | 'namespace' | 'other';
  detail: string | null;
  /**
   * Declaration keyword tokenized by Lean (`theorem`, `def`…). Lean's document
   * symbols give every declaration the same kind, so this is the only reliable
   * way to tell a theorem from a function. Null/absent when not established.
   */
  keyword?: string | null;
  range: DocumentRange;
  selectionRange: DocumentRange;
  origin: 'lean-lsp' | 'static-example';
}

export interface Hypothesis {
  id: string;
  fvarId: string | null;
  names: string[];
  typeText: string;
  typeNodes?: TaggedTextNode | null;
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
  targetTypeNodes?: TaggedTextNode | null;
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

export interface StepContextDiff {
  addedHypotheses: string[];
  removedHypotheses: string[];
  goalsBefore: number | null;
  goalsAfter: number | null;
}

export interface Dependency {
  id: string;
  name: string;
  kind: 'theorem' | 'lemma' | 'definition' | 'axiom' | 'module' | 'unknown';
  moduleName: string | null;
  range: DocumentRange | null;
  availability: AvailabilityStatus;
  origin: DataOrigin;
  /** 0-indexed timeline steps referencing this dependency (deduplicated multi-step view). */
  stepIndices?: number[];
  /** Signature text returned by the real Lean hover response, if any. */
  signatureText?: string | null;
}

export interface ProofTimelineStep {
  step: ProofStep;
  snapshot: ProofSnapshot;
  diff?: StepContextDiff | null;
  pedagogicalNote?: Explanation | null;
}

export interface ProofGraphBranchGoal {
  goalKey: string;
  mvarId: string | null;
  userName: string | null;
  targetTypeText: string;
  state: 'spawned' | 'focused' | 'open' | 'closed';
}

export interface ProofGraphNode {
  id: string;
  stepIndex: number;
  label: string;
  line: number;
  goalsCount: number | null;
  primaryTargetText: string | null;
  status: 'open' | 'branched' | 'closed' | 'unavailable';
  addedHypotheses: string[];
  removedHypotheses: string[];
  activeGoalKey?: string | null;
  activeGoalUserName?: string | null;
  branches?: ProofGraphBranchGoal[];
  spawnedGoalKeys?: string[];
  closedGoalKeys?: string[];
  origin: DataOrigin;
}

export type ProofGraphEdgeKind = 'linear' | 'branch-spawn' | 'branch-continue' | 'branch-close';

export interface ProofGraphEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  label: string;
  kind?: ProofGraphEdgeKind;
  goalKey?: string | null;
  userName?: string | null;
}

export interface ProofGoalBranch {
  goalKey: string;
  mvarId: string | null;
  userName: string | null;
  parentGoalKey: string | null;
  targetTypeText: string;
  bornAtStepIndex: number;
  closedAtStepIndex: number | null;
  stepIndices: number[];
  status: 'open' | 'closed' | 'unavailable';
}

export interface ProofGraph {
  nodes: ProofGraphNode[];
  edges: ProofGraphEdge[];
  branches?: ProofGoalBranch[];
  maxBranchWidth: number;
  origin: DataOrigin;
}

export interface ProofTimeline {
  id: string;
  documentUri: string;
  documentVersion: number;
  theoremName: string | null;
  steps: ProofTimelineStep[];
  dependencies: Dependency[];
  graph?: ProofGraph | null;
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
