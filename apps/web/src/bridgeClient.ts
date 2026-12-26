import type {
  Diagnostic,
  Document,
  DocumentDeclaration,
  DocumentPosition,
  Explanation,
  LeanEnvironment,
  LeanSession,
  LeanWidgetsResponse,
  Project,
  ProofSnapshot,
  ProofTimeline,
  SubexprPopupInfo,
  ProjectGraph,
  ValidationFlow,
  VerificationResult,
} from '@lvl/proof-model';

export interface BridgeLogRecord {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  category: 'bridge' | 'lsp' | 'security' | 'process';
  message: string;
}

export interface AiFreeModel {
  id: string;
  name: string;
}

export interface AiStatusResponse {
  configured: boolean;
  model: string | null;
  models: AiFreeModel[];
}

export interface MathlibDeclarationResult {
  name: string;
  kind: string;
  file: string;
  line: number;
  signature: string;
  doc: string | null;
}

export interface MathlibPatternResponse {
  state: 'running' | 'done' | 'error';
  pattern: string;
  elapsedMs: number;
  results: { name: string; type: string }[];
  truncated: boolean;
  errors: string[];
}

export interface MathlibSearchResponse {
  state: 'unavailable' | 'indexing' | 'ready' | 'error';
  progress: { done: number; total: number } | null;
  indexed: number;
  total: number;
  results: MathlibDeclarationResult[];
}

export interface MathlibAlphabetResponse {
  state: MathlibSearchResponse['state'];
  progress: { done: number; total: number } | null;
  theorems: number;
  letters: { letter: string; topics: number; theorems: number }[];
}

export interface MathlibAlphabetTopic {
  /** Namespace that directly contains the theorems; null for those in no namespace. */
  topic: string | null;
  theorems: number;
  namespaces: string[];
}

export interface MathlibLetterResponse {
  state: MathlibSearchResponse['state'];
  letter: string;
  topics: MathlibAlphabetTopic[];
}

export interface MathlibTopicResponse {
  state: MathlibSearchResponse['state'];
  letter: string;
  topic: string | null;
  total: number;
  offset: number;
  results: MathlibDeclarationResult[];
}

export interface MathlibSourceResponse {
  file: string;
  line: number;
  lines: string[];
  truncated: boolean;
}

export interface MathlibStatusResponse {
  workspaceRoot: string | null;
  projectPath: string | null;
  exists: boolean;
  hasMathlibDep: boolean;
  toolchain: string | null;
  hostLeanVersion?: string | null;
  state: 'not_created' | 'ready' | 'incompatible_toolchain' | 'error';
  busy: boolean;
  step: string | null;
  lastError: string | null;
  /** Project-relative path of the ready-to-use catalog file, null when absent. */
  catalogFile?: string | null;
}

/** Mirrors `ProjectCreationStatus` of the bridge (`lake new` in the user workspace). */
export type ProjectCreationStep =
  'lake-new' | 'cache-get' | 'share-setup' | 'share-check' | 'build';
export type MathlibMode = 'download' | 'share' | 'none';
export interface ProjectCreationStatusResponse {
  workspaceRoot: string | null;
  freeBytes: number | null;
  mathlibProjectBytes: number;
  mathlibDownloadBytes: number;
  share: {
    available: boolean;
    source: string | null;
    toolchain: string | null;
    mathlibRev: string | null;
  };
  busy: boolean;
  name: string | null;
  mathlib: MathlibMode;
  step: ProjectCreationStep | null;
  steps: ProjectCreationStep[];
  lastOutput: string | null;
  createdPath: string | null;
  folderExists: boolean;
  error: string | null;
  errorCode: 'SHARED_MATHLIB_STALE' | 'SHARED_MATHLIB_REBUILT' | null;
  cancelled: boolean;
}

export interface AiExplainRequest {
  language: 'fr' | 'en';
  theoremName: string | null;
  tacticSource: string | null;
  goalText: string | null;
  hypotheses: string[];
  codeSnippet?: string | null;
  diagnostics?: string[];
  verificationStatus?: string | null;
  question?: string | null;
  targetId?: string | null;
  /** Element of the validation map the explanation is about. */
  focus?: 'declaration' | 'constant' | 'goal' | 'step' | 'verdict' | null;
}

