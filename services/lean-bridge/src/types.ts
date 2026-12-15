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
  VerificationResult,
} from '@lvl/proof-model';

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

export interface DocumentSymbolsResponse {
  declarations: DocumentDeclaration[];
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
  trustProject(projectPath: string): Promise<Project>;
  revokeProjectTrust(projectPath: string): Promise<Project>;
  readProjectFile(projectPath: string, relativePath: string): Promise<Document>;
  startSession(projectPath: string): Promise<LeanSession>;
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
  getLogs(limit?: number): BridgeLogEntry[];
  shutdownAll(): Promise<void>;
}
