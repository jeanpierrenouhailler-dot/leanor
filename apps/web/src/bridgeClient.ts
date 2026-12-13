import type {
  Diagnostic,
  Document,
  LeanEnvironment,
  LeanSession,
  Project,
  ProofSnapshot,
  VerificationResult,
} from '@lvl/proof-model';

export interface BridgeLogRecord {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  category: 'bridge' | 'lsp' | 'security' | 'process';
  message: string;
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
      throw new Error(`Bridge bootstrap failed (${res.status}).`);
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
      try {
        const body = (await res.json()) as { message?: string };
        if (body.message) {
          message = body.message;
        }
      } catch {
        // Keep HTTP fallback message
      }
      throw new Error(message);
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

  public async getLogs(): Promise<BridgeLogRecord[]> {
    const res = await this.request<{ logs: BridgeLogRecord[] }>('/logs', {
      method: 'GET',
    });
    return res.logs;
  }
}
