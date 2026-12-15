import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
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
import {
  createUnavailableProofSnapshot,
  createUnavailableProofTimeline,
  deriveVerificationResultFromDiagnostics,
} from '@lvl/proof-model';
import { detectLeanEnvironment, inspectLeanProject } from './detector';
import { LeanLspClient, type LspTransport } from './lspClient';
import {
  BridgeSecurityError,
  resolveSafePath,
  resolveSafeRelativePath,
  resolveStrictProjectPath,
  sanitizeLogMessage,
  WorkspaceTrustRegistry,
} from './security';
import type {
  BridgeConfig,
  BridgeLogEntry,
  DocumentOperationResult,
  DocumentSymbolsResponse,
  LeanBridgeService,
  LeanInstallationInfo,
  ProofInfoResponse,
  ProofTimelineResponse,
  SubexprInfoResponse,
  TimelineQueryPosition,
} from './types';

interface ActiveSessionRecord {
  session: LeanSession;
  project: Project;
  client: LeanLspClient;
  documents: Map<string, Document>;
}

export interface LocalLeanBridgeOptions {
  config: BridgeConfig;
  demoProjectPath: string;
  customTransportFactory?: (project: Project) => LspTransport;
}

export class LocalLeanBridgeService extends EventEmitter implements LeanBridgeService {
  private readonly config: BridgeConfig;
  private readonly demoProjectPath: string;
  private readonly customTransportFactory?: (project: Project) => LspTransport;
  private readonly sessions = new Map<string, ActiveSessionRecord>();
  private readonly logs: BridgeLogEntry[] = [];
  private readonly trustRegistry: WorkspaceTrustRegistry;
  private cachedEnvironment: LeanEnvironment | null = null;

  public constructor(options: LocalLeanBridgeOptions) {
    super();
    this.config = options.config;
    this.demoProjectPath = path.resolve(options.demoProjectPath);
    this.customTransportFactory = options.customTransportFactory;
    this.trustRegistry = new WorkspaceTrustRegistry(this.demoProjectPath);
  }

  public async getEnvironmentStatus(): Promise<LeanEnvironment> {
    if (!this.cachedEnvironment) {
      this.cachedEnvironment = await detectLeanEnvironment(this.config.commandTimeoutMs);
    }
    return this.cachedEnvironment;
  }

  public async detectLeanInstallation(forceRefresh = true): Promise<LeanInstallationInfo> {
    if (forceRefresh || !this.cachedEnvironment) {
      this.cachedEnvironment = await detectLeanEnvironment(this.config.commandTimeoutMs);
      this.appendLog(
        'info',
        'bridge',
        `Environment checked: lean=${this.cachedEnvironment.lean.installed}, lake=${this.cachedEnvironment.lake.installed}, elan=${this.cachedEnvironment.elan.installed}`,
      );
    }
    return { environment: this.cachedEnvironment };
  }

  public async listAvailableProjects(): Promise<Project[]> {
    const projects: Project[] = [];
    const visitedRealPaths = new Set<string>();

    if (fs.existsSync(this.demoProjectPath)) {
      const demo = inspectLeanProject(this.demoProjectPath, this.config.allowedRoots, true);
      projects.push(demo);
      visitedRealPaths.add(demo.rootPath);
    }

    const workspaceRoot = this.config.mathlibWorkspaceRoot ?? null;
    if (workspaceRoot && fs.existsSync(workspaceRoot)) {
      const discovered = this.scanWorkspaceDirectory(workspaceRoot, 0, visitedRealPaths);
      discovered.sort(
        (a, b) => a.name.localeCompare(b.name) || a.rootPath.localeCompare(b.rootPath),
      );
      projects.push(...discovered);
    }

    return projects;
  }

  private scanWorkspaceDirectory(
    dir: string,
    depth: number,
    visitedRealPaths: Set<string>,
  ): Project[] {
    if (depth > 4) {
      return [];
    }
    let realDir: string;
    try {
      realDir = fs.realpathSync(dir);
    } catch {
      return [];
    }
    if (visitedRealPaths.has(realDir)) {
      return [];
    }
    visitedRealPaths.add(realDir);

    const results: Project[] = [];
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(realDir, { withFileTypes: true });
    } catch {
      return [];
    }

