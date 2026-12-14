import type {
  Diagnostic,
  Document,
  LeanEnvironment,
  LeanSession,
  Project,
  ProofSnapshot,
  ProofTimeline,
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
  ): Promise<ProofTimelineResponse>;
  getLogs(limit?: number): BridgeLogEntry[];
  shutdownAll(): Promise<void>;
}
