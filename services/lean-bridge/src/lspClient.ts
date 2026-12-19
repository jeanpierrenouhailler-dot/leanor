import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import type { Readable, Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import {
  encodeLspMessage,
  extractPlainTextFromTaggedText,
  extractTaggedTextTree,
  isJsonRpcNotification,
  isJsonRpcRequest,
  isJsonRpcResponse,
  LspMessageParser,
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
} from '@lvl/lean-protocol';
import type {
  Dependency,
  Diagnostic,
  DiagnosticSeverity,
  DocumentDeclaration,
  DocumentRange,
  Goal,
  Hypothesis,
  ProofSnapshot,
  ProofTimeline,
  ProofTimelineStep,
  SubexprPopupInfo,
} from '@lvl/proof-model';
import {
  computeStepContextDiff,
  createUnavailableProofSnapshot,
  createUnavailableProofTimeline,
  createUnresolvedDependency,
  deriveProofGraphFromTimeline,
} from '@lvl/proof-model';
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
  private readonly expectedDocumentVersionByUri = new Map<string, number>();
  private readonly fileProgressDoneByUri = new Set<string>();
  private readonly fileProgressAtByUri = new Map<string, number>();
  private readonly openDocumentUris = new Set<string>();
  private readonly rpcSessionByUri = new Map<string, string>();
  private readonly rpcKeepAliveTimers = new Map<string, NodeJS.Timeout>();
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
        version: '0.1.1',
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
    };

    const initResult = (await this.sendRequest('initialize', initParams)) as InitializeResult;
    this.capabilities = initResult.capabilities ?? {};
    this.sendNotification('initialized', {});
    return initResult;
  }

  public openDocument(uri: string, text: string, version = 1): void {
    this.releaseRpcSession(uri);
    this.diagnosticsByUri.delete(uri);
    this.diagnosticVersionsByUri.delete(uri);
    this.fileProgressDoneByUri.delete(uri);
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
    this.fileProgressDoneByUri.delete(uri);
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
    this.fileProgressDoneByUri.delete(uri);
    this.openDocumentUris.delete(uri);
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
    this.fileProgressDoneByUri.delete(uri);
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

  public async waitForDiagnostics(uri: string, timeoutMs = 4000): Promise<Diagnostic[]> {
    const current = this.getDiagnostics(uri);
    if (this.hasReceivedDiagnosticsFor(uri) && current.length > 0) {
      return current;
    }
    return new Promise((resolve) => {
      let settled = false;
      let sawDone = this.fileProgressDoneByUri.has(uri);
      let settleTimer: ReturnType<typeof setTimeout> | null = null;
      const finish = () => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        if (settleTimer) {
          clearTimeout(settleTimer);
        }
        this.off('diagnostics', onDiag);
        this.off('fileProgress', onProgress);
        resolve(this.getDiagnostics(uri));
      };
      const timer = setTimeout(finish, timeoutMs);

      const scheduleSettle = () => {
        if (!settleTimer) {
          settleTimer = setTimeout(finish, 200);
        }
      };

      // Lean publishes an empty batch first, then elaboration results: only a
      // non-empty publish or the fileProgress "done" marker means it settled.
      const onDiag = (eventUri: string, diagnostics: Diagnostic[]) => {
        if (eventUri !== uri) {
          return;
        }
        if (diagnostics.length > 0) {
          finish();
        } else if (sawDone) {
          scheduleSettle();
        }
      };
      const onProgress = (params: FileProgressParams) => {
        if (params.textDocument?.uri !== uri) {
          return;
        }
        const items = params.processing ?? [];
        const done = items.length === 0 || items.every((p) => p.kind === 2);
        // Lean 4 may flush the elaboration diagnostics just after the done
        // marker, so settle on done only after a short grace period.
        if (done) {
          sawDone = true;
          if (this.hasReceivedDiagnosticsFor(uri)) {
            scheduleSettle();
          }
        }
      };
      this.on('diagnostics', onDiag);
      this.on('fileProgress', onProgress);

      if (sawDone && this.hasReceivedDiagnosticsFor(uri)) {
        scheduleSettle();
      }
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
    let closedFileError: unknown = null;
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
  public async getDocumentSymbols(uri: string): Promise<DocumentDeclaration[]> {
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
    return flattened;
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

  public async shutdown(): Promise<void> {
    if (!this.transport || this.closed) {
      return;
    }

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
      this.emit('diagnostics', params.uri, mapped);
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
        if (done) {
          this.fileProgressDoneByUri.add(uri);
        } else {
          this.fileProgressDoneByUri.delete(uri);
        }
        this.fileProgressAtByUri.set(uri, Date.now());
        this.emit('fileProgress', params);
      }
    }
  }
}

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