    const ignoredDirs = new Set(['node_modules', 'build', 'dist', 'dist-bridge', 'target']);

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      if (entry.name.startsWith('.') || ignoredDirs.has(entry.name)) {
        continue;
      }
      const childDir = path.join(realDir, entry.name);
      const looksLikeLeanProject =
        fs.existsSync(path.join(childDir, 'lakefile.toml')) ||
        fs.existsSync(path.join(childDir, 'lakefile.lean')) ||
        fs.existsSync(path.join(childDir, 'lean-toolchain'));

      if (looksLikeLeanProject) {
        try {
          const project = inspectLeanProject(childDir, this.config.allowedRoots, false);
          if (!visitedRealPaths.has(project.rootPath)) {
            visitedRealPaths.add(project.rootPath);
            results.push({
              ...project,
              trustStatus: this.trustRegistry.getTrustStatus(project.rootPath),
            });
          }
        } catch {
          // Unreadable directories are skipped, never crashes the listing.
        }
        // Do not descend into a Lean project's internal module/dependency trees.
        continue;
      }

      results.push(...this.scanWorkspaceDirectory(childDir, depth + 1, visitedRealPaths));
    }

    return results;
  }

  private assertProjectNotDemo(rootReal: string): void {
    const demoReal = fs.existsSync(this.demoProjectPath)
      ? fs.realpathSync(this.demoProjectPath)
      : this.demoProjectPath;
    if (rootReal === demoReal) {
      throw new BridgeSecurityError(
        'The isolated demo project is protected and cannot be modified.',
        'DEMO_PROJECT_PROTECTED',
        403,
      );
    }
  }

  private assertNoActiveSession(rootReal: string): void {
    for (const record of this.sessions.values()) {
      if (record.project.rootPath === rootReal) {
        throw new BridgeSecurityError(
          'Close the Lean session of this project before performing this action.',
          'SESSION_ACTIVE',
          409,
        );
      }
    }
  }

  private assertMutableProjectDirectory(rootReal: string): void {
    this.assertProjectNotDemo(rootReal);
    const protectedRoots = this.config.mathlibWorkspaceRoot
      ? [this.config.mathlibWorkspaceRoot]
      : [];
    resolveStrictProjectPath(rootReal, this.config.allowedRoots, protectedRoots);
    const base = path.basename(rootReal);
    if (base === '.git' || base === '.lake' || base.startsWith('.')) {
      throw new BridgeSecurityError(
        'Hidden or internal directories cannot be mutated as projects.',
        'FORBIDDEN_PROJECT_PATH',
        403,
      );
    }
  }

  public async renameProject(projectPath: string, newName: string): Promise<Project> {
    const safeRoot = resolveSafePath(projectPath, this.config.allowedRoots);
    const rootReal = fs.realpathSync(safeRoot);
    this.assertMutableProjectDirectory(rootReal);
    this.assertNoActiveSession(rootReal);

    const name = newName.trim();
    if (
      !name ||
      name.length > 128 ||
      name.startsWith('.') ||
      name.includes('/') ||
      name.includes('\\') ||
      name.includes('\0') ||
      name === '.' ||
      name === '..'
    ) {
      throw new BridgeSecurityError('Project name is invalid.', 'INVALID_INPUT', 400);
    }

    const target = path.join(path.dirname(rootReal), name);
    const protectedRoots = this.config.mathlibWorkspaceRoot
      ? [this.config.mathlibWorkspaceRoot]
      : [];
    resolveStrictProjectPath(target, this.config.allowedRoots, protectedRoots);
    if (fs.existsSync(target)) {
      throw new BridgeSecurityError(
        'A project with this name already exists in the workspace.',
        'TARGET_EXISTS',
        409,
      );
    }
    fs.renameSync(rootReal, target);
    // Trust was granted to the previous absolute path: the renamed project
    // starts untrusted again (safe default, the user re-approves).
    this.trustRegistry.revokeTrust(rootReal);
    this.appendLog('info', 'bridge', `Project renamed to '${sanitizeLogMessage(name)}'.`);
    return this.inspectProject(target);
  }

  public async deleteProject(projectPath: string): Promise<{ deleted: boolean; name: string }> {
    const safeRoot = resolveSafePath(projectPath, this.config.allowedRoots);
    const rootReal = fs.realpathSync(safeRoot);
    this.assertMutableProjectDirectory(rootReal);
    this.assertNoActiveSession(rootReal);
    if (!fs.statSync(rootReal).isDirectory()) {
      throw new BridgeSecurityError('Project path is not a directory.', 'INVALID_INPUT', 400);
    }

    const name = path.basename(rootReal);
    fs.rmSync(rootReal, { recursive: true, force: false });
    this.trustRegistry.revokeTrust(rootReal);
    this.appendLog(
      'warn',
      'bridge',
      `Project '${sanitizeLogMessage(name)}' deleted from workspace.`,
    );
    return { deleted: true, name };
  }

  public async saveProjectFile(
    projectPath: string,
    relativePath: string,
    content: string,
  ): Promise<Document> {
    if (typeof content !== 'string') {
      throw new BridgeSecurityError('File content must be a string.', 'INVALID_INPUT', 400);
    }
    if (Buffer.byteLength(content, 'utf8') > 1_048_576) {
      throw new BridgeSecurityError(
        'File content exceeds the 1 MiB safety limit.',
        'FILE_TOO_LARGE',
        413,
      );
    }
    const segments = relativePath.split(/[/\\]+/);
    if (
      segments.some(
        (seg) =>
          !seg ||
          seg === '.' ||
          seg === '..' ||
          seg === '.git' ||
          seg === '.lake' ||
          seg.startsWith('.'),
      )
    ) {
      throw new BridgeSecurityError(
        'Writing to hidden or internal (.git/.lake) paths is forbidden.',
        'FORBIDDEN_FILE_PATH',
        403,
      );
    }
    const project = await this.inspectProject(projectPath);
    // The isolated demo project guarantees non-destructive opening: never write to it.
    this.assertProjectNotDemo(project.rootPath);
    if (project.trustStatus !== 'trusted-user') {
      throw new BridgeSecurityError(
        'Saving requires an approved (trusted) user project.',
        'PROJECT_NOT_TRUSTED',
        403,
      );
    }
    const safeFile = resolveSafeRelativePath(project.rootPath, relativePath);
    if (!safeFile.startsWith(project.rootPath + path.sep)) {
      throw new BridgeSecurityError(
        'Relative path escapes the project.',
        'INVALID_RELATIVE_PATH',
        400,
      );
    }
    if (fs.existsSync(safeFile)) {
      const stat = fs.lstatSync(safeFile);
      if (stat.isSymbolicLink()) {
        throw new BridgeSecurityError(
          'Refusing to overwrite a symbolic link.',
          'SYMLINK_FORBIDDEN',
          403,
        );
      }
      if (!stat.isFile()) {
        throw new BridgeSecurityError('Target path is not a regular file.', 'INVALID_INPUT', 400);
      }
    }
    fs.writeFileSync(safeFile, content, 'utf8');
    this.appendLog(
      'info',
      'bridge',
      `File saved: ${sanitizeLogMessage(relativePath)} in '${sanitizeLogMessage(project.name)}'.`,
    );
    return this.readProjectFile(projectPath, relativePath);
  }

  public async inspectProject(projectPath: string): Promise<Project> {
    const resolved = resolveSafePath(projectPath, this.config.allowedRoots);
    const demoReal = fs.existsSync(this.demoProjectPath)
      ? fs.realpathSync(this.demoProjectPath)
      : this.demoProjectPath;
    const isDemo = resolved === demoReal;
    const project = inspectLeanProject(resolved, this.config.allowedRoots, isDemo);
    return {
      ...project,
      trustStatus: this.trustRegistry.getTrustStatus(project.rootPath),
    };
  }

  public async trustProject(projectPath: string): Promise<Project> {
    const project = await this.inspectProject(projectPath);
    if (!project.isIsolatedDemo) {
      const protectedRoots = this.config.mathlibWorkspaceRoot
        ? [this.config.mathlibWorkspaceRoot]
        : [];
      resolveStrictProjectPath(project.rootPath, this.config.allowedRoots, protectedRoots);
      this.trustRegistry.trustProject(project.rootPath);
      this.appendLog('info', 'security', `Workspace trust granted for project '${project.name}'.`);
    }
    return {
      ...project,
      trustStatus: this.trustRegistry.getTrustStatus(project.rootPath),
    };
  }

  public async revokeProjectTrust(projectPath: string): Promise<Project> {
    const project = await this.inspectProject(projectPath);
    this.trustRegistry.revokeTrust(project.rootPath);
    this.appendLog('info', 'security', `Workspace trust revoked for project '${project.name}'.`);
    return {
      ...project,
      trustStatus: this.trustRegistry.getTrustStatus(project.rootPath),
    };
  }

  public async readProjectFile(projectPath: string, relativePath: string): Promise<Document> {
    const safeProjectRoot = resolveSafePath(projectPath, this.config.allowedRoots);
    const safeFile = resolveSafeRelativePath(safeProjectRoot, relativePath);
    if (!fs.existsSync(safeFile) || !fs.statSync(safeFile).isFile()) {
      throw new BridgeSecurityError('Requested Lean file does not exist.', 'FILE_NOT_FOUND', 404);
    }

    const content = fs.readFileSync(safeFile, 'utf8');
    const uri = pathToFileURL(safeFile).toString();
    return {
      id: `doc-${Buffer.from(uri).toString('base64url').slice(0, 16)}`,
      uri,
      relativePath,
      languageId: 'lean4',
      version: 1,
      content,
      isDirty: false,
      isStaticExample: true,
      origin: 'static-example',
      updatedAt: new Date().toISOString(),
    };
  }

  public async startSession(projectPath: string): Promise<LeanSession> {
    if (this.sessions.size >= this.config.maxConcurrentSessions) {
      throw new BridgeSecurityError(
        `Maximum concurrent Lean sessions (${this.config.maxConcurrentSessions}) reached.`,
        'SESSION_LIMIT_REACHED',
        429,
      );
    }

    const project = await this.inspectProject(projectPath);
    if (!this.trustRegistry.isTrusted(project.rootPath)) {
      this.appendLog(
        'warn',
        'security',
        `Blocked Lean LSP start for untrusted project '${project.name}'.`,
      );
      throw new BridgeSecurityError(
        'Workspace trust approval is required before launching Lean on an external project.',
        'PROJECT_NOT_TRUSTED',
        403,
      );
    }

    const { environment: env } = await this.detectLeanInstallation(false);

    if (!env.lean.installed && !this.customTransportFactory) {
      throw new Error(
        'Lean 4 executable is not installed on this system. Cannot start a formal Lean session.',
      );
    }

    const useLake = Boolean(env.lake.installed && project.lakefileKind !== 'none');
    const executable = useLake ? (env.lake.path ?? 'lake') : (env.lean.path ?? 'lean');
    const args = useLake ? ['env', 'lean', '--server'] : ['--server'];

    const sessionId = `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const startedAt = new Date().toISOString();

    const client = new LeanLspClient({
      projectRoot: project.rootPath,
      executable,
      args,
      requestTimeoutMs: this.config.lspRequestTimeoutMs,
      transportFactory: this.customTransportFactory
        ? () => this.customTransportFactory!(project)
        : undefined,
    });

    client.on('diagnostics', (uri: string, diagnostics: Diagnostic[]) => {
      this.emit('diagnostics', {
        sessionId,
        uri,
        diagnostics,
        version: client.getDiagnosticVersion(uri),
      });
    });

    client.on('fileProgress', (progress: unknown) => {
      this.emit('fileProgress', { sessionId, progress });
    });

    client.on('stderr', (text: string) => {
      this.appendLog('warn', 'process', text);
    });

    client.on('protocolError', (err: Error) => {
      this.appendLog('error', 'lsp', err.message);
    });

    client.on(
      'exit',
      ({ code, signal }: { code: number | null; signal: NodeJS.Signals | null }) => {
        this.appendLog(
          'info',
          'process',
          `Lean LSP process exited (code=${code}, signal=${signal}).`,
        );
        const rec = this.sessions.get(sessionId);
        if (rec && rec.session.state !== 'stopping' && rec.session.state !== 'stopped') {
          rec.session.state = 'stopped';
          this.emit('sessionChanged', rec.session);
        }
        this.sessions.delete(sessionId);
      },
    );

    this.appendLog(
      'info',
      'lsp',
      `Starting Lean LSP session using ${path.basename(executable)} ${args.join(' ')}`,
    );
    const initResult = await client.startAndInitialize();

    const session: LeanSession = {
      id: sessionId,
      projectId: project.id,
      projectPath: project.rootPath,
      state: 'ready',
      pid: client.pid,
      command: `${path.basename(executable)} ${args.join(' ')}`,
      serverCapabilities: initResult.capabilities ?? {},
      rpcAvailable: Boolean((initResult.capabilities as Record<string, unknown>)?.['experimental']),
      startedAt,
      lastActivityAt: new Date().toISOString(),
      errorMessage: null,
      origin: 'lean-lsp',
    };

    this.sessions.set(sessionId, {
      session,
      project,
      client,
      documents: new Map(),
    });

    this.emit('sessionChanged', session);
    return session;
  }

  public async stopSession(sessionId: string): Promise<void> {
    const rec = this.sessions.get(sessionId);
    if (!rec) {
      return;
    }
    rec.session.state = 'stopping';
    await rec.client.shutdown();
    rec.session.state = 'stopped';
    this.sessions.delete(sessionId);
    this.appendLog('info', 'lsp', `Lean LSP session ${sessionId} stopped cleanly.`);
    this.emit('sessionChanged', rec.session);
  }

  public async openDocument(
    sessionId: string,
    relativePath: string,
    contentOverride?: string,
  ): Promise<DocumentOperationResult> {
    const rec = this.requireSession(sessionId);
    const baseDoc = await this.readProjectFile(rec.project.rootPath, relativePath);
    const content = contentOverride ?? baseDoc.content;
    const document: Document = {
      ...baseDoc,
      version: 1,
      content,
      isDirty: contentOverride !== undefined && contentOverride !== baseDoc.content,
      isStaticExample: false,
      origin: 'lean-lsp',
      updatedAt: new Date().toISOString(),
    };

    rec.documents.set(relativePath, document);
    rec.session.lastActivityAt = document.updatedAt;
    rec.client.openDocument(document.uri, document.content, document.version);
    const diagnostics = await rec.client.waitForDiagnostics(document.uri, 2500);
    const verification = deriveVerificationResultFromDiagnostics({
      documentUri: document.uri,
      documentVersion: document.version,
      diagnosticVersion: rec.client.getDiagnosticVersion(document.uri),
      diagnostics,
      leanConnected: true,
      hasReceivedLspDiagnostics: rec.client.hasReceivedDiagnosticsFor(
        document.uri,
        document.version,
      ),
    });

    return { document, diagnostics, verification };
  }

  public async updateDocument(
    sessionId: string,
    relativePath: string,
    content: string,
    version: number,
  ): Promise<DocumentOperationResult> {
    const rec = this.requireSession(sessionId);
    const existing =
      rec.documents.get(relativePath) ??
      (await this.readProjectFile(rec.project.rootPath, relativePath));
    const document: Document = {
      ...existing,
      version,
      content,
      isDirty: true,
      isStaticExample: false,
      origin: 'lean-lsp',
      updatedAt: new Date().toISOString(),
    };

    rec.documents.set(relativePath, document);
    rec.session.lastActivityAt = document.updatedAt;
    const activityBefore = rec.client.getLastFileProgressAt(document.uri);
    rec.client.updateDocument(document.uri, content, version);
    let diagnostics = await rec.client.waitForDiagnostics(document.uri, 2500);
    if (
      !rec.client.hasReceivedDiagnosticsFor(document.uri, version) &&
      rec.client.getLastFileProgressAt(document.uri) <= activityBefore
    ) {
      // The LSP worker lost the file (it restarts when Lake rebuilds the
      // imports, e.g. the first Mathlib import): the didChange above was
      // silently ignored, and without recovery every later sync would hang
      // the UI. Invalidate local RPC/cache state and re-open to recover.
      this.appendLog(
        'warn',
        'lsp',
        `No LSP activity for ${relativePath} after update — the worker likely dropped the file; re-opening it to recover.`,
      );
      rec.client.invalidateDocumentState(document.uri);
      rec.client.openDocument(document.uri, content, version);
      diagnostics = await rec.client.waitForDiagnostics(document.uri, 2500);
    }
    const verification = deriveVerificationResultFromDiagnostics({
      documentUri: document.uri,
      documentVersion: version,
      diagnosticVersion: rec.client.getDiagnosticVersion(document.uri),
      diagnostics,
      leanConnected: true,
      hasReceivedLspDiagnostics: rec.client.hasReceivedDiagnosticsFor(document.uri, version),
    });

    return { document, diagnostics, verification };
  }

  public async closeDocument(sessionId: string, relativePath: string): Promise<void> {
    const rec = this.requireSession(sessionId);
    const doc = rec.documents.get(relativePath);
    if (!doc) {
      return;
    }
    rec.client.closeDocument(doc.uri);
    rec.documents.delete(relativePath);
  }

  public getDiagnostics(sessionId: string, relativePath?: string): Diagnostic[] {
    const rec = this.requireSession(sessionId);
    if (!relativePath) {
      return rec.client.getDiagnostics();
    }
    const doc = rec.documents.get(relativePath);
    if (!doc) {
      return [];
    }
    return rec.client.getDiagnostics(doc.uri);
  }

  public async getDocumentSymbols(
    sessionId: string,
    relativePath: string,
  ): Promise<DocumentSymbolsResponse> {
    const rec = this.requireSession(sessionId);
    resolveSafeRelativePath(rec.project.rootPath, relativePath);
    const doc = rec.documents.get(relativePath);
    if (!doc) {
      return { declarations: [] };
    }
    const declarations = await this.withClosedFileRecovery(rec, relativePath, doc, () =>
      rec.client.getDocumentSymbols(doc.uri),
    );
    return { declarations };
  }

  public async getSubexprInfo(
    sessionId: string,
    relativePath: string,
    line: number,
    character: number,
    rpcInfo?: unknown,
    exprText?: string,
  ): Promise<SubexprInfoResponse> {
    const rec = this.requireSession(sessionId);
    resolveSafeRelativePath(rec.project.rootPath, relativePath);
    const doc = rec.documents.get(relativePath);
    if (!doc) {
      return { info: null };
    }
    const info = await this.withClosedFileRecovery(rec, relativePath, doc, () =>
      rec.client.getSubexprInfo(doc.uri, line, character, rpcInfo, exprText),
    );
    return { info };
  }

  public async getProofInformation(
    sessionId: string,
    relativePath: string,
    line: number,
    character: number,
  ): Promise<ProofInfoResponse> {
    const rec = this.requireSession(sessionId);
    const doc = rec.documents.get(relativePath);
    if (!doc) {
      const safeFile = resolveSafeRelativePath(rec.project.rootPath, relativePath);
      const uri = pathToFileURL(safeFile).toString();
      const snapshot: ProofSnapshot = createUnavailableProofSnapshot({
        documentUri: uri,
        documentVersion: 0,
        position: { line, character },
        reason: 'Document is not open in the active Lean LSP session.',
      });
      const verification: VerificationResult = deriveVerificationResultFromDiagnostics({
        documentUri: uri,
        documentVersion: 0,
        diagnostics: [],
        leanConnected: true,
        hasReceivedLspDiagnostics: false,
      });
      return { snapshot, verification };
    }

    const snapshot = await this.withClosedFileRecovery(rec, relativePath, doc, () =>
      rec.client.getProofSnapshot(doc.uri, doc.version, line, character),
    );
    const diagnostics = rec.client.getDiagnostics(doc.uri);
    const verification = deriveVerificationResultFromDiagnostics({
      documentUri: doc.uri,
      documentVersion: doc.version,
      diagnosticVersion: rec.client.getDiagnosticVersion(doc.uri),
      diagnostics,
      leanConnected: true,
      hasReceivedLspDiagnostics: rec.client.hasReceivedDiagnosticsFor(doc.uri, doc.version),
    });
    return { snapshot, verification };
  }

  /**
   * The Lean LSP worker restarts when Lake rebuilds the file's imports (typical
   * on the first Mathlib import) and forgets every open file: subsequent
   * requests fail with -32801 "Cannot process request to closed file". Detect
   * that case, invalidate stale RPC/cache state, re-open the document (which
   * re-registers and re-elaborates it), and retry the operation once.
   */
  private async withClosedFileRecovery<T>(
    rec: { client: LeanLspClient },
    relativePath: string,
    doc: Document,
    op: () => Promise<T>,
  ): Promise<T> {
    try {
      return await op();
    } catch (err) {
      if (!LocalLeanBridgeService.isClosedFileError(err)) {
        throw err;
      }
      this.appendLog(
        'warn',
        'lsp',
        `LSP reported ${relativePath} as closed (worker restart) — re-opening the document to recover.`,
      );
      rec.client.invalidateDocumentState(doc.uri);
      rec.client.openDocument(doc.uri, doc.content, doc.version);
      await rec.client.waitForDiagnostics(doc.uri, 2500);
      return op();
    }
  }

  private static isClosedFileError(err: unknown): boolean {
    const message = err instanceof Error ? err.message : String(err);
    return message.includes('-32801') || message.includes('closed file');
  }

  public async getProofTimeline(
    sessionId: string,
    relativePath: string,
    positions: TimelineQueryPosition[],
    theoremName?: string | null,
  ): Promise<ProofTimelineResponse> {
    const rec = this.requireSession(sessionId);
    const doc = rec.documents.get(relativePath);
    if (!doc) {
      const safeFile = resolveSafeRelativePath(rec.project.rootPath, relativePath);
      const uri = pathToFileURL(safeFile).toString();
      const timeline: ProofTimeline = createUnavailableProofTimeline({
        documentUri: uri,
        documentVersion: 0,
      });
      const verification = deriveVerificationResultFromDiagnostics({
        documentUri: uri,
        documentVersion: 0,
        diagnostics: [],
        leanConnected: true,
        hasReceivedLspDiagnostics: false,
      });
      return { timeline, verification };
    }

    const timeline = await this.withClosedFileRecovery(rec, relativePath, doc, () =>
      rec.client.getProofTimeline(doc.uri, doc.version, positions, doc.content, theoremName),
    );
    const diagnostics = rec.client.getDiagnostics(doc.uri);
    const verification = deriveVerificationResultFromDiagnostics({
      documentUri: doc.uri,
      documentVersion: doc.version,
      diagnosticVersion: rec.client.getDiagnosticVersion(doc.uri),
      diagnostics,
      leanConnected: true,
      hasReceivedLspDiagnostics: rec.client.hasReceivedDiagnosticsFor(doc.uri, doc.version),
    });
    return { timeline, verification };
  }

  public getLogs(limit = 100): BridgeLogEntry[] {
    return this.logs.slice(-limit);
  }

  public async shutdownAll(): Promise<void> {
    const ids = Array.from(this.sessions.keys());
    await Promise.all(ids.map((id) => this.stopSession(id)));
  }

  public appendLog(
    level: BridgeLogEntry['level'],
    category: BridgeLogEntry['category'],
    message: string,
  ): void {
    const entry: BridgeLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      level,
      category,
      message: sanitizeLogMessage(message),
    };
    this.logs.push(entry);
    if (this.logs.length > 200) {
      this.logs.shift();
    }
    this.emit('log', entry);
  }

  private requireSession(sessionId: string): ActiveSessionRecord {
    const rec = this.sessions.get(sessionId);
    if (!rec) {
      throw new BridgeSecurityError('Unknown or expired Lean session.', 'SESSION_NOT_FOUND', 404);
    }
    return rec;
  }
}
