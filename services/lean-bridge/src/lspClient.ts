import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import type { Readable, Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import {
  decodeSemanticTokens,
  encodeLspMessage,
  extractPlainTextFromTaggedText,
  extractTaggedTextTree,
  isJsonRpcNotification,
  isJsonRpcRequest,
  isJsonRpcResponse,
  LspMessageParser,
  type DecodedSemanticToken,
  type FileProgressParams,
  type InfoToInteractiveResult,
  type InitializeParams,
  type InitializeResult,
  type JsonRpcMessage,
  type JsonRpcNotification,
  type JsonRpcRequest,
  type JsonRpcResponse,
  type LeanRpcConnectResult,
  type LeanRpcInteractiveGoalsResult,
  type LspDiagnostic,
  type LspDocumentSymbol,
  type LspHoverResult,
  type LspLocation,
  type LspLocationLink,
  type PlainGoalResult,
  type PlainTermGoalResult,
  type PublishDiagnosticsParams,
  type SemanticTokensLegend,
  type SemanticTokensResult,
} from '@lvl/lean-protocol';
import type {
  Dependency,
  Diagnostic,
  DiagnosticSeverity,
  DocumentDeclaration,
  DocumentPosition,
  DocumentRange,
  Goal,
  Hypothesis,
  LeanWidgetView,
  ProofSnapshot,
  ProofTimeline,
  ProofTimelineStep,
  SubexprPopupInfo,
} from '@lvl/proof-model';
import {
  comparePositions,
  computeStepContextDiff,
  createUnavailableProofSnapshot,
  createUnavailableProofTimeline,
  createUnresolvedDependency,
  deriveProofGraphFromTimeline,
} from '@lvl/proof-model';
import { readLeanWidgets } from './leanWidgets';
import { isProcessTreeRunning, killProcessTree, OWN_PROCESS_GROUP } from './processTree';
import { assertSafeProcessArgs } from './security';
import { TRACE_PLACEHOLDER, writeTraces } from './traceMessages';

export interface LspTransport {
  stdin: Writable;
  stdout: Readable;
  stderr?: Readable | null;
  pid: number | null;
  /** Signals the process and everything it started. */
  kill: (signal?: NodeJS.Signals) => boolean;
  /** False once nothing is left of it. By default, trusts the exit event. */
  isRunning?: () => boolean;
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

/** Lean may publish its last diagnostics just after the "done" marker. */
const ELABORATION_SETTLE_MS = 200;
const GRACEFUL_EXIT_MS = 2000;
const SIGNAL_EXIT_MS = 1000;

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
  private readonly expectedDocumentVersionByUri = new Map<string, number>();
  /** Version whose processing Lean reported as finished. */
  private readonly fileProgressDoneByUri = new Map<string, number | null>();
  /** Documents whose finished processing also had time to publish everything. */
  private readonly settledUris = new Set<string>();
  private readonly settleTimers = new Map<string, NodeJS.Timeout>();
  private readonly fileProgressFatalByUri = new Set<string>();
  private readonly fileProgressAtByUri = new Map<string, number>();
  private readonly openDocumentUris = new Set<string>();
  /** Documents sent with didOpen and not closed since, whatever was lost here. */
  private readonly serverOpenUris = new Set<string>();
  private readonly rpcSessionByUri = new Map<string, string>();
  private readonly rpcKeepAliveTimers = new Map<string, NodeJS.Timeout>();
  private transport: LspTransport | null = null;
  private nextRequestId = 1;
  private capabilities: Record<string, unknown> | null = null;
  private closed = false;
  private shutdownPromise: Promise<void> | null = null;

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
        detached: OWN_PROCESS_GROUP,
      });
      if (!child.stdin || !child.stdout) {
        throw new Error('Failed to open stdio pipes for Lean LSP process.');
      }
      this.transport = {
        stdin: child.stdin,
        stdout: child.stdout,
        stderr: child.stderr,
        pid: child.pid ?? null,
        kill: (signal) => killProcessTree(child, signal ?? 'SIGTERM'),
        isRunning: () => isProcessTreeRunning(child),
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

    // Writing to a Lean process that just died must not take the bridge down.
    this.transport.stdin.on('error', (err: Error) => this.emit('protocolError', err));

    this.transport.stderr?.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8').trim();
      if (text) {
        this.emit('stderr', text);
      }
    });

    this.transport.onExit((code, signal) => {
      this.closed = true;
      for (const uri of Array.from(this.settleTimers.keys())) {
        this.clearElaboration(uri);
      }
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
        version: '0.1.3',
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
          documentSymbol: {
            hierarchicalDocumentSymbolSupport: true,
          },
          hover: {
            contentFormat: ['markdown', 'plaintext'],
          },
          definition: {
            dynamicRegistration: false,
            linkSupport: true,
          },
        },
        experimental: {
          leanRpc: true,
        },
      },
      // Without it, Lean replaces the widgets of messages by their text.
      initializationOptions: { hasWidgets: true },
    };

    const initResult = (await this.sendRequest('initialize', initParams)) as InitializeResult;
    this.capabilities = initResult.capabilities ?? {};
    this.sendNotification('initialized', {});
    return initResult;
  }

  private clearElaboration(uri: string): void {
    this.fileProgressDoneByUri.delete(uri);
    this.fileProgressFatalByUri.delete(uri);
    this.settledUris.delete(uri);
    clearTimeout(this.settleTimers.get(uri));
    this.settleTimers.delete(uri);
  }

  /** (Re)starts the settling delay of a document Lean finished processing. */
  private scheduleSettled(uri: string): void {
    this.settledUris.delete(uri);
    clearTimeout(this.settleTimers.get(uri));
    this.settleTimers.set(
      uri,
      setTimeout(() => {
        this.settleTimers.delete(uri);
        this.settledUris.add(uri);
        this.emit('elaborationSettled', uri);
      }, ELABORATION_SETTLE_MS),
    );
  }

  public openDocument(uri: string, text: string, version = 1): void {
    this.releaseRpcSession(uri);
    // A second didOpen makes `lean --server` start a second worker and lose
    // track of the first one, which then keeps the server alive at shutdown.
    if (this.serverOpenUris.has(uri)) {
      this.sendNotification('textDocument/didClose', { textDocument: { uri } });
    }
    this.serverOpenUris.add(uri);
    this.diagnosticsByUri.delete(uri);
    this.diagnosticVersionsByUri.delete(uri);
    this.clearElaboration(uri);
    this.expectedDocumentVersionByUri.set(uri, version);
    this.openDocumentUris.add(uri);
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
    // A didChange for a file the server no longer knows (its worker restarted,
    // e.g. during a Lake import setup) is silently ignored: recover by sending
    // a full didOpen instead, which re-registers and re-elaborates the file.
    if (!this.openDocumentUris.has(uri)) {
      this.openDocument(uri, text, version);
      return;
    }
    this.diagnosticsByUri.delete(uri);
    this.diagnosticVersionsByUri.delete(uri);
    this.clearElaboration(uri);
    this.expectedDocumentVersionByUri.set(uri, version);
    this.sendNotification('textDocument/didChange', {
      textDocument: { uri, version },
      contentChanges: [{ text }],
    });
  }

  public closeDocument(uri: string): void {
    this.releaseRpcSession(uri);
    this.diagnosticsByUri.delete(uri);
    this.diagnosticVersionsByUri.delete(uri);
    this.expectedDocumentVersionByUri.delete(uri);
    this.clearElaboration(uri);
    this.openDocumentUris.delete(uri);
    this.serverOpenUris.delete(uri);
    this.sendNotification('textDocument/didClose', {
      textDocument: { uri },
    });
  }

  /**
   * Drops local tracking for a document whose LSP worker restarted, without
   * sending $/lean/rpc/release to the dead worker.
   */
  public invalidateDocumentState(uri: string): void {
    this.stopRpcKeepAlive(uri);
    this.rpcSessionByUri.delete(uri);
    this.diagnosticsByUri.delete(uri);
    this.diagnosticVersionsByUri.delete(uri);
    this.clearElaboration(uri);
    this.openDocumentUris.delete(uri);
  }

  public getRpcSessionId(uri: string): string | null {
    return this.rpcSessionByUri.get(uri) ?? null;
  }

  private startRpcKeepAlive(uri: string, sessionId: string): void {
    this.stopRpcKeepAlive(uri);
    const timer = setInterval(() => {
      if (!this.closed && this.rpcSessionByUri.get(uri) === sessionId) {
        this.sendNotification('$/lean/rpc/keepAlive', { uri, sessionId });
      } else {
        this.stopRpcKeepAlive(uri);
      }
    }, 15_000);
    timer.unref?.();
    this.rpcKeepAliveTimers.set(uri, timer);
  }

  private stopRpcKeepAlive(uri: string): void {
    const existing = this.rpcKeepAliveTimers.get(uri);
    if (existing) {
      clearInterval(existing);
      this.rpcKeepAliveTimers.delete(uri);
    }
  }

  private releaseRpcSession(uri: string): void {
    const sessionId = this.rpcSessionByUri.get(uri);
    this.stopRpcKeepAlive(uri);
    this.rpcSessionByUri.delete(uri);
    if (sessionId && !this.closed) {
      this.sendNotification('$/lean/rpc/release', { uri, sessionId, refs: [] });
    }
  }

  public getDiagnostics(uri?: string): Diagnostic[] {
    if (uri) {
      return this.diagnosticsByUri.get(uri) ?? [];
    }
    return Array.from(this.diagnosticsByUri.values()).flat();
  }

  public getDiagnosticVersion(uri: string): number | null {
    return this.diagnosticVersionsByUri.get(uri) ?? null;
  }

  public hasReceivedDiagnosticsFor(uri: string, expectedVersion?: number): boolean {
    if (!this.diagnosticVersionsByUri.has(uri)) {
      return false;
    }
    if (expectedVersion === undefined) {
      return true;
    }
    const receivedVersion = this.diagnosticVersionsByUri.get(uri) ?? null;
    return receivedVersion === null || receivedVersion === expectedVersion;
  }

  /** Timestamp of the last `$/lean/fileProgress` event for the URI (0 if none). */
  public getLastFileProgressAt(uri: string): number {
    return this.fileProgressAtByUri.get(uri) ?? 0;
  }

  /**
   * Resolves once Lean finished the document or reported an error, or when the
   * delay expires. Lean publishes an empty batch before elaborating anything:
   * receiving diagnostics is therefore not a result in itself.
   */
  public async waitForDiagnostics(uri: string, timeoutMs = 4000): Promise<Diagnostic[]> {
    const isConclusive = () =>
      this.settledUris.has(uri) || this.getDiagnostics(uri).some((d) => d.severity === 'error');
    if (!isConclusive() && !this.closed) {
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          this.off('diagnostics', onEvent);
          this.off('elaborationSettled', onEvent);
          this.off('exit', finish);
          resolve();
        };
        const onEvent = (eventUri: string) => {
          if (eventUri === uri && isConclusive()) {
            finish();
          }
        };
        const timer = setTimeout(finish, timeoutMs);
        this.on('diagnostics', onEvent);
        this.on('elaborationSettled', onEvent);
        this.on('exit', finish);
      });
    }
    return this.getDiagnostics(uri);
  }

  private async connectRpc(uri: string, signal?: AbortSignal): Promise<string> {
    const existing = this.rpcSessionByUri.get(uri);
    if (existing) {
      return existing;
    }
    const conn = (await this.sendRequest(
      '$/lean/rpc/connect',
      { uri },
      signal,
    )) as LeanRpcConnectResult;
    if (!conn?.sessionId) {
      throw new Error('Lean RPC session is unavailable.');
    }
    this.rpcSessionByUri.set(uri, conn.sessionId);
    this.startRpcKeepAlive(uri, conn.sessionId);
    return conn.sessionId;
  }

  /** Drops an RPC session Lean no longer accepts and retries once. */
  private async withRpcRetry<T>(
    uri: string,
    signal: AbortSignal | undefined,
    query: () => Promise<T>,
  ): Promise<T> {
    const sessionId = this.rpcSessionByUri.get(uri);
    try {
      return await query();
    } catch (err) {
      if (signal?.aborted || this.closed || isClosedFileLspError(err)) {
        throw err;
      }
      // Parallel queries may already have replaced the expired session.
      if (sessionId && this.rpcSessionByUri.get(uri) === sessionId) {
        this.stopRpcKeepAlive(uri);
        this.rpcSessionByUri.delete(uri);
      }
      return query();
    }
  }

  /** Publishes the diagnostics again with the text of their traces. */
  private async restoreTraces(uri: string, published: Diagnostic[]): Promise<void> {
    const isLatest = () => !this.closed && this.diagnosticsByUri.get(uri) === published;
    try {
      const texts = await this.withRpcRetry(uri, undefined, async () => {
        const sessionId = await this.connectRpc(uri);
        const call = (method: string, params: unknown) =>
          this.sendRequest('$/lean/rpc/call', {
            sessionId,
            method,
            params,
            textDocument: { uri },
            position: { line: 0, character: 0 },
          });
        const answer = await call('Lean.Widget.getInteractiveDiagnostics', {});
        const structured = (Array.isArray(answer) ? answer : []) as {
          range?: DocumentRange;
          message?: unknown;
        }[];
        const written: (string | null)[] = [];
        for (const { message, range } of published) {
          let text: string | null = null;
          for (let at = 0; text === null && at < structured.length; at += 1) {
            if (!message.includes(TRACE_PLACEHOLDER) || !isLatest()) {
              break;
            }
            if (JSON.stringify(structured[at]!.range) !== JSON.stringify(range)) {
              continue;
            }
            text = await writeTraces(message, structured[at]!.message, (reference) =>
              call('Lean.Widget.lazyTraceChildrenToInteractive', reference),
            );
            if (text !== null) {
              // Two messages may share a place: each is used once, in order.
              structured.splice(at, 1);
            }
          }
          written.push(text);
        }
        return written;
      });
      if (isLatest() && texts.some((text) => text !== null)) {
        const restored = published.map((diagnostic, index) => ({
          ...diagnostic,
          message: texts[index] ?? diagnostic.message,
        }));
        this.diagnosticsByUri.set(uri, restored);
        this.emit('diagnostics', uri, restored);
      }
    } catch {
      // The placeholder of Lean stays: the message is incomplete, not wrong.
    }
  }

  /** Widgets Lean shows at a position: panels, and those of the messages on its line. */
  public async getWidgets(
    uri: string,
    position: DocumentPosition,
    signal?: AbortSignal,
  ): Promise<LeanWidgetView[]> {
    return this.withRpcRetry(uri, signal, async () => {
      const sessionId = await this.connectRpc(uri, signal);
      const call = (method: string, params: unknown) =>
        this.sendRequest(
          '$/lean/rpc/call',
          { sessionId, method, params, textDocument: { uri }, position },
          signal,
        );
      const [panels, messages] = await Promise.all([
        call('Lean.Widget.getWidgets', position),
        call('Lean.Widget.getInteractiveDiagnostics', {
          lineRange: { start: position.line, end: position.line + 1 },
        }),
      ]);
      return readLeanWidgets(panels, messages);
    });
  }

  /**
   * Structured tactic goals at a position (`Lean.Widget.getInteractiveGoals`).
   * Null means Lean has no tactic state there, which differs from "no goals".
   */
  private async queryInteractiveGoals(
    uri: string,
    line: number,
    character: number,
    signal?: AbortSignal,
  ): Promise<Goal[] | null> {
    const position = { line, character };
    const rpcSessionId = await this.connectRpc(uri, signal);
    const interactive = (await this.sendRequest(
      '$/lean/rpc/call',
      {
        sessionId: rpcSessionId,
        method: 'Lean.Widget.getInteractiveGoals',
        params: { textDocument: { uri }, position },
        textDocument: { uri },
        position,
      },
      signal,
    )) as LeanRpcInteractiveGoalsResult | null;
    if (!interactive || !Array.isArray(interactive.goals)) {
      return null;
    }
    return interactive.goals.map((g, idx) => {
      const hypotheses: Hypothesis[] = (g.hyps ?? []).map((h, hIdx) => ({
        id: `hyp-${idx}-${hIdx}`,
        fvarId: h.fvarIds?.[0] ?? null,
        names: h.names ?? ['_'],
        typeText: extractPlainTextFromTaggedText(h.type),
        typeNodes: extractTaggedTextTree(h.type),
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
        targetTypeNodes: extractTaggedTextTree(g.type),
        rawPrettyText: targetTypeText,
        origin: 'lean-rpc',
      };
    });
  }

  public async getInteractiveGoals(
    uri: string,
    line: number,
    character: number,
    signal?: AbortSignal,
  ): Promise<Goal[] | null> {
    return this.withRpcRetry(uri, signal, () =>
      this.queryInteractiveGoals(uri, line, character, signal),
    );
  }

  /** Lean's own tokenization of the document; null when the server has none. */
  public async getSemanticTokens(
    uri: string,
    documentText: string,
    signal?: AbortSignal,
  ): Promise<DecodedSemanticToken[] | null> {
    const provider = this.capabilities?.['semanticTokensProvider'] as
      { legend?: SemanticTokensLegend } | undefined;
    if (!Array.isArray(provider?.legend?.tokenTypes)) {
      return null;
    }
    const result = (await this.sendRequest(
      'textDocument/semanticTokens/full',
      { textDocument: { uri } },
      signal,
    )) as SemanticTokensResult | null;
    return decodeSemanticTokens(result, provider.legend, documentText);
  }

  /** Raw hover: markdown text and the syntax range Lean attaches to it. */
  public async getHover(
    uri: string,
    position: DocumentPosition,
    signal?: AbortSignal,
  ): Promise<{ text: string; range: DocumentRange | null } | null> {
    const hover = (await this.sendRequest(
      'textDocument/hover',
      { textDocument: { uri }, position },
      signal,
    )) as LspHoverResult | null;
    if (!hover?.contents) {
      return null;
    }
    return { text: extractHoverMarkdownText(hover.contents), range: hover.range ?? null };
  }

  /** Whether Lean sees a term (and not a tactic) at this position. */
  public async hasTermGoal(
    uri: string,
    position: DocumentPosition,
    signal?: AbortSignal,
  ): Promise<boolean> {
    const result = (await this.sendRequest(
      '$/lean/plainTermGoal',
      { textDocument: { uri }, position },
      signal,
    )) as PlainTermGoalResult | null;
    return Boolean(result && typeof result.goal === 'string');
  }

  /** The server process ended, or its worker no longer knows the document. */
  public isDocumentLost(err: unknown): boolean {
    return this.closed || isClosedFileLspError(err);
  }

  /**
   * Elaboration state of exactly this document version, from
   * `$/lean/fileProgress`. Only `complete` allows reading "no error" as a verdict.
   */
  public getElaborationState(uri: string, version: number): 'complete' | 'in-progress' | 'failed' {
    if (!this.settledUris.has(uri) || this.fileProgressDoneByUri.get(uri) !== version) {
      return 'in-progress';
    }
    if (this.fileProgressFatalByUri.has(uri)) {
      return 'failed';
    }
    return this.getDiagnosticVersion(uri) === version ? 'complete' : 'in-progress';
  }

  /** Waits until Lean finished this version, or the delay expires. */
  public async waitForElaboration(
    uri: string,
    version: number,
    timeoutMs: number,
    signal?: AbortSignal,
  ): Promise<'complete' | 'in-progress' | 'failed'> {
    const deadline = Date.now() + timeoutMs;
    while (
      !signal?.aborted &&
      !this.closed &&
      Date.now() < deadline &&
      this.getElaborationState(uri, version) === 'in-progress'
    ) {
      await new Promise<void>((resolve) => setTimeout(resolve, 60));
    }
    return this.getElaborationState(uri, version);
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
    let closedFileError: unknown = null;
    try {
      const goals = await this.queryInteractiveGoals(uri, line, character);
      if (goals) {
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
    } catch (err) {
      // Lean RPC may not be supported or session expired; fall back explicitly to plainGoal
      this.stopRpcKeepAlive(uri);
      this.rpcSessionByUri.delete(uri);
      if (isClosedFileLspError(err)) {
        closedFileError = err;
      }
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
    } catch (err) {
      if (isClosedFileLspError(err)) {
        closedFileError = err;
      }
    }

    try {
      const plainTerm = (await this.sendRequest('$/lean/plainTermGoal', {
        textDocument: { uri },
        position,
      })) as PlainTermGoalResult | null;

      if (plainTerm && typeof plainTerm.goal === 'string') {
        termGoalText = plainTerm.goal;
      }
    } catch (err) {
      if (isClosedFileLspError(err)) {
        closedFileError = err;
      }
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

    if (closedFileError) {
      throw closedFileError;
    }

    return createUnavailableProofSnapshot({
      documentUri: uri,
      documentVersion: version,
      position,
      reason: 'Lean 4 server returned no tactic or term goal at the selected cursor position.',
    });
  }

  /**
   * Queries Lean 4 LSP `textDocument/documentSymbol` to extract declarations
   * (theorems, lemmas, defs, examples, structures) without client-side syntax guessing.
   */
  public async getDocumentSymbols(
    uri: string,
    documentText?: string,
  ): Promise<DocumentDeclaration[]> {
    const raw = (await this.sendRequest('textDocument/documentSymbol', {
      textDocument: { uri },
    })) as Array<LspDocumentSymbol | Record<string, unknown>> | null;

    if (!Array.isArray(raw)) {
      return [];
    }

    const flattened: DocumentDeclaration[] = [];
    const visit = (item: LspDocumentSymbol | Record<string, unknown>, prefix?: string) => {
      if (!item || typeof item !== 'object') {
        return;
      }
      const sym = item as LspDocumentSymbol & {
        location?: { range?: DocumentRange };
      };
      const range = sym.range ?? sym.location?.range;
      const selectionRange = sym.selectionRange ?? range;
      if (typeof sym.name === 'string' && range && selectionRange) {
        const declKind = mapSymbolKindToDeclarationKind(sym.kind, sym.name, sym.detail);
        const qualifiedName = prefix ? `${prefix}.${sym.name}` : sym.name;
        if (declKind !== 'namespace') {
          flattened.push({
            id: `decl-${qualifiedName}-${range.start.line}`,
            name: qualifiedName,
            kind: declKind,
            detail: typeof sym.detail === 'string' ? sym.detail : null,
            range,
            selectionRange,
            origin: 'lean-lsp',
          });
        }
        if (Array.isArray(sym.children) && sym.children.length > 0) {
          const nextPrefix = declKind === 'namespace' ? qualifiedName : undefined;
          for (const child of sym.children) {
            visit(child, nextPrefix ?? prefix);
          }
        }
      }
    };

    for (const rootSym of raw) {
      visit(rootSym);
    }
    return documentText === undefined
      ? flattened
      : this.refineDeclarationKinds(uri, documentText, flattened);
  }

  /**
   * Lean gives every declaration symbol the same LSP kind, so `def` and
   * `theorem` are indistinguishable there. Its semantic tokens do carry the
   * declaration keyword: use it when available, keep the symbol kind otherwise.
   */
  private async refineDeclarationKinds(
    uri: string,
    documentText: string,
    declarations: DocumentDeclaration[],
  ): Promise<DocumentDeclaration[]> {
    let tokens: DecodedSemanticToken[] | null = null;
    try {
      tokens = await this.getSemanticTokens(uri, documentText);
    } catch (err) {
      if (isClosedFileLspError(err)) {
        throw err;
      }
    }
    if (!tokens) {
      return declarations;
    }
    const keywords = tokens.filter((tok) => DECLARATION_KEYWORD_KINDS.has(tok.text));
    return declarations.map((decl) => {
      const token = keywords.find(
        (tok) =>
          tok.type === 'keyword' &&
          comparePositions(tok.range.start, decl.range.start) >= 0 &&
          comparePositions(tok.range.start, decl.selectionRange.start) <= 0,
      );
      return token
        ? { ...decl, keyword: token.text, kind: DECLARATION_KEYWORD_KINDS.get(token.text)! }
        : { ...decl, keyword: null };
    });
  }

  /**
   * Inspects a subexpression via Lean RPC `Lean.Widget.InteractiveDiagnostics.infoToInteractive`
   * when an RPC reference is available, falling back to `textDocument/hover`.
   */
  public async getSubexprInfo(
    uri: string,
    line: number,
    character: number,
    rpcInfo?: unknown,
    exprText?: string,
  ): Promise<SubexprPopupInfo | null> {
    if (rpcInfo !== undefined && rpcInfo !== null) {
      try {
        let rpcSessionId = this.rpcSessionByUri.get(uri);
        if (!rpcSessionId) {
          const conn = (await this.sendRequest('$/lean/rpc/connect', {
            uri,
          })) as LeanRpcConnectResult;
          if (conn?.sessionId) {
            rpcSessionId = conn.sessionId;
            this.rpcSessionByUri.set(uri, rpcSessionId);
            this.startRpcKeepAlive(uri, rpcSessionId);
          }
        }

        if (rpcSessionId) {
          const res = (await this.sendRequest('$/lean/rpc/call', {
            sessionId: rpcSessionId,
            method: 'Lean.Widget.InteractiveDiagnostics.infoToInteractive',
            params: rpcInfo,
            textDocument: { uri },
            position: { line, character },
          })) as InfoToInteractiveResult | null;

          if (res && typeof res === 'object') {
            const typeText = res.type ? extractPlainTextFromTaggedText(res.type) : null;
            const explicitExprText = res.exprExplicit
              ? extractPlainTextFromTaggedText(res.exprExplicit)
              : null;
            const docString = typeof res.doc === 'string' && res.doc.trim() ? res.doc.trim() : null;
            if (typeText || explicitExprText || docString) {
              return {
                exprText: exprText ?? explicitExprText ?? '',
                typeText: typeText || null,
                explicitExprText: explicitExprText || null,
                docString,
                origin: 'lean-rpc',
              };
            }
          }
        }
      } catch (err) {
        this.stopRpcKeepAlive(uri);
        this.rpcSessionByUri.delete(uri);
        if (isClosedFileLspError(err)) {
          throw err;
        }
        // Fall through to standard LSP hover when RPC info reference expired or is unavailable
      }
    }

    try {
      const hover = (await this.sendRequest('textDocument/hover', {
        textDocument: { uri },
        position: { line, character },
      })) as LspHoverResult | null;

      if (hover && hover.contents) {
        const hoverText = extractHoverMarkdownText(hover.contents);
        if (hoverText) {
          return {
            exprText: exprText ?? '',
            typeText: hoverText,
            explicitExprText: null,
            docString: null,
            origin: 'lean-lsp',
          };
        }
      }
    } catch (err) {
      if (isClosedFileLspError(err)) {
        throw err;
      }
      // Hover unavailable at position
    }

    return null;
  }

  public async getProofTimeline(
    uri: string,
    version: number,
    positions: Array<{ line: number; character: number; label?: string }>,
    documentContent: string,
    theoremName?: string | null,
  ): Promise<ProofTimeline> {
    const capped = positions.slice(0, 25);
    if (capped.length === 0) {
      return createUnavailableProofTimeline({ documentUri: uri, documentVersion: version });
    }

    const lines = documentContent.split('\n');
    const steps: ProofTimelineStep[] = [];
    let previousGoalCount: number | null = null;
    let previousSnapshot: ProofSnapshot | null = null;
    let authoritativeAvailableCount = 0;

    for (let idx = 0; idx < capped.length; idx += 1) {
      const pos = capped[idx]!;
      const snapshot = await this.getProofSnapshot(uri, version, pos.line, pos.character);
      const rawLine = lines[pos.line] ?? '';
      const lineText = rawLine.trim();
      // Guard: a comment-only line (doc comment `/-- ... -/` or `--`) carries no
      // tactic — never let its prose leak into a graph node label.
      const rawLabel = (pos.label ?? lineText).trim();
      const isCommentOnly = rawLabel.startsWith('/-') || rawLabel.startsWith('--');
      const firstNonWs = rawLine.search(/\S/);
      const startCharacter = firstNonWs >= 0 ? firstNonWs : 0;
      const tacticSource = rawLabel && !isCommentOnly ? rawLabel : `L${pos.line + 1}`;
      const goalsAfter = snapshot.availability === 'available' ? snapshot.goals.length : null;
      if (snapshot.availability === 'available') {
        authoritativeAvailableCount += 1;
      }

      const diff = computeStepContextDiff(previousSnapshot, snapshot);

      steps.push({
        step: {
          id: `step-${version}-${idx}`,
          index: idx,
          range: {
            start: { line: pos.line, character: startCharacter },
            end: { line: pos.line, character: rawLine.length },
          },
          tacticSource,
          goalsBeforeCount: previousGoalCount,
          goalsAfterCount: goalsAfter,
          availability: snapshot.availability,
          origin: snapshot.origin,
        },
        snapshot,
        diff,
      });

      previousGoalCount = goalsAfter;
      previousSnapshot = snapshot;
    }

    const origin =
      steps.find((s) => s.snapshot.origin === 'lean-rpc')?.snapshot.origin ??
      steps.find((s) => s.snapshot.origin === 'lean-lsp')?.snapshot.origin ??
      'app-derived';

    const dependencies = await this.resolveTimelineDependencies(uri, lines, steps);

    return {
      id: `timeline-${version}-${Date.now()}`,
      documentUri: uri,
      documentVersion: version,
      theoremName: theoremName ?? null,
      steps,
      dependencies,
      graph: deriveProofGraphFromTimeline(steps, origin),
      availability:
        authoritativeAvailableCount === steps.length
          ? 'available'
          : authoritativeAvailableCount > 0
            ? 'partial'
            : 'unavailable',
      origin,
      capturedAt: new Date().toISOString(),
    };
  }

  /**
   * Resolves real Lean dependencies referenced on tactic lines using LSP
   * `textDocument/definition` and `textDocument/hover`. Never invents entries
   * that Lean LSP did not actually resolve.
   */
  private async resolveTimelineDependencies(
    uri: string,
    lines: string[],
    steps: ProofTimelineStep[],
  ): Promise<Dependency[]> {
    const localHypNames = new Set<string>();
    for (const entry of steps) {
      for (const goal of entry.snapshot.goals) {
        for (const hyp of goal.hypotheses) {
          for (const hypName of hyp.names) {
            localHypNames.add(hypName);
          }
        }
      }
    }

    const candidates: Array<{ name: string; line: number; character: number }> = [];
    const seenCandidates = new Set<string>();
    const tokenSteps = new Map<string, number[]>();

    for (const entry of steps) {
      const stepIdx = entry.step.index;
      const lineIdx = entry.step.range.start.line;
      const rawLine = lines[lineIdx] ?? '';
      const commentIdx = rawLine.indexOf('--');
      const codeSlice = commentIdx >= 0 ? rawLine.slice(0, commentIdx) : rawLine;
      const identRegex = /[A-Za-z_][A-Za-z0-9_.']*/g;
      let match: RegExpExecArray | null;
      while ((match = identRegex.exec(codeSlice)) !== null) {
        const token = match[0];
        if (
          !token ||
          token.length <= 1 ||
          TACTIC_STOPWORDS.has(token) ||
          localHypNames.has(token)
        ) {
          continue;
        }
        const stepList = tokenSteps.get(token);
        if (stepList) {
          if (!stepList.includes(stepIdx)) {
            stepList.push(stepIdx);
          }
        } else {
          tokenSteps.set(token, [stepIdx]);
        }
        if (seenCandidates.has(token)) {
          continue;
        }
        seenCandidates.add(token);
        candidates.push({ name: token, line: lineIdx, character: match.index });
        if (candidates.length >= 20) {
          break;
        }
      }
      if (candidates.length >= 20) {
        break;
      }
    }

    if (candidates.length === 0) {
      return [];
    }

    const resolved: Dependency[] = [];
    const unresolved: Dependency[] = [];
    const seenNames = new Set<string>();

    for (const candidate of candidates) {
      const stepIndices = (tokenSteps.get(candidate.name) ?? []).sort((a, b) => a - b);
      let defLoc: LspLocation | null = null;
      let lspFailed = false;
      let hoverText = '';
      try {
        const defRaw = await this.sendRequest('textDocument/definition', {
          textDocument: { uri },
          position: { line: candidate.line, character: candidate.character },
        });
        defLoc = extractFirstDefinitionLocation(defRaw);
        if (defLoc) {
          try {
            const hover = (await this.sendRequest('textDocument/hover', {
              textDocument: { uri },
              position: { line: candidate.line, character: candidate.character },
            })) as LspHoverResult | null;
            if (hover?.contents) {
              hoverText = extractHoverMarkdownText(hover.contents);
            }
          } catch {
            // Hover optional; definition alone still proves Lean resolved the symbol
          }
        }
      } catch {
        // LSP request itself failed (timeout/transport): record an explicit
        // unresolved state below instead of silently dropping the token.
        lspFailed = true;
      }

      if (!defLoc) {
        // A null definition is Lean's authoritative "no resolvable declaration"
        // answer and stays silent (no invented entry); only an actual LSP
        // failure is surfaced as unresolved, capped to keep pathological
        // timelines readable.
        if (lspFailed && resolved.length + unresolved.length < 20 && unresolved.length < 8) {
          unresolved.push(
            createUnresolvedDependency({
              id: `dep-unresolved-${candidate.name}-${unresolved.length}`,
              name: candidate.name,
              stepIndices,
            }),
          );
        }
        continue;
      }

      const classified = classifyHoverDeclaration(hoverText, candidate.name);
      if (defLoc.uri === uri && classified.isLocalBinder) {
        continue;
      }

      const depName = classified.canonicalName || candidate.name;
      if (seenNames.has(depName)) {
        continue;
      }
      seenNames.add(depName);

      resolved.push({
        id: `dep-${depName}-${resolved.length}`,
        name: depName,
        kind: classified.kind,
        moduleName: deriveModuleNameFromLeanUri(defLoc.uri, this.options.projectRoot),
        range: defLoc.range,
        availability: 'available',
        origin: 'lean-lsp',
        stepIndices,
        signatureText: hoverText ? hoverText.slice(0, 400) : null,
      });
    }

    return [...resolved, ...unresolved];
  }

  /** Idempotent: every caller waits for the same, complete stop. */
  public shutdown(): Promise<void> {
    this.shutdownPromise ??= this.stopProcess();
    return this.shutdownPromise;
  }

  private async stopProcess(): Promise<void> {
    if (!this.transport) {
      return;
    }

    if (!this.closed) {
      for (const uri of Array.from(this.rpcSessionByUri.keys())) {
        this.releaseRpcSession(uri);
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
    }

    // Lean ends its own workers when it exits by itself: signals come second.
    if (!(await this.waitUntilStopped(GRACEFUL_EXIT_MS))) {
      this.transport.kill('SIGTERM');
      if (!(await this.waitUntilStopped(SIGNAL_EXIT_MS))) {
        this.transport.kill('SIGKILL');
        await this.waitUntilStopped(SIGNAL_EXIT_MS);
      }
    }

    this.closed = true;
  }

  private async waitUntilStopped(timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    const isRunning = () => !this.closed || (this.transport?.isRunning?.() ?? false);
    while (isRunning()) {
      if (Date.now() >= deadline) {
        return false;
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 20));
    }
    return true;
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
        if (this.pending.delete(id)) {
          this.sendNotification('$/cancelRequest', { id });
        }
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
      if (!params || typeof params.uri !== 'string' || !this.openDocumentUris.has(params.uri)) {
        return;
      }
      const expectedVersion = this.expectedDocumentVersionByUri.get(params.uri);
      if (
        typeof params.version === 'number' &&
        expectedVersion !== undefined &&
        params.version < expectedVersion
      ) {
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
      if (this.fileProgressDoneByUri.has(params.uri)) {
        this.scheduleSettled(params.uri);
      }
      this.emit('diagnostics', params.uri, mapped);
      if (mapped.some((diagnostic) => diagnostic.message.includes(TRACE_PLACEHOLDER))) {
        void this.restoreTraces(params.uri, mapped);
      }
      return;
    }

    if (msg.method === '$/lean/fileProgress') {
      const params = msg.params as FileProgressParams | undefined;
      const uri = params?.textDocument?.uri;
      if (uri && this.openDocumentUris.has(uri)) {
        const expectedVersion = this.expectedDocumentVersionByUri.get(uri);
        const progressVersion = params.textDocument.version;
        if (
          typeof progressVersion === 'number' &&
          expectedVersion !== undefined &&
          progressVersion < expectedVersion
        ) {
          return;
        }
        const items = params.processing ?? [];
        const done = items.length === 0 || items.every((p) => p.kind === 2);
        this.clearElaboration(uri);
        if (done) {
          this.fileProgressDoneByUri.set(uri, progressVersion ?? null);
          if (items.length > 0) {
            this.fileProgressFatalByUri.add(uri);
          }
          this.scheduleSettled(uri);
        }
        this.fileProgressAtByUri.set(uri, Date.now());
        this.emit('fileProgress', params);
      }
    }
  }
}

const DECLARATION_KEYWORD_KINDS: ReadonlyMap<string, DocumentDeclaration['kind']> = new Map([
  ['theorem', 'theorem'],
  ['lemma', 'lemma'],
  ['example', 'example'],
  ['def', 'def'],
  ['abbrev', 'def'],
  ['instance', 'def'],
  ['opaque', 'def'],
  ['inductive', 'inductive'],
  ['structure', 'structure'],
  ['class', 'structure'],
  ['axiom', 'other'],
]);

function isClosedFileLspError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return message.includes('-32801') || message.includes('closed file');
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

function mapSymbolKindToDeclarationKind(
  kind: number,
  name: string,
  detail?: string,
): DocumentDeclaration['kind'] {
  const lowerDetail = (detail ?? '').toLowerCase();
  if (lowerDetail.includes('theorem') || kind === 6) {
    return 'theorem';
  }
  if (lowerDetail.includes('lemma')) {
    return 'lemma';
  }
  if (lowerDetail.includes('example') || name.startsWith('example')) {
    return 'example';
  }
  if (lowerDetail.includes('inductive') || kind === 10) {
    return 'inductive';
  }
  if (lowerDetail.includes('structure') || kind === 23 || kind === 5) {
    return 'structure';
  }
  if (lowerDetail.includes('namespace') || kind === 3) {
    return 'namespace';
  }
  if (lowerDetail.includes('def') || kind === 12 || kind === 13 || kind === 14) {
    return 'def';
  }
  return 'other';
}

function extractHoverMarkdownText(contents: LspHoverResult['contents']): string {
  if (typeof contents === 'string') {
    return contents.trim();
  }
  if (Array.isArray(contents)) {
    return contents
      .map((item) => (typeof item === 'string' ? item : item.value))
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  if (contents && typeof contents === 'object' && typeof contents.value === 'string') {
    return contents.value.trim();
  }
  return '';
}

const TACTIC_STOPWORDS = new Set([
  'by',
  'intro',
  'intros',
  'exact',
  'apply',
  'refine',
  'rw',
  'rewrite',
  'simp',
  'dsimp',
  'cases',
  'induction',
  'constructor',
  'left',
  'right',
  'rfl',
  'trivial',
  'done',
  'sorry',
  'admit',
  'have',
  'let',
  'show',
  'calc',
  'match',
  'with',
  'fun',
  'theorem',
  'lemma',
  'def',
  'example',
  'where',
  'in',
  'at',
  'only',
  'using',
  'generalizing',
  'obtain',
  'rcases',
  'rintro',
  'decide',
  'omega',
  'linarith',
  'ring',
]);

function extractFirstDefinitionLocation(
  raw: unknown,
): { uri: string; range: DocumentRange } | null {
  if (!raw) {
    return null;
  }
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (!first || typeof first !== 'object') {
    return null;
  }
  const loc = first as Partial<LspLocation> & Partial<LspLocationLink>;
  if (typeof loc.targetUri === 'string' && (loc.targetSelectionRange || loc.targetRange)) {
    return {
      uri: loc.targetUri,
      range: (loc.targetSelectionRange ?? loc.targetRange)!,
    };
  }
  if (typeof loc.uri === 'string' && loc.range) {
    return {
      uri: loc.uri,
      range: loc.range,
    };
  }
  return null;
}

function classifyHoverDeclaration(
  hoverText: string,
  fallbackName: string,
): {
  kind: Dependency['kind'];
  canonicalName: string;
  isLocalBinder: boolean;
} {
  const cleaned = hoverText.replace(/```[a-z]*\n?/gi, '').trim();
  const sigMatch =
    /^\s*(?:@\[[^\]]+\]\s*)?(theorem|lemma|def|abbrev|axiom|inductive|structure|class)\s+([A-Za-z_][A-Za-z0-9_.']*)/m.exec(
      cleaned,
    );
  if (sigMatch && sigMatch[1]) {
    const kw = sigMatch[1];
    const kind: Dependency['kind'] =
      kw === 'theorem'
        ? 'theorem'
        : kw === 'lemma'
          ? 'lemma'
          : kw === 'axiom'
            ? 'axiom'
            : 'definition';
    return {
      kind,
      canonicalName: sigMatch[2] ?? fallbackName,
      isLocalBinder: false,
    };
  }

  // Local hypothesis / binder hovers look like `hP : P` without a declaration keyword
  const looksLikeLocalHyp =
    Boolean(cleaned) &&
    /^[A-Za-z_][A-Za-z0-9_']*(\s+[A-Za-z_][A-Za-z0-9_']*)*\s*:/.test(cleaned) &&
    !fallbackName.includes('.');

  return {
    kind: fallbackName.includes('.') ? 'theorem' : 'unknown',
    canonicalName: fallbackName,
    isLocalBinder: looksLikeLocalHyp,
  };
}

function deriveModuleNameFromLeanUri(targetUri: string, projectRoot: string): string | null {
  try {
    const normalized = decodeURIComponent(targetUri).replace(/^file:\/\//, '');
    const normalizedRoot = projectRoot.replace(/\\/g, '/').replace(/\/$/, '');
    if (normalized.startsWith(`${normalizedRoot}/`)) {
      const rel = normalized.slice(normalizedRoot.length + 1);
      return rel.replace(/\.lean$/i, '').replace(/[/\\]+/g, '.');
    }
    const markerMatch =
      /(?:\/src\/lean\/|\/lib\/lean\/src\/|\/\.lake\/packages\/[^/]+\/)(.+\.lean)$/i.exec(
        normalized,
      );
    if (markerMatch && markerMatch[1]) {
      return markerMatch[1].replace(/\.lean$/i, '').replace(/[/\\]+/g, '.');
    }
    const baseMatch = /([^/\\]+)\.lean$/i.exec(normalized);
    return baseMatch && baseMatch[1] ? baseMatch[1] : null;
  } catch {
    return null;
  }
}
