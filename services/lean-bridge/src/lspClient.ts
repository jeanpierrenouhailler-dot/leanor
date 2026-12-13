import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import type { Readable, Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import {
  encodeLspMessage,
  extractPlainTextFromTaggedText,
  isJsonRpcNotification,
  isJsonRpcRequest,
  isJsonRpcResponse,
  LspMessageParser,
  type InitializeParams,
  type InitializeResult,
  type JsonRpcMessage,
  type JsonRpcNotification,
  type JsonRpcRequest,
  type JsonRpcResponse,
  type LeanRpcConnectResult,
  type LeanRpcInteractiveGoalsResult,
  type LspDiagnostic,
  type PlainGoalResult,
  type PlainTermGoalResult,
  type PublishDiagnosticsParams,
} from '@lvl/lean-protocol';
import type {
  Diagnostic,
  DiagnosticSeverity,
  Goal,
  Hypothesis,
  ProofSnapshot,
} from '@lvl/proof-model';
import { createUnavailableProofSnapshot } from '@lvl/proof-model';
import { assertSafeProcessArgs } from './security';

export interface LspTransport {
  stdin: Writable;
  stdout: Readable;
  stderr?: Readable | null;
  pid: number | null;
  kill: (signal?: NodeJS.Signals) => boolean;
  onExit: (listener: (code: number | null, signal: NodeJS.Signals | null) => void) => void;
}

export interface LeanLspClientOptions {
  projectRoot: string;
  executable: string;
  args: string[];
  requestTimeoutMs?: number;
  transportFactory?: () => LspTransport;
}

interface PendingRequest {
  method: string;
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

function mapLspSeverity(severity?: 1 | 2 | 3 | 4): DiagnosticSeverity {
  switch (severity) {
    case 1:
      return 'error';
    case 2:
      return 'warning';
    case 3:
      return 'information';
    case 4:
      return 'hint';
    default:
      return 'error';
  }
}

export class LeanLspClient extends EventEmitter {
  private readonly options: LeanLspClientOptions;
  private readonly requestTimeoutMs: number;
  private readonly parser = new LspMessageParser();
  private readonly pending = new Map<number, PendingRequest>();
  private readonly diagnosticsByUri = new Map<string, Diagnostic[]>();
  private readonly diagnosticVersionsByUri = new Map<string, number | null>();
  private readonly rpcSessionByUri = new Map<string, string>();
  private transport: LspTransport | null = null;
  private nextRequestId = 1;
  private capabilities: Record<string, unknown> | null = null;
  private closed = false;

  public constructor(options: LeanLspClientOptions) {
    super();
    this.options = options;
    this.requestTimeoutMs = options.requestTimeoutMs ?? 12000;
  }

  public get pid(): number | null {
    return this.transport?.pid ?? null;
  }

  public get serverCapabilities(): Record<string, unknown> | null {
    return this.capabilities;
  }

  public async startAndInitialize(): Promise<InitializeResult> {
    assertSafeProcessArgs(this.options.args);

    if (this.options.transportFactory) {
      this.transport = this.options.transportFactory();
    } else {
      const child: ChildProcess = spawn(this.options.executable, this.options.args, {
        cwd: this.options.projectRoot,
        shell: false,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      if (!child.stdin || !child.stdout) {
        throw new Error('Failed to open stdio pipes for Lean LSP process.');
      }
      this.transport = {
        stdin: child.stdin,
        stdout: child.stdout,
        stderr: child.stderr,
        pid: child.pid ?? null,
        kill: (signal) => child.kill(signal),
        onExit: (cb) => child.on('exit', cb),
      };
    }

    this.transport.stdout.on('data', (chunk: Buffer) => {
      try {
        const messages = this.parser.push(chunk);
        for (const msg of messages) {
          this.handleIncomingMessage(msg);
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        this.emit('protocolError', error);
      }
    });

    this.transport.stderr?.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8').trim();
      if (text) {
        this.emit('stderr', text);
      }
    });

    this.transport.onExit((code, signal) => {
      this.closed = true;
      for (const [id, req] of this.pending.entries()) {
        clearTimeout(req.timer);
        req.reject(
          new Error(
            `Lean LSP exited before answering ${req.method} (code=${code}, signal=${signal}).`,
          ),
        );
        this.pending.delete(id);
      }
      this.emit('exit', { code, signal });
    });

    const rootUri = pathToFileURL(this.options.projectRoot).toString();
    const initParams: InitializeParams = {
      processId: process.pid,
      clientInfo: {
        name: 'Lean Visual Lab',
        version: '0.1.0',
      },
      rootUri,
      workspaceFolders: [{ uri: rootUri, name: 'workspace' }],
      capabilities: {
        textDocument: {
          synchronization: {
            dynamicRegistration: false,
            willSave: false,
            didSave: true,
          },
          publishDiagnostics: {
            versionSupport: true,
          },
        },
        experimental: {
          leanRpc: true,
        },
      },
    };

    const initResult = (await this.sendRequest('initialize', initParams)) as InitializeResult;
    this.capabilities = initResult.capabilities ?? {};
    this.sendNotification('initialized', {});
    return initResult;
  }

  public openDocument(uri: string, text: string, version = 1): void {
    this.diagnosticVersionsByUri.delete(uri);
    this.sendNotification('textDocument/didOpen', {
      textDocument: {
        uri,
        languageId: 'lean4',
        version,
        text,
      },
    });
  }

  public updateDocument(uri: string, text: string, version: number): void {
    this.diagnosticVersionsByUri.delete(uri);
    this.sendNotification('textDocument/didChange', {
      textDocument: { uri, version },
      contentChanges: [{ text }],
    });
  }

  public closeDocument(uri: string): void {
    this.rpcSessionByUri.delete(uri);
    this.diagnosticsByUri.delete(uri);
    this.diagnosticVersionsByUri.delete(uri);
    this.sendNotification('textDocument/didClose', {
      textDocument: { uri },
    });
  }

  public getDiagnostics(uri?: string): Diagnostic[] {
    if (uri) {
      return this.diagnosticsByUri.get(uri) ?? [];
    }
    return Array.from(this.diagnosticsByUri.values()).flat();
  }

  public hasReceivedDiagnosticsFor(uri: string): boolean {
    return this.diagnosticVersionsByUri.has(uri);
  }

  public async waitForDiagnostics(uri: string, timeoutMs = 4000): Promise<Diagnostic[]> {
    if (this.hasReceivedDiagnosticsFor(uri)) {
      return this.getDiagnostics(uri);
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.off('diagnostics', onDiag);
        resolve(this.getDiagnostics(uri));
      }, timeoutMs);

      const onDiag = (eventUri: string) => {
        if (eventUri === uri) {
          clearTimeout(timer);
          this.off('diagnostics', onDiag);
          resolve(this.getDiagnostics(uri));
        }
      };
      this.on('diagnostics', onDiag);
    });
  }

  /**
   * Queries Lean 4 proof state at a given cursor position.
   * Tries Lean RPC `Lean.Widget.getInteractiveGoals` first, then `$/lean/plainGoal`
   * and `$/lean/plainTermGoal`. Never invents goals via client-side parsing.
   */
  public async getProofSnapshot(
    uri: string,
    version: number,
    line: number,
    character: number,
  ): Promise<ProofSnapshot> {
    const position = { line, character };

    // 1. Attempt Lean RPC structured goals
    try {
      let rpcSessionId = this.rpcSessionByUri.get(uri);
      if (!rpcSessionId) {
        const conn = (await this.sendRequest('$/lean/rpc/connect', {
          uri,
        })) as LeanRpcConnectResult;
        if (conn?.sessionId) {
          rpcSessionId = conn.sessionId;
          this.rpcSessionByUri.set(uri, rpcSessionId);
        }
      }

      if (rpcSessionId) {
        const interactive = (await this.sendRequest('$/lean/rpc/call', {
          sessionId: rpcSessionId,
          method: 'Lean.Widget.getInteractiveGoals',
          params: {
            textDocument: { uri },
            position,
          },
          textDocument: { uri },
          position,
        })) as LeanRpcInteractiveGoalsResult | null;

        if (interactive && Array.isArray(interactive.goals)) {
          const goals: Goal[] = interactive.goals.map((g, idx) => {
            const hypotheses: Hypothesis[] = (g.hyps ?? []).map((h, hIdx) => ({
              id: `hyp-${idx}-${hIdx}`,
              fvarId: h.fvarIds?.[0] ?? null,
              names: h.names ?? ['_'],
              typeText: extractPlainTextFromTaggedText(h.type),
              valueText: h.val ? extractPlainTextFromTaggedText(h.val) : null,
              isInstance: Boolean(h.isInstance),
              isHidden: Boolean(h.isRemoved),
              origin: 'lean-rpc',
            }));

            const targetTypeText = extractPlainTextFromTaggedText(g.type);
            return {
              id: `goal-${idx}`,
              mvarId: g.mvarId ?? null,
              userName: g.userName ?? null,
              hypotheses,
              targetTypeText,
              rawPrettyText: targetTypeText,
              origin: 'lean-rpc',
            };
          });

          return {
            id: `snapshot-rpc-${version}-${Date.now()}`,
            documentUri: uri,
            documentVersion: version,
            position,
            availability: 'available',
            goals,
            termGoalText: null,
            rawPlainGoal: null,
            errorMessage: null,
            origin: 'lean-rpc',
            capturedAt: new Date().toISOString(),
          };
        }
      }
    } catch {
      // Lean RPC may not be supported or session expired; fall back explicitly to plainGoal
      this.rpcSessionByUri.delete(uri);
    }

    // 2. Fallback to $/lean/plainGoal and $/lean/plainTermGoal
    let rawPlainGoal: string | null = null;
    let termGoalText: string | null = null;
    const goals: Goal[] = [];

    try {
      const plainGoal = (await this.sendRequest('$/lean/plainGoal', {
        textDocument: { uri },
        position,
      })) as PlainGoalResult | null;

      if (plainGoal && Array.isArray(plainGoal.goals)) {
        rawPlainGoal = plainGoal.rendered ?? plainGoal.goals.join('\n\n');
        for (let idx = 0; idx < plainGoal.goals.length; idx += 1) {
          const raw = plainGoal.goals[idx] ?? '';
          const parsed = parsePlainGoalFallback(raw, idx);
          goals.push(parsed);
        }
      }
    } catch {
      // plainGoal unsupported or no tactic state at cursor
    }

    try {
      const plainTerm = (await this.sendRequest('$/lean/plainTermGoal', {
        textDocument: { uri },
        position,
      })) as PlainTermGoalResult | null;

      if (plainTerm && typeof plainTerm.goal === 'string') {
        termGoalText = plainTerm.goal;
      }
    } catch {
      // plainTermGoal unavailable at cursor
    }

    if (goals.length > 0 || rawPlainGoal !== null || termGoalText !== null) {
      return {
        id: `snapshot-lsp-${version}-${Date.now()}`,
        documentUri: uri,
        documentVersion: version,
        position,
        availability: 'available',
        goals,
        termGoalText,
        rawPlainGoal,
        errorMessage: null,
        origin: 'lean-lsp',
        capturedAt: new Date().toISOString(),
      };
    }

    return createUnavailableProofSnapshot({
      documentUri: uri,
      documentVersion: version,
      position,
      reason: 'Lean 4 server returned no tactic or term goal at the selected cursor position.',
    });
  }

  public async shutdown(): Promise<void> {
    if (!this.transport || this.closed) {
      return;
    }

    try {
      await Promise.race([
        this.sendRequest('shutdown', null),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ]);
      this.sendNotification('exit', null);
    } catch {
      // Proceed to forced termination if graceful shutdown fails
    }

    await new Promise<void>((resolve) => {
      if (!this.transport || this.closed) {
        resolve();
        return;
      }
      const killTimer = setTimeout(() => {
        this.transport?.kill('SIGKILL');
        resolve();
      }, 1000);

      this.transport.onExit(() => {
        clearTimeout(killTimer);
        resolve();
      });
      this.transport.kill('SIGTERM');
    });

    this.closed = true;
  }

  public sendRequest(method: string, params?: unknown, signal?: AbortSignal): Promise<unknown> {
    if (!this.transport || this.closed) {
      return Promise.reject(new Error(`Cannot send LSP request '${method}': transport is closed.`));
    }

    const id = this.nextRequestId;
    this.nextRequestId += 1;

    const payload: JsonRpcRequest = {
      jsonrpc: '2.0',
      id,
      method,
      params,
    };

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`LSP request '${method}' timed out after ${this.requestTimeoutMs}ms.`));
      }, this.requestTimeoutMs);

      const onAbort = () => {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(new Error(`LSP request '${method}' cancelled.`));
      };

      if (signal) {
        if (signal.aborted) {
          onAbort();
          return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
      }

      this.pending.set(id, {
        method,
        resolve: (val) => {
          signal?.removeEventListener('abort', onAbort);
          resolve(val);
        },
        reject: (err) => {
          signal?.removeEventListener('abort', onAbort);
          reject(err);
        },
        timer,
      });

      this.transport?.stdin.write(encodeLspMessage(payload));
    });
  }

  public sendNotification(method: string, params?: unknown): void {
    if (!this.transport || this.closed) {
      return;
    }
    const payload: JsonRpcNotification = {
      jsonrpc: '2.0',
      method,
      params,
    };
    this.transport.stdin.write(encodeLspMessage(payload));
  }

  private handleIncomingMessage(msg: JsonRpcMessage): void {
    if (isJsonRpcResponse(msg)) {
      this.handleResponse(msg);
      return;
    }
    if (isJsonRpcRequest(msg)) {
      // Reply null to server-initiated configuration/registration requests cleanly
      const response: JsonRpcResponse = {
        jsonrpc: '2.0',
        id: msg.id,
        result: null,
      };
      this.transport?.stdin.write(encodeLspMessage(response));
      return;
    }
    if (isJsonRpcNotification(msg)) {
      this.handleNotification(msg);
    }
  }

  private handleResponse(msg: JsonRpcResponse): void {
    if (typeof msg.id !== 'number') {
      return;
    }
    const pendingReq = this.pending.get(msg.id);
    if (!pendingReq) {
      return;
    }
    clearTimeout(pendingReq.timer);
    this.pending.delete(msg.id);

    if (msg.error) {
      pendingReq.reject(new Error(`LSP error ${msg.error.code}: ${msg.error.message}`));
    } else {
      pendingReq.resolve(msg.result);
    }
  }

  private handleNotification(msg: JsonRpcNotification): void {
    if (msg.method === 'textDocument/publishDiagnostics') {
      const params = msg.params as PublishDiagnosticsParams | undefined;
      if (!params || typeof params.uri !== 'string') {
        return;
      }
      const receivedAt = new Date().toISOString();
      const mapped: Diagnostic[] = (params.diagnostics ?? []).map(
        (diag: LspDiagnostic, index: number) => ({
          id: `lsp-diag-${params.version ?? 'x'}-${index}`,
          documentUri: params.uri,
          documentVersion: params.version ?? null,
          range: diag.range,
          severity: mapLspSeverity(diag.severity),
          message: diag.message,
          code: diag.code ?? null,
          source: diag.source ?? 'lean4',
          origin: 'lean-lsp',
          receivedAt,
        }),
      );
      this.diagnosticsByUri.set(params.uri, mapped);
      this.diagnosticVersionsByUri.set(params.uri, params.version ?? null);
      this.emit('diagnostics', params.uri, mapped);
    }
  }
}