export interface DocumentSyncResponse {
  document: Document;
  diagnostics: Diagnostic[];
  verification: VerificationResult;
}

export interface ProofStateResponse {
  snapshot: ProofSnapshot;
  verification: VerificationResult;
}

export interface ProofTimelineResponse {
  timeline: ProofTimeline;
  verification: VerificationResult;
}

export interface FileProgressEventPayload {
  sessionId: string;
  progress: {
    textDocument: { uri: string; version?: number };
    processing: Array<{
      range: {
        start: { line: number; character: number };
        end: { line: number; character: number };
      };
      kind?: 1 | 2;
    }>;
  };
}

export interface BridgeStreamHandlers {
  onDiagnostics?: (payload: {
    sessionId: string;
    uri: string;
    diagnostics: Diagnostic[];
    version?: number | null;
  }) => void;
  /** Verdict of the bridge, once Lean finished one exact document version. */
  onVerification?: (payload: { sessionId: string; verification: VerificationResult }) => void;
  /** Sent when the stream opens: this page's sessions that are still running. */
  onActiveSessions?: (sessionIds: string[]) => void;
  onFileProgress?: (payload: FileProgressEventPayload) => void;
  onLog?: (entry: BridgeLogRecord) => void;
  onSessionChanged?: (session: LeanSession) => void;
  /** The stream was established, then lost without being closed by the app. */
  onConnectionLost?: () => void;
}

export class BridgeHttpError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  public constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = 'BridgeHttpError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/** `crypto.randomUUID` only exists in secure contexts; `getRandomValues` always does. */
function createClientId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/**
 * Authenticated HTTP client for the local Lean Bridge service.
 * Keeps ephemeral Bearer tokens strictly in JS memory (never localStorage/sessionStorage).
 */
export class LeanBridgeClient {
  private readonly baseUrl: string;
  /** Lets the bridge end this page's sessions once the page is gone. */
  private readonly clientId = createClientId();
  private memoryToken: string | null = null;
  private tokenExpiresAtMs = 0;

  public constructor(baseUrl = '/api/bridge') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  public get endpoint(): string {
    return this.baseUrl;
  }

