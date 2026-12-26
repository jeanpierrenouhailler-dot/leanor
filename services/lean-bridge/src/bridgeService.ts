import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  Diagnostic,
  Document,
  DocumentPosition,
  LeanEnvironment,
  LeanSession,
  LeanWidgetsResponse,
  Project,
  ProofSnapshot,
  ProofTimeline,
  VerificationResult,
} from '@lvl/proof-model';
import {
  attachAnalysis,
  buildValidationFlow,
  createUnavailableProofSnapshot,
  createUnavailableProofTimeline,
  deriveVerificationResultFromDiagnostics,
  buildFileGraph,
  buildProjectGraph,
  describeEnvironment,
  PROJECT_CONFIG_FILES,
  type AnalysisEnvironment,
  type LakeOption,
} from '@lvl/proof-model';
import {
  analyseDependencies,
  analyseFile,
  readLakeOptions,
  readProjectImports,
  type ProbeOutcome,
  type ProbeParams,
  type ProbeRun,
} from './dependencyAnalysis';
import {
  detectLeanEnvironment,
  inspectLeanProject,
  listLeanSources,
  probeProjectLeanVersion,
} from './detector';
import { LeanLspClient, type LspTransport } from './lspClient';
import {
  parsePatternDiagnostics,
  PATTERN_SEARCH_FILE,
  patternSearchText,
  type MathlibPatternResponse,
} from './mathlibPattern';
import { observeDeclaration } from './proofFlow';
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
  ValidationFlowQuery,
  ValidationFlowResponse,
  ProjectGraphResponse,
} from './types';

interface ActiveSessionRecord {
  session: LeanSession;
  project: Project;
  client: LeanLspClient;
  documents: Map<string, Document>;
  /** Page that started the session; null for callers that stop it themselves. */
  clientId: string | null;
  executable: string;
  /** Arguments leading to the `lean` command (`env lean` behind Lake). */
  leanArgs: string[];
  /**
   * Size and modification time of the project's sources and Lake files when Lean
   * last opened each document: its imports were read then, not since.
   */
  importStamps?: Map<string, ProjectStamp>;
  /** Last Mathlib `#find` sent to the hidden document of this session. */
  patternSearch?: { uri: string; version: number; pattern: string; startedAt: number };
}

/** Path → "size:mtime" of the files that decide what Lean reads for a document. */
type ProjectStamp = Map<string, string>;

function stampProject(root: string): ProjectStamp {
  const stamp: ProjectStamp = new Map();
  for (const relativePath of [...PROJECT_CONFIG_FILES, ...listLeanSources(root)]) {
    try {
      const stat = fs.statSync(path.join(root, relativePath));
      stamp.set(relativePath, `${stat.size}:${stat.mtimeMs}`);
    } catch {
      // Absent: compared as such.
    }
  }
  return stamp;
}

/** Files added, removed or changed between two stamps, except the document itself. */
function changedFiles(before: ProjectStamp, after: ProjectStamp, own: string): string[] {
  const names = new Set([...before.keys(), ...after.keys()]);
  return Array.from(names)
    .filter((name) => name !== own && before.get(name) !== after.get(name))
    .sort((a, b) => a.localeCompare(b));
}

/** Event stream of one page, identified by the id it generated when loading. */
interface ClientPresence {
  streams: number;
  releaseTimer: NodeJS.Timeout | null;
}

/** A second elaboration of a large Mathlib file takes minutes, not seconds. */
const DEPENDENCY_TIMEOUT_MS = 180_000;

/** The only analysis running: each one loads Lean's libraries again. */
interface RunningAnalysis {
  sessionId: string;
  controller: AbortController;
  done: Promise<unknown>;
}

export interface LocalLeanBridgeOptions {
  config: BridgeConfig;
  demoProjectPath: string;
  customTransportFactory?: (project: Project) => LspTransport;
  /** Delay left to a page to reopen its event stream before its sessions end. */
  clientReconnectGraceMs?: number;
}

