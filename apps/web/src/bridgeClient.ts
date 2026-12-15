import type {
  Diagnostic,
  Document,
  DocumentDeclaration,
  Explanation,
  LeanEnvironment,
  LeanSession,
  Project,
  ProofSnapshot,
  ProofTimeline,
  SubexprPopupInfo,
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
  onFileProgress?: (payload: FileProgressEventPayload) => void;
  onLog?: (entry: BridgeLogRecord) => void;
  onSessionChanged?: (session: LeanSession) => void;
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

/**
 * Authenticated HTTP client for the local Lean Bridge service.
 * Keeps ephemeral Bearer tokens strictly in JS memory (never localStorage/sessionStorage).
 */
export class LeanBridgeClient {
  private readonly baseUrl: string;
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

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await this.ensureToken();
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.headers ?? {}),
      },
    });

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
      body: JSON.stringify({ projectPath }),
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
    const res = await this.request<{ declarations: DocumentDeclaration[] }>('/document-symbols', {
      method: 'POST',
      body: JSON.stringify({ sessionId, relativePath }),
    });
    return res.declarations;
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

  public async getLogs(): Promise<BridgeLogRecord[]> {
    const res = await this.request<{ logs: BridgeLogRecord[] }>('/logs', {
      method: 'GET',
    });
    return res.logs;
  }

  public async getAiStatus(): Promise<AiStatusResponse> {
    return this.request<AiStatusResponse>('/ai/status', { method: 'GET' });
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
    const socket = new WebSocket(`${wsBase}/ws?token=${encodeURIComponent(token)}`);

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
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
    };
  }
}