  public async checkHealth(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/health`, { method: 'GET' });
      return res.ok;
    } catch {
      return false;
    }
  }

  private async ensureToken(): Promise<string> {
    if (this.memoryToken && Date.now() < this.tokenExpiresAtMs - 10_000) {
      return this.memoryToken;
    }
    const res = await fetch(`${this.baseUrl}/bootstrap`, { method: 'GET' });
    if (!res.ok) {
      throw new BridgeHttpError(
        `Bridge bootstrap failed (${res.status}).`,
        res.status,
        'BOOTSTRAP_FAILED',
      );
    }
    const data = (await res.json()) as { token: string; expiresAt: string };
    this.memoryToken = data.token;
    this.tokenExpiresAtMs = Date.parse(data.expiresAt);
    return data.token;
  }

  private async request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
    const token = await this.ensureToken();
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.headers ?? {}),
      },
    });

    // A restarted bridge no longer knows our token: bootstrap a new one, once.
    if (res.status === 401 && !retried) {
      this.memoryToken = null;
      return this.request<T>(path, init, true);
    }

    if (!res.ok) {
      let message = `Bridge HTTP ${res.status}`;
      let code = 'BRIDGE_HTTP_ERROR';
      try {
        const body = (await res.json()) as { error?: string; message?: string };
        if (body.message) {
          message = body.message;
        }
        if (body.error) {
          code = body.error;
        }
      } catch {
        // Keep HTTP fallback message
      }
      throw new BridgeHttpError(message, res.status, code);
    }

    return (await res.json()) as T;
  }

  public async getEnvironment(): Promise<LeanEnvironment> {
    const res = await this.request<{ environment: LeanEnvironment }>('/environment', {
      method: 'GET',
    });
    return res.environment;
  }

  public async listProjects(): Promise<Project[]> {
    const res = await this.request<{ projects: Project[] }>('/projects', {
      method: 'GET',
    });
    return res.projects;
  }

  public async inspectProject(projectPath: string): Promise<Project> {
    const res = await this.request<{ project: Project }>('/projects/inspect', {
      method: 'POST',
      body: JSON.stringify({ projectPath }),
    });
    return res.project;
  }

  public async trustProject(projectPath: string): Promise<Project> {
    const res = await this.request<{ project: Project }>('/projects/trust', {
      method: 'POST',
      body: JSON.stringify({ projectPath, confirmed: true }),
    });
    return res.project;
  }

  public async renameProject(projectPath: string, newName: string): Promise<Project> {
    const res = await this.request<{ project: Project }>('/projects/rename', {
      method: 'POST',
      body: JSON.stringify({ projectPath, newName }),
    });
    return res.project;
  }

  public async deleteProject(projectPath: string): Promise<{ deleted: boolean; name: string }> {
    return this.request<{ deleted: boolean; name: string }>('/projects/delete', {
      method: 'POST',
      body: JSON.stringify({ projectPath }),
    });
  }

  public async saveProjectFile(
    projectPath: string,
    relativePath: string,
    content: string,
  ): Promise<Document> {
    const res = await this.request<{ document: Document }>('/projects/save-file', {
      method: 'POST',
      body: JSON.stringify({ projectPath, relativePath, content }),
    });
    return res.document;
  }

  public async createProjectFile(projectPath: string, relativePath: string): Promise<Document> {
    const res = await this.request<{ document: Document }>('/projects/create-file', {
      method: 'POST',
      body: JSON.stringify({ projectPath, relativePath }),
    });
    return res.document;
  }

  public async readProjectFile(projectPath: string, relativePath: string): Promise<Document> {
    const res = await this.request<{ document: Document }>('/projects/file', {
      method: 'POST',
      body: JSON.stringify({ projectPath, relativePath }),
    });
    return res.document;
  }

  public async startSession(projectPath: string): Promise<LeanSession> {
    const res = await this.request<{ session: LeanSession }>('/sessions/start', {
      method: 'POST',
      body: JSON.stringify({ projectPath, clientId: this.clientId }),
    });
    return res.session;
  }

  public async stopSession(sessionId: string): Promise<void> {
    await this.request<{ stopped: boolean }>('/sessions/stop', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
  }

  public async openDocument(
    sessionId: string,
    relativePath: string,
    contentOverride?: string,
  ): Promise<DocumentSyncResponse> {
    return this.request<DocumentSyncResponse>('/documents/open', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, contentOverride }),
    });
  }

  public async updateDocument(
    sessionId: string,
    relativePath: string,
    content: string,
    version: number,
  ): Promise<DocumentSyncResponse> {
    return this.request<DocumentSyncResponse>('/documents/update', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, content, version }),
    });
  }

  public async getDocumentSymbols(
    sessionId: string,
    relativePath: string,
  ): Promise<DocumentDeclaration[]> {
    return (await this.getDocumentOutline(sessionId, relativePath)).declarations;
  }

  /** Declarations of a file, or the fact that Lean gave up on its header. */
  public async getDocumentOutline(
    sessionId: string,
    relativePath: string,
  ): Promise<{ declarations: DocumentDeclaration[]; headerFailed?: boolean }> {
    return this.request('/document-symbols', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath }),
    });
  }

  public async getSubexprInfo(
    sessionId: string,
    relativePath: string,
    line: number,
    character: number,
    rpcInfo?: unknown,
    exprText?: string,
  ): Promise<SubexprPopupInfo | null> {
    const res = await this.request<{ info: SubexprPopupInfo | null }>('/subexpr-info', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, line, character, rpcInfo, exprText }),
    });
    return res.info;
  }

  public async getProofState(
    sessionId: string,
    relativePath: string,
    line: number,
    character: number,
  ): Promise<ProofStateResponse> {
    return this.request<ProofStateResponse>('/proof-state', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, line, character }),
    });
  }

  public async getLeanWidgets(
    sessionId: string,
    relativePath: string,
    version: number,
    position: DocumentPosition,
    signal?: AbortSignal,
  ): Promise<LeanWidgetsResponse> {
    return this.request<LeanWidgetsResponse>('/widgets', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, version, ...position }),
      signal,
    });
  }

  public async getProofTimeline(
    sessionId: string,
    relativePath: string,
    positions: Array<{ line: number; character: number; label?: string }>,
    theoremName?: string | null,
  ): Promise<ProofTimelineResponse> {
    return this.request<ProofTimelineResponse>('/proof-timeline', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, positions, theoremName }),
    });
  }

  /** Validation Flow Map of one declaration, for exactly this document version. */
  public async getValidationFlow(
    sessionId: string,
    relativePath: string,
    query: { declarationName: string; occurrence: number; version: number },
    signal?: AbortSignal,
  ): Promise<ValidationFlow> {
    const res = await this.request<{ flow: ValidationFlow }>('/proof-flow', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, ...query }),
      signal,
    });
    return res.flow;
  }

  /** Same map with dependencies and axioms: Lean elaborates the file a second time. */
  public async getValidationFlowWithDependencies(
    sessionId: string,
    relativePath: string,
    query: { declarationName: string; occurrence: number; version: number },
    signal?: AbortSignal,
  ): Promise<ValidationFlow> {
    const res = await this.request<{ flow: ValidationFlow }>('/proof-flow/dependencies', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, ...query }),
      signal,
    });
    return res.flow;
  }

  /** Map of the project's files: Lean reads their imports, and elaborates nothing. */
  public async getProjectGraph(sessionId: string, signal?: AbortSignal): Promise<ProjectGraph> {
    const res = await this.request<{ graph: ProjectGraph }>('/proof-flow/project', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
      signal,
    });
    return res.graph;
  }

  /** Map of one file's declarations: Lean elaborates the file a second time. */
  public async getFileGraph(
    sessionId: string,
    relativePath: string,
    version: number,
    signal?: AbortSignal,
  ): Promise<ProjectGraph> {
    const res = await this.request<{ graph: ProjectGraph }>('/proof-flow/file', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath, version }),
      signal,
    });
    return res.graph;
  }

  public async getLogs(): Promise<BridgeLogRecord[]> {
    const res = await this.request<{ logs: BridgeLogRecord[] }>('/logs', {
      method: 'GET',
    });
    return res.logs;
  }

  public async getAiStatus(): Promise<AiStatusResponse> {
    return this.request<AiStatusResponse>('/ai/status', { method: 'GET' });
  }

  public async getProjectCreationStatus(): Promise<ProjectCreationStatusResponse> {
    return this.request<ProjectCreationStatusResponse>('/projects/create-status', {
      method: 'GET',
    });
  }

  public async createProject(
    name: string,
    mathlib: MathlibMode,
  ): Promise<ProjectCreationStatusResponse> {
    return this.request<ProjectCreationStatusResponse>('/projects/create', {
      method: 'POST',
      body: JSON.stringify({ name, mathlib }),
    });
  }

  public async cancelProjectCreation(): Promise<ProjectCreationStatusResponse> {
    const res = await this.request<{ cancelled: boolean; status: ProjectCreationStatusResponse }>(
      '/projects/create-cancel',
      { method: 'POST' },
    );
    return res.status;
  }

  public async getMathlibStatus(): Promise<MathlibStatusResponse> {
    return this.request<MathlibStatusResponse>('/mathlib/status', { method: 'GET' });
  }

  public async startMathlibSetup(): Promise<MathlibStatusResponse> {
    const res = await this.request<{ started: boolean; status: MathlibStatusResponse }>(
      '/mathlib/setup',
      { method: 'POST' },
    );
    return res.status;
  }

  public async searchMathlib(query: string, limit = 30): Promise<MathlibSearchResponse> {
    return this.request<MathlibSearchResponse>('/mathlib/search', {
      method: 'POST',
      body: JSON.stringify({ query, limit }),
    });
  }

  /** Letters of the alphabetical index of Mathlib theorems; call again while `indexing`. */
  public async getMathlibAlphabet(): Promise<MathlibAlphabetResponse> {
    return this.request<MathlibAlphabetResponse>('/mathlib/alphabet', { method: 'POST' });
  }

  public async getMathlibLetter(letter: string): Promise<MathlibLetterResponse> {
    return this.request<MathlibLetterResponse>('/mathlib/alphabet/letter', {
      method: 'POST',
      body: JSON.stringify({ letter }),
    });
  }

  public async getMathlibTopic(
    letter: string,
    topic: string | null,
    offset: number,
    limit = 50,
  ): Promise<MathlibTopicResponse> {
    return this.request<MathlibTopicResponse>('/mathlib/alphabet/topic', {
      method: 'POST',
      body: JSON.stringify({ letter, topic, offset, limit }),
    });
  }

  /** Mathlib `#find` run by the session's Lean; call again while `running`. */
  public async findMathlibPattern(
    sessionId: string,
    pattern: string,
  ): Promise<MathlibPatternResponse> {
    return this.request<MathlibPatternResponse>('/mathlib/find', {
      method: 'POST',
      body: JSON.stringify({ sessionId, pattern }),
    });
  }

  /** Source of a declaration found by the search; null when it cannot be read. */
  public async getMathlibSource(file: string, line: number): Promise<MathlibSourceResponse | null> {
    try {
      return await this.request<MathlibSourceResponse>('/mathlib/source', {
        method: 'POST',
        body: JSON.stringify({ file, line }),
      });
    } catch {
      return null;
    }
  }

  public async cancelMathlibSetup(): Promise<MathlibStatusResponse> {
    const res = await this.request<{ cancelled: boolean; status: MathlibStatusResponse }>(
      '/mathlib/cancel',
      { method: 'POST' },
    );
    return res.status;
  }

  public async configureAi(apiKey: string | null, model: string | null): Promise<void> {
    await this.request<{ configured: boolean; model: string | null }>('/ai/config', {
      method: 'POST',
      body: JSON.stringify({ apiKey, model }),
    });
  }

  public async explainWithAi(request: AiExplainRequest): Promise<Explanation> {
    const res = await this.request<{ explanation: Explanation }>('/ai/explain', {
      method: 'POST',
      body: JSON.stringify(request),
    });
    return res.explanation;
  }

  /**
   * Opens a WebSocket stream to receive live diagnostics, session transitions, and logs.
   */
  public async connectEventStream(handlers: BridgeStreamHandlers): Promise<() => void> {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      return () => {};
    }
    const token = await this.ensureToken();
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsBase = this.baseUrl.startsWith('http')
      ? this.baseUrl.replace(/^http/i, 'ws')
      : `${wsProtocol}//${window.location.host}${this.baseUrl}`;
    const socket = new WebSocket(
      `${wsBase}/ws?token=${encodeURIComponent(token)}&client=${this.clientId}`,
    );

    let opened = false;
    let closedByApp = false;
    socket.addEventListener('open', () => {
      opened = true;
    });
    socket.addEventListener('close', () => {
      if (opened && !closedByApp) {
        handlers.onConnectionLost?.();
      }
    });
    socket.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as { event?: string; payload?: unknown };
        if (msg.event === 'diagnostics' && handlers.onDiagnostics) {
          handlers.onDiagnostics(
            msg.payload as {
              sessionId: string;
              uri: string;
              diagnostics: Diagnostic[];
              version?: number | null;
            },
          );
        } else if (msg.event === 'verification' && handlers.onVerification) {
          handlers.onVerification(
            msg.payload as { sessionId: string; verification: VerificationResult },
          );
        } else if (msg.event === 'activeSessions' && handlers.onActiveSessions) {
          handlers.onActiveSessions((msg.payload as { sessionIds: string[] }).sessionIds);
        } else if (msg.event === 'fileProgress' && handlers.onFileProgress) {
          handlers.onFileProgress(msg.payload as FileProgressEventPayload);
        } else if (msg.event === 'log' && handlers.onLog) {
          handlers.onLog(msg.payload as BridgeLogRecord);
        } else if (msg.event === 'sessionChanged' && handlers.onSessionChanged) {
          handlers.onSessionChanged(msg.payload as LeanSession);
        }
      } catch {
        // Ignore malformed frame
      }
    });

    return () => {
      closedByApp = true;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
    };
  }
}