/** A new file: folders and name made of letters, digits and `_`, starting with a letter. */
const NEW_FILE_PATH = /^(?:[A-Za-z][A-Za-z0-9_]{0,63}\/){0,4}[A-Za-z][A-Za-z0-9_]{0,63}\.lean$/;

export class LocalLeanBridgeService extends EventEmitter implements LeanBridgeService {
  private readonly config: BridgeConfig;
  private readonly demoProjectPath: string;
  private readonly customTransportFactory?: (project: Project) => LspTransport;
  private readonly clientReconnectGraceMs: number;
  private readonly sessions = new Map<string, ActiveSessionRecord>();
  private readonly clients = new Map<string, ClientPresence>();
  private readonly logs: BridgeLogEntry[] = [];
  private readonly trustRegistry: WorkspaceTrustRegistry;
  private cachedEnvironment: LeanEnvironment | null = null;
  private analysis: RunningAnalysis | null = null;

  public constructor(options: LocalLeanBridgeOptions) {
    super();
    this.config = options.config;
    this.demoProjectPath = path.resolve(options.demoProjectPath);
    this.customTransportFactory = options.customTransportFactory;
    this.clientReconnectGraceMs = options.clientReconnectGraceMs ?? 5000;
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

  /**
   * Creates a new, empty Lean file in an existing folder of an approved user project.
   * Never overwrites: a file already there is refused. The file starts with
   * `import Mathlib` when the project depends on Mathlib.
   */
  public async createProjectFile(projectPath: string, relativePath: string): Promise<Document> {
    if (typeof relativePath !== 'string' || !NEW_FILE_PATH.test(relativePath)) {
      throw new BridgeSecurityError(
        'The file name must be a Lean module path such as Folder/MyFile.lean.',
        'INVALID_FILE_NAME',
        400,
      );
    }
    const project = await this.inspectProject(projectPath);
    this.assertProjectNotDemo(project.rootPath);
    if (project.trustStatus !== 'trusted-user') {
      throw new BridgeSecurityError(
        'Creating a file requires an approved (trusted) user project.',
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
    const parent = path.dirname(safeFile);
    if (!fs.existsSync(parent) || !fs.lstatSync(parent).isDirectory()) {
      throw new BridgeSecurityError(
        'The folder of the new file does not exist in the project.',
        'FOLDER_NOT_FOUND',
        400,
      );
    }
    const content = project.hasMathlib ? 'import Mathlib\n\n' : '';
    try {
      // 'wx' fails if anything already exists at that path: nothing is ever overwritten.
      fs.writeFileSync(safeFile, content, { encoding: 'utf8', flag: 'wx' });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new BridgeSecurityError('A file with this name already exists.', 'FILE_EXISTS', 409);
      }
      throw err;
    }
    this.appendLog(
      'info',
      'bridge',
      `File created: ${sanitizeLogMessage(relativePath)} in '${sanitizeLogMessage(project.name)}'.`,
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

  public async startSession(
    projectPath: string,
    clientId: string | null = null,
  ): Promise<LeanSession> {
    if (this.sessions.size >= this.config.maxConcurrentSessions) {
      // A reloaded page must not wait for the delay given to the previous one.
      await Promise.all(
        Array.from(this.clients)
          .filter(([, presence]) => presence.streams === 0)
          .map(([id]) => this.releaseClient(id)),
      );
    }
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
    const leanArgs = useLake ? ['env', 'lean'] : [];
    const args = [...leanArgs, '--server'];

    const leanVersion = this.customTransportFactory
      ? null
      : await probeProjectLeanVersion(
          executable,
          leanArgs,
          project.rootPath,
          this.config.commandTimeoutMs,
        );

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

    client.on('elaborationSettled', (uri: string) => {
      const rec = this.sessions.get(sessionId);
      const doc = rec && Array.from(rec.documents.values()).find((d) => d.uri === uri);
      if (rec && doc) {
        this.emit('verification', { sessionId, verification: this.verificationOf(rec, doc) });
      }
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
        void this.cancelAnalysis(sessionId);
      },
    );

    this.appendLog(
      'info',
      'lsp',
      `Starting Lean LSP session using ${path.basename(executable)} ${args.join(' ')}`,
    );
    let initResult: Awaited<ReturnType<LeanLspClient['startAndInitialize']>>;
    try {
      initResult = await client.startAndInitialize();
    } catch (err) {
      await client.shutdown(); // No session refers to this process: end it here.
      throw err;
    }

    const session: LeanSession = {
      id: sessionId,
      projectId: project.id,
      projectPath: project.rootPath,
      state: 'ready',
      pid: client.pid,
      command: `${path.basename(executable)} ${args.join(' ')}`,
      leanVersion,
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
      clientId,
      executable,
      leanArgs,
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
    await Promise.all([this.cancelAnalysis(sessionId), rec.client.shutdown()]);
    rec.session.state = 'stopped';
    this.sessions.delete(sessionId);
    this.appendLog('info', 'lsp', `Lean LSP session ${sessionId} stopped cleanly.`);
    this.emit('sessionChanged', rec.session);
  }

  /** A page opened its event stream: it is alive, its sessions are kept. */
  public clientConnected(clientId: string): void {
    const presence = this.clients.get(clientId) ?? { streams: 0, releaseTimer: null };
    presence.streams += 1;
    if (presence.releaseTimer) {
      clearTimeout(presence.releaseTimer);
      presence.releaseTimer = null;
    }
    this.clients.set(clientId, presence);
  }

  /**
   * A page lost its event stream: reloaded, closed, or briefly disconnected.
   * Nobody else knows its sessions, so they end unless it comes back in time.
   */
  public clientDisconnected(clientId: string): void {
    const presence = this.clients.get(clientId);
    if (!presence) {
      return;
    }
    presence.streams -= 1;
    if (presence.streams === 0) {
      presence.releaseTimer = setTimeout(
        () => void this.releaseClient(clientId),
        this.clientReconnectGraceMs,
      );
      presence.releaseTimer.unref();
    }
  }

  /** Ids of the sessions started by this page that are still running. */
  public sessionIdsOf(clientId: string): string[] {
    return Array.from(this.sessions.values())
      .filter((rec) => rec.clientId === clientId && rec.session.state !== 'stopping')
      .map((rec) => rec.session.id);
  }

  private async releaseClient(clientId: string): Promise<void> {
    const presence = this.clients.get(clientId);
    if (presence?.releaseTimer) {
      clearTimeout(presence.releaseTimer);
    }
    this.clients.delete(clientId);
    const orphans = Array.from(this.sessions.values()).filter((rec) => rec.clientId === clientId);
    for (const { session } of orphans) {
      this.appendLog('info', 'bridge', `Page closed or reloaded: stopping session ${session.id}.`);
    }
    await Promise.all(orphans.map(({ session }) => this.stopSession(session.id)));
  }

  /** The only verdict on an open document: Lean's, for its current version. */
  private verificationOf(
    rec: Pick<ActiveSessionRecord, 'client'>,
    doc: Document,
  ): VerificationResult {
    return deriveVerificationResultFromDiagnostics({
      documentUri: doc.uri,
      documentVersion: doc.version,
      diagnosticVersion: rec.client.getDiagnosticVersion(doc.uri),
      diagnostics: rec.client.getDiagnostics(doc.uri),
      leanConnected: true,
      hasReceivedLspDiagnostics: rec.client.hasReceivedDiagnosticsFor(doc.uri, doc.version),
      elaboration: rec.client.getElaborationState(doc.uri, doc.version),
    });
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
      // Reopening gets a new version: late messages about the previous opening
      // can then never be taken for results about this one.
      version: (rec.documents.get(relativePath)?.version ?? 0) + 1,
      content,
      isDirty: contentOverride !== undefined && contentOverride !== baseDoc.content,
      isStaticExample: false,
      origin: 'lean-lsp',
      updatedAt: new Date().toISOString(),
    };

    rec.documents.set(relativePath, document);
    rec.session.lastActivityAt = document.updatedAt;
    LocalLeanBridgeService.stampImports(rec, relativePath);
    rec.client.openDocument(document.uri, document.content, document.version);
    const diagnostics = await rec.client.waitForDiagnostics(document.uri, 2500);
    const verification = this.verificationOf(rec, document);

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
      LocalLeanBridgeService.stampImports(rec, relativePath);
      rec.client.openDocument(document.uri, content, version);
      diagnostics = await rec.client.waitForDiagnostics(document.uri, 2500);
    }
    const verification = this.verificationOf(rec, document);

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
    if (LocalLeanBridgeService.hasHeaderFailed(rec, doc)) {
      return { declarations: [], headerFailed: true };
    }
    const declarations = await this.withClosedFileRecovery(rec, relativePath, doc, () =>
      rec.client.getDocumentSymbols(doc.uri, doc.content),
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
    const verification = this.verificationOf(rec, doc);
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
    rec: Pick<ActiveSessionRecord, 'client' | 'documents'>,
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
      // Lean also answers -32801 when the content changed under a pending
      // request: re-opening would then push this outdated text back to Lean.
      LocalLeanBridgeService.assertCurrentDocument(rec, relativePath, doc);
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

  private static assertCurrentDocument(
    rec: Pick<ActiveSessionRecord, 'documents'>,
    relativePath: string,
    doc: Document,
  ): void {
    if (rec.documents.get(relativePath) !== doc) {
      throw new BridgeSecurityError(
        'The document changed while Lean was answering; the result was discarded.',
        'STALE_DOCUMENT',
        409,
      );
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
    const verification = this.verificationOf(rec, doc);
    return { timeline, verification };
  }

  /**
   * Observes one declaration for the Validation Flow Map. The answer always
   * describes exactly `query.version`: an outdated request is refused, never
   * answered with another version's data.
   */
  public async getValidationFlow(
    sessionId: string,
    relativePath: string,
    query: ValidationFlowQuery,
    signal?: AbortSignal,
  ): Promise<ValidationFlowResponse> {
    const { rec, doc } = this.requireCurrentDocument(sessionId, relativePath, query.version);

    try {
      const observation = await this.withClosedFileRecovery(rec, relativePath, doc, async () => {
        const elaboration = await rec.client.waitForElaboration(doc.uri, doc.version, 1500, signal);
        LocalLeanBridgeService.assertHeaderRead(rec, doc);
        const declarations = await rec.client.getDocumentSymbols(doc.uri, doc.content);
        const declaration = declarations.filter((d) => d.name === query.declarationName)[
          query.occurrence
        ];
        if (!declaration) {
          throw new BridgeSecurityError(
            'Lean reports no such declaration in this document version.',
            elaboration === 'in-progress' ? 'ELABORATION_PENDING' : 'DECLARATION_NOT_FOUND',
            elaboration === 'in-progress' ? 409 : 404,
          );
        }
        return observeDeclaration({
          client: rec.client,
          uri: doc.uri,
          relativePath,
          version: doc.version,
          content: doc.content,
          declaration,
          occurrence: query.occurrence,
          elaboration,
          signal,
        });
      });
      LocalLeanBridgeService.assertCurrentDocument(rec, relativePath, doc);
      return { flow: buildValidationFlow(observation) };
    } catch (err) {
      if (!(err instanceof BridgeSecurityError) && !this.sessions.has(sessionId)) {
        throw new BridgeSecurityError(
          'The Lean process ended during the analysis.',
          'SESSION_NOT_FOUND',
          404,
        );
      }
      throw err;
    }
  }

  /** The open document, provided it is still the version the caller displays. */
  private requireCurrentDocument(
    sessionId: string,
    relativePath: string,
    version: number,
  ): { rec: ActiveSessionRecord; doc: Document } {
    const rec = this.requireSession(sessionId);
    const safeFile = resolveSafeRelativePath(rec.project.rootPath, relativePath);
    if (!fs.existsSync(safeFile)) {
      throw new BridgeSecurityError(
        'The Lean file no longer exists (deleted or renamed).',
        'FILE_NOT_FOUND',
        404,
      );
    }
    const doc = rec.documents.get(relativePath);
    if (!doc) {
      throw new BridgeSecurityError(
        'The document is not open in this Lean session.',
        'DOCUMENT_NOT_OPEN',
        409,
      );
    }
    if (doc.version !== version) {
      throw new BridgeSecurityError(
        'The requested document version is not the one Lean is working on.',
        'STALE_DOCUMENT',
        409,
      );
    }
    rec.session.lastActivityAt = new Date().toISOString();
    return { rec, doc };
  }

  /**
   * Lean reports a fatal error when it gives up on the header, before looking at
   * any declaration: all it published is then about the header. A worker that
   * crashed reports one too, but with the messages of the declarations, or none.
   */
  private static hasHeaderFailed(rec: Pick<ActiveSessionRecord, 'client'>, doc: Document): boolean {
    const diagnostics = rec.client.getDiagnostics(doc.uri);
    return (
      rec.client.getElaborationState(doc.uri, doc.version) === 'failed' &&
      diagnostics.length > 0 &&
      diagnostics.every((diagnostic) => diagnostic.severity === 'error')
    );
  }

  private static assertHeaderRead(rec: Pick<ActiveSessionRecord, 'client'>, doc: Document): void {
    if (LocalLeanBridgeService.hasHeaderFailed(rec, doc)) {
      throw new BridgeSecurityError(
        'Lean could not read the header of the file (imports).',
        'HEADER_FAILED',
        422,
      );
    }
  }

  private async cancelAnalysis(sessionId: string): Promise<void> {
    if (this.analysis?.sessionId === sessionId) {
      this.analysis.controller.abort();
      await this.analysis.done;
    }
  }

  /**
   * Completes the flow of a declaration with what only Lean's environment knows.
   * Refuses to answer rather than mix two different elaborations.
   */
  public async getValidationFlowWithDependencies(
    sessionId: string,
    relativePath: string,
    query: ValidationFlowQuery,
    signal?: AbortSignal,
  ): Promise<ValidationFlowResponse> {
    const { flow } = await this.getValidationFlow(sessionId, relativePath, query, signal);
    const rec = this.requireSession(sessionId);
    const doc = rec.documents.get(relativePath);
    if (!doc || doc.version !== query.version) {
      throw new BridgeSecurityError('The document changed.', 'STALE_DOCUMENT', 409);
    }
    if (flow.elaboration === 'in-progress') {
      throw new BridgeSecurityError(
        'Lean has not finished this document version.',
        'ELABORATION_PENDING',
        409,
      );
    }
    const { value: result, lakeOptions } = await this.runAnalysis(
      sessionId,
      flow.declaration.name,
      signal,
      (params) =>
        analyseDependencies({
          ...params,
          content: doc.content,
          position: flow.declaration.selectionRange.start,
          declarationName: flow.declaration.name,
        }),
      relativePath,
    );
    LocalLeanBridgeService.assertCurrentDocument(rec, relativePath, doc);
    LocalLeanBridgeService.assertSameErrors(rec, doc, result.errorLines);
    const environment = LocalLeanBridgeService.environmentOf(
      rec,
      result.run,
      lakeOptions,
      relativePath,
    );
    return {
      flow: attachAnalysis(
        flow,
        {
          ...result,
          observation: result.observation && { ...result.observation, environment },
        },
        doc.content,
      ),
    };
  }

  /** Map of the project's files, from the imports Lean reads in their headers. */
  public async getProjectGraph(
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<ProjectGraphResponse> {
    const rec = this.requireSession(sessionId);
    const files = listLeanSources(rec.project.rootPath).map((relativePath) => ({
      relativePath,
      // Unsaved edits live in the session: they are what the reader sees.
      text: rec.documents.get(relativePath)?.content ?? null,
    }));
    const { value: result } = await this.runAnalysis(
      sessionId,
      'project imports',
      signal,
      (params) => readProjectImports({ ...params, files }),
      null,
    );
    return {
      graph: buildProjectGraph({ ...result, capturedAt: new Date().toISOString() }),
    };
  }

  /** Lean widgets at a position, reduced to content that needs no JavaScript. */
  public async getLeanWidgets(
    sessionId: string,
    relativePath: string,
    version: number,
    position: DocumentPosition,
    signal?: AbortSignal,
  ): Promise<LeanWidgetsResponse> {
    const { rec, doc } = this.requireCurrentDocument(sessionId, relativePath, version);
    // Widgets belong to a line, but at its very start Lean still answers for the
    // command before it: ask from inside the first word.
    const text = doc.content.split(/\r?\n/)[position.line] ?? '';
    const inside = Math.min(text.length, text.length - text.trimStart().length + 1);
    const asked = { line: position.line, character: Math.max(position.character, inside) };
    const widgets = await this.withClosedFileRecovery(rec, relativePath, doc, async () => {
      // Messages are given as they come: an early answer would miss some in silence.
      const elaboration = await rec.client.waitForElaboration(doc.uri, doc.version, 1500, signal);
      if (elaboration === 'in-progress') {
        throw new BridgeSecurityError(
          'Lean has not finished this document version.',
          'ELABORATION_PENDING',
          409,
        );
      }
      return rec.client.getWidgets(doc.uri, asked, signal);
    });
    LocalLeanBridgeService.assertCurrentDocument(rec, relativePath, doc);
    return { documentVersion: doc.version, widgets };
  }

  /** Map of the declarations of one open file, for exactly `version`. */
  public async getFileGraph(
    sessionId: string,
    relativePath: string,
    version: number,
    signal?: AbortSignal,
  ): Promise<ProjectGraphResponse> {
    const { rec, doc } = this.requireCurrentDocument(sessionId, relativePath, version);
    const declarations = await this.withClosedFileRecovery(rec, relativePath, doc, async () => {
      const elaboration = await rec.client.waitForElaboration(doc.uri, doc.version, 1500, signal);
      if (elaboration === 'in-progress') {
        throw new BridgeSecurityError(
          'Lean has not finished this document version.',
          'ELABORATION_PENDING',
          409,
        );
      }
      LocalLeanBridgeService.assertHeaderRead(rec, doc);
      return rec.client.getDocumentSymbols(doc.uri, doc.content);
    });
    const files = listLeanSources(rec.project.rootPath).map((file) => ({
      relativePath: file,
      text: null,
    }));
    const { value: result, lakeOptions } = await this.runAnalysis(
      sessionId,
      relativePath,
      signal,
      (params) => analyseFile({ ...params, content: doc.content, files }),
      relativePath,
    );
    LocalLeanBridgeService.assertCurrentDocument(rec, relativePath, doc);
    LocalLeanBridgeService.assertSameErrors(rec, doc, result.errorLines);
    const environment = LocalLeanBridgeService.environmentOf(
      rec,
      result.run,
      lakeOptions,
      relativePath,
    );
    for (const refusal of result.observation.hiddenRefusals ?? []) {
      this.appendLog(
        'warn',
        'process',
        `The kernel refuses '${refusal.constant}', which has no place in ${relativePath}.`,
      );
    }
    return {
      graph: buildFileGraph({
        relativePath,
        documentVersion: doc.version,
        documentText: doc.content,
        declarations,
        diagnostics: rec.client.getDiagnostics(doc.uri),
        observation: { ...result.observation, environment },
      }),
    };
  }

  /** Lean reads a document's imports when it opens it: what the project was then. */
  private static stampImports(rec: ActiveSessionRecord, relativePath: string): void {
    rec.importStamps ??= new Map();
    rec.importStamps.set(relativePath, stampProject(rec.project.rootPath));
  }

  /** What the second run shared with the session: same Lean, options and files? */
  private static environmentOf(
    rec: ActiveSessionRecord,
    run: ProbeRun,
    lakeOptions: LakeOption[] | null,
    relativePath: string,
  ): AnalysisEnvironment {
    const opened = rec.importStamps?.get(relativePath);
    return describeEnvironment({
      sessionLeanVersion: rec.session.leanVersion ?? null,
      probeLeanVersion: run.leanVersion,
      lakeOptions,
      appliedOptions: run.appliedOptions,
      changedSinceOpen: opened
        ? changedFiles(opened, stampProject(rec.project.rootPath), relativePath)
        : [],
    });
  }

  /** Options Lake gives a file of the session's project; none without Lake. */
  private lakeOptionsFor(
    rec: ActiveSessionRecord,
    relativePath: string,
    signal: AbortSignal,
  ): Promise<LakeOption[] | null> {
    if (rec.leanArgs[0] !== 'env' || rec.project.lakefileKind === 'none') {
      return Promise.resolve([]);
    }
    return readLakeOptions({
      projectRoot: rec.project.rootPath,
      lakeExecutable: rec.executable,
      file: path.join(rec.project.rootPath, relativePath),
      timeoutMs: this.config.dependencyTimeoutMs ?? DEPENDENCY_TIMEOUT_MS,
      signal,
    });
  }

  /**
   * The second run applies the options Lake gives the file, as the server does;
   * the same errors, at the same places, are still required before its answer is
   * attached to this document.
   */
  private static assertSameErrors(
    rec: ActiveSessionRecord,
    doc: Document,
    errorLines: number[],
  ): void {
    const serverErrors = rec.client
      .getDiagnostics(doc.uri)
      .filter((diagnostic) => diagnostic.severity === 'error')
      .map((diagnostic) => diagnostic.range.start.line);
    const key = (lines: number[]) =>
      Array.from(new Set(lines))
        .sort((a, b) => a - b)
        .join();
    if (key(serverErrors) !== key(errorLines)) {
      throw new BridgeSecurityError(
        'A second elaboration of the file did not give the same errors as the Lean server.',
        'DEPENDENCIES_MISMATCH',
        422,
      );
    }
  }

  /** Runs the Lean probe for a session: trusted project only, one run at a time. */
  private async runAnalysis<T>(
    sessionId: string,
    subject: string,
    signal: AbortSignal | undefined,
    start: (params: ProbeParams) => Promise<ProbeOutcome<T>>,
    /** File whose Lake options the run applies; null for a run that elaborates nothing. */
    optionsOf: string | null,
  ): Promise<{ value: T; lakeOptions: LakeOption[] | null }> {
    const rec = this.requireSession(sessionId);
    // Trust may have been revoked while the session was running.
    if (!this.trustRegistry.isTrusted(rec.project.rootPath)) {
      throw new BridgeSecurityError(
        'Workspace trust approval is required before running Lean on this project.',
        'PROJECT_NOT_TRUSTED',
        403,
      );
    }
    while (this.analysis?.controller.signal.aborted) {
      await this.analysis.done; // A cancelled run is about to release its memory.
    }
    if (this.analysis) {
      throw new BridgeSecurityError('Another analysis is running.', 'ANALYSIS_BUSY', 409);
    }
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) {
      abort();
    }
    signal?.addEventListener('abort', abort, { once: true });

    let lakeOptions: LakeOption[] | null = [];
    const run = (async () => {
      if (optionsOf !== null) {
        lakeOptions = await this.lakeOptionsFor(rec, optionsOf, controller.signal);
      }
      return start({
        projectRoot: rec.project.rootPath,
        executable: rec.executable,
        leanArgs: rec.leanArgs,
        timeoutMs: this.config.dependencyTimeoutMs ?? DEPENDENCY_TIMEOUT_MS,
        signal: controller.signal,
        lakeOptions,
      });
    })();
    const analysis: RunningAnalysis = {
      sessionId,
      controller,
      done: run
        .catch(() => undefined)
        .then(() => {
          if (this.analysis === analysis) {
            this.analysis = null;
          }
        }),
    };
    this.analysis = analysis;
    this.appendLog('info', 'process', `Analysis started for '${subject}'.`);

    let outcome: ProbeOutcome<T>;
    try {
      outcome = await run;
    } finally {
      signal?.removeEventListener('abort', abort);
    }
    if (outcome.failure !== null) {
      this.appendLog('warn', 'process', `Analysis failed: ${outcome.failure}`);
      throw new BridgeSecurityError(
        'This Lean version or project does not support the analysis (see the log).',
        'DEPENDENCIES_UNSUPPORTED',
        422,
      );
    }
    return { value: outcome.result, lakeOptions };
  }

  /**
   * Mathlib `#find` run by the session's Lean, in a hidden document that is never
   * written to disk. The first search makes Lean index every declaration, which
   * takes minutes: the call returns at once with `running`, and the caller calls
   * again with the same pattern to read the outcome. A new pattern replaces the
   * running one; the index stays in the document's worker.
   */
  public async findMathlibPattern(
    sessionId: string,
    pattern: string,
  ): Promise<MathlibPatternResponse> {
    const rec = this.requireSession(sessionId);
    const root = rec.project.rootPath;
    if (!this.trustRegistry.isTrusted(root)) {
      throw new BridgeSecurityError(
        'Workspace trust approval is required before running Lean on this project.',
        'PROJECT_NOT_TRUSTED',
        403,
      );
    }
    if (!fs.existsSync(path.join(root, '.lake', 'packages', 'mathlib', 'Mathlib.lean'))) {
      throw new BridgeSecurityError(
        'This project does not depend on Mathlib: open mathlib-demo first.',
        'MATHLIB_MISSING',
        422,
      );
    }
    const trimmed = pattern.trim();
    let job = rec.patternSearch;
    if (!job || job.pattern !== trimmed) {
      const uri = pathToFileURL(path.join(root, PATTERN_SEARCH_FILE)).toString();
      const version = (job?.version ?? 0) + 1;
      const text = patternSearchText(trimmed);
      if (job) {
        rec.client.updateDocument(uri, text, version);
      } else {
        rec.client.openDocument(uri, text, version);
      }
      job = { uri, version, pattern: trimmed, startedAt: Date.now() };
      rec.patternSearch = job;
      this.appendLog('info', 'lsp', 'Mathlib pattern search sent to Lean (#find).');
    }
    const base = { pattern: trimmed, elapsedMs: Date.now() - job.startedAt };
    const state = rec.client.getElaborationState(job.uri, job.version);
    if (state === 'in-progress') {
      return { ...base, state: 'running', results: [], truncated: false, errors: [] };
    }
    const parsed = parsePatternDiagnostics(rec.client.getDiagnostics(job.uri));
    if (state === 'failed') {
      return {
        ...base,
        ...parsed,
        state: 'error',
        errors: parsed.errors.length > 0 ? parsed.errors : ['Lean stopped processing the search.'],
      };
    }
    return { ...base, ...parsed, state: parsed.errors.length > 0 ? 'error' : 'done' };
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