/**
 * Splits a Lean `$/lean/plainGoal` pretty-printed string into structured Goal view
 * strictly based on the `⊢` turnstile returned by Lean itself.
 */
function parsePlainGoalFallback(rawGoalText: string, index: number): Goal {
  const lines = rawGoalText.split(/\r?\n/);
  const turnstileIdx = lines.findIndex((line) => line.trimStart().startsWith('⊢'));
  const hypotheses: Hypothesis[] = [];
  let targetTypeText = rawGoalText;

  if (turnstileIdx >= 0) {
    const hypLines = lines.slice(0, turnstileIdx);
    hypLines.forEach((line, hIdx) => {
      const trimmed = line.trim();
      const colonIdx = trimmed.indexOf(':');
      if (trimmed && colonIdx > 0) {
        const namesPart = trimmed.slice(0, colonIdx).trim();
        const typePart = trimmed.slice(colonIdx + 1).trim();
        hypotheses.push({
          id: `plain-hyp-${index}-${hIdx}`,
          fvarId: null,
          names: namesPart.split(/\s+/),
          typeText: typePart,
          valueText: null,
          isInstance: false,
          isHidden: false,
          origin: 'lean-lsp',
        });
      }
    });
    const targetLines = lines.slice(turnstileIdx);
    targetTypeText = targetLines
      .join('\n')
      .replace(/^\s*⊢\s*/, '')
      .trim();
  }

  return {
    id: `plain-goal-${index}`,
    mvarId: null,
    userName: null,
    hypotheses,
    targetTypeText,
    rawPrettyText: rawGoalText,
    origin: 'lean-lsp',
  };
}
