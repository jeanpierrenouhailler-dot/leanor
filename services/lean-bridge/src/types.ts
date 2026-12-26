import type {
  Diagnostic,
  Document,
  DocumentDeclaration,
  LeanEnvironment,
  LeanSession,
  Project,
  ProofSnapshot,
  ProofTimeline,
  SubexprPopupInfo,
  ProjectGraph,
  ValidationFlow,
  VerificationResult,
} from '@lvl/proof-model';
import type { MathlibPatternResponse } from './mathlibPattern';

export interface BridgeLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  category: 'bridge' | 'lsp' | 'security' | 'process';
  message: string;
}

export interface BridgeConfig {
  host: string;
  port: number;
  allowedRoots: string[];
  allowedOrigins: string[];
  maxConcurrentSessions: number;
  commandTimeoutMs: number;
  lspRequestTimeoutMs: number;
  tokenTtlMs: number;
  /** Optional OpenRouter pedagogical assistant seeding (in-memory only). */
  openRouterApiKey?: string | null;
  openRouterModel?: string | null;
  /** Optional user workspace root for on-demand Mathlib projects. */
  mathlibWorkspaceRoot?: string | null;
  /** Trust reverse-proxy forwarded host headers (disabled by default for local loopback). */
  trustProxy?: boolean;
  /** Upper bound on one dependency analysis (second elaboration of a file). */
  dependencyTimeoutMs?: number;
}

export interface LeanInstallationInfo {
  environment: LeanEnvironment;
}

export interface ProofInfoResponse {
  snapshot: ProofSnapshot;
  verification: VerificationResult;
}

export interface TimelineQueryPosition {
  line: number;
  character: number;
  label?: string;
}

export interface ProofTimelineResponse {
  timeline: ProofTimeline;
  verification: VerificationResult;
}

export interface ValidationFlowQuery {
  declarationName: string;
  /** Index among the declarations sharing this name (`example`). */
  occurrence: number;
  /** Document version the caller displays: any other one is refused as stale. */
  version: number;
}

export interface ValidationFlowResponse {
  flow: ValidationFlow;
}

export interface ProjectGraphResponse {
  graph: ProjectGraph;
}

export interface DocumentSymbolsResponse {
  declarations: DocumentDeclaration[];
  /** Lean gave up on the header of the file: it listed no declaration. */
  headerFailed?: boolean;
}

export interface SubexprInfoResponse {
  info: SubexprPopupInfo | null;
}

export interface DocumentOperationResult {
  document: Document;
  diagnostics: Diagnostic[];
  verification: VerificationResult;
}

export interface LeanBridgeService {
  getEnvironmentStatus(): Promise<LeanEnvironment>;
  detectLeanInstallation(forceRefresh?: boolean): Promise<LeanInstallationInfo>;
  listAvailableProjects(): Promise<Project[]>;
  inspectProject(projectPath: string): Promise<Project>;
  renameProject(projectPath: string, newName: string): Promise<Project>;
  deleteProject(projectPath: string): Promise<{ deleted: boolean; name: string }>;
  saveProjectFile(projectPath: string, relativePath: string, content: string): Promise<Document>;
  createProjectFile(projectPath: string, relativePath: string): Promise<Document>;
  trustProject(projectPath: string): Promise<Project>;
  revokeProjectTrust(projectPath: string): Promise<Project>;
  readProjectFile(projectPath: string, relativePath: string): Promise<Document>;
  startSession(projectPath: string, clientId?: string | null): Promise<LeanSession>;
  stopSession(sessionId: string): Promise<void>;
  openDocument(
    sessionId: string,
    relativePath: string,
    contentOverride?: string,
  ): Promise<DocumentOperationResult>;
  updateDocument(
    sessionId: string,
    relativePath: string,
    content: string,
    version: number,
  ): Promise<DocumentOperationResult>;
  closeDocument(sessionId: string, relativePath: string): Promise<void>;
  getDiagnostics(sessionId: string, relativePath?: string): Diagnostic[];
  getDocumentSymbols(sessionId: string, relativePath: string): Promise<DocumentSymbolsResponse>;
  getSubexprInfo(
    sessionId: string,
    relativePath: string,
    line: number,
    character: number,
    rpcInfo?: unknown,
    exprText?: string,
  ): Promise<SubexprInfoResponse>;
  getProofInformation(
    sessionId: string,
    relativePath: string,
    line: number,
    character: number,
  ): Promise<ProofInfoResponse>;
  getProofTimeline(
    sessionId: string,
    relativePath: string,
    positions: TimelineQueryPosition[],
    theoremName?: string | null,
  ): Promise<ProofTimelineResponse>;
  getValidationFlow(
    sessionId: string,
    relativePath: string,
    query: ValidationFlowQuery,
    signal?: AbortSignal,
  ): Promise<ValidationFlowResponse>;
  /** Same map, completed with the dependencies and axioms read by a second run. */
  getValidationFlowWithDependencies(
    sessionId: string,
    relativePath: string,
    query: ValidationFlowQuery,
    signal?: AbortSignal,
  ): Promise<ValidationFlowResponse>;
  getProjectGraph(sessionId: string, signal?: AbortSignal): Promise<ProjectGraphResponse>;
  getFileGraph(
    sessionId: string,
    relativePath: string,
    version: number,
    signal?: AbortSignal,
  ): Promise<ProjectGraphResponse>;
  /** Mathlib `#find` in a hidden document of the session; call again to follow it. */
  findMathlibPattern(sessionId: string, pattern: string): Promise<MathlibPatternResponse>;
  getLogs(limit?: number): BridgeLogEntry[];
  shutdownAll(): Promise<void>;
}
