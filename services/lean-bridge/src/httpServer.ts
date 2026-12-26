import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  BridgeSecurityError,
  isAllowedLoopbackRequestHost,
  isLoopbackHost,
  isOriginAllowed,
  SessionTokenManager,
} from './security';
import {
  AI_FOCUS_KINDS,
  isOpenRouterFreeModelId,
  OpenRouterClient,
  OpenRouterError,
  type AiFocusKind,
} from './openRouter';
import { MathlibProjectManager, MathlibSetupError } from './mathlib';
import { ProjectCreationError, ProjectCreator, type MathlibMode } from './projectCreation';
import {
  MATHLIB_ALPHABET_LETTERS,
  MATHLIB_SEARCH_MAX_LIMIT,
  MATHLIB_SEARCH_MAX_QUERY,
  MATHLIB_TOPIC_MAX_LENGTH,
  MathlibSearchIndex,
} from './mathlibSearch';
import { isValidPattern, MATHLIB_PATTERN_MAX_LENGTH } from './mathlibPattern';
import type { LocalLeanBridgeService } from './bridgeService';
import type { BridgeConfig } from './types';

export interface CreateBridgeServerOptions {
  service: LocalLeanBridgeService;
  config: BridgeConfig;
  tokenManager?: SessionTokenManager;
  /** User workspace root for on-demand Mathlib projects (LEAN_WORKSPACE_ROOT). */
  mathlibWorkspaceRoot?: string | null;
}

/** Random id a page generates when loading. It grants nothing: tokens do. */
const CLIENT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

export function createLeanBridgeRouter(options: CreateBridgeServerOptions): {
  router: Router;
  tokenManager: SessionTokenManager;
  mathlibManager: MathlibProjectManager;
  projectCreator: ProjectCreator;
} {
  const { service, config } = options;
  const tokenManager = options.tokenManager ?? new SessionTokenManager(config.tokenTtlMs);
  const router = express.Router();
  const openRouter = new OpenRouterClient({
    apiKey: config.openRouterApiKey ?? null,
    model: config.openRouterModel ?? null,
  });
  const mathlibManager = new MathlibProjectManager(
    options.mathlibWorkspaceRoot ?? null,
    config.allowedRoots,
    (level, message) => service.appendLog(level, 'process', message),
  );

  const projectCreator = new ProjectCreator(
    options.mathlibWorkspaceRoot ?? null,
    config.allowedRoots,
    (level, message) => service.appendLog(level, 'process', message),
    undefined,
    () => mathlibManager.projectPath,
  );
  const mathlibSearch = new MathlibSearchIndex(
    () => mathlibManager.projectPath,
    (level, message) => service.appendLog(level, 'process', message),
  );

  router.use(express.json({ limit: '1mb' }));

  // Origin & Host check (DNS rebinding + strict CORS, no wildcard)
  router.use((req: Request, res: Response, next: NextFunction) => {
    const trustProxy = Boolean(config.trustProxy);
    if (
      !trustProxy &&
      isLoopbackHost(config.host) &&
      !isAllowedLoopbackRequestHost(req.headers.host)
    ) {
      service.appendLog(
        'warn',
        'security',
        `Rejected request with unexpected Host header: ${req.headers.host}`,
      );
      res.status(403).json({
        error: 'HOST_NOT_ALLOWED',
        message: 'Requests with non-loopback Host headers are rejected.',
      });
      return;
    }

    const origin = req.headers.origin;
    const hostHeader = trustProxy
      ? (req.headers['x-forwarded-host']?.toString() ?? req.headers.host)
      : req.headers.host;

    if (!isOriginAllowed(origin, config.allowedOrigins, hostHeader, trustProxy)) {
      service.appendLog('warn', 'security', `Rejected request from unauthorized origin: ${origin}`);
      res.status(403).json({
        error: 'ORIGIN_NOT_ALLOWED',
        message: 'Connections from unauthorized origins are rejected.',
      });
      return;
    }

    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Public health endpoint (no sensitive state)
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'lean-bridge', phase: 3 });
  });

  // Ephemeral session token bootstrap (for same-origin browser/Tauri memory storage only)
  router.get('/bootstrap', (req: Request, res: Response) => {
    const secFetchSite = req.headers['sec-fetch-site']?.toString();
    // The Tauri desktop webview origin (tauri.localhost) always differs from the
    // loopback bridge origin, so its fetches are inherently cross-site: allow
    // bootstrap only for verified Tauri webview origins, keep denying the rest.
    const origin = req.headers.origin?.toString() ?? '';
    const tauriWebviewOrigins = [
      'http://tauri.localhost',
      'https://tauri.localhost',
      'tauri://localhost',
    ];
    if (secFetchSite === 'cross-site' && !tauriWebviewOrigins.includes(origin)) {
      res.status(403).json({
        error: 'CROSS_SITE_BOOTSTRAP_DENIED',
        message: 'Cross-site token bootstrap is prohibited.',
      });
      return;
    }
    const trustProxy = Boolean(config.trustProxy);
    const hostHeader = trustProxy
      ? (req.headers['x-forwarded-host']?.toString() ?? req.headers.host)
      : req.headers.host;
    if (
      origin &&
      !tauriWebviewOrigins.includes(origin) &&
      !isOriginAllowed(origin, config.allowedOrigins, hostHeader, trustProxy)
    ) {
      res.status(403).json({
        error: 'ORIGIN_NOT_ALLOWED',
        message: 'Token bootstrap origin is not allowed.',
      });
      return;
    }
    const issued = tokenManager.issueToken();
    res.json({
      token: issued.token,
      expiresAt: issued.expiresAt,
      tokenType: 'Bearer',
    });
  });

  // All operational endpoints below require a valid Bearer token
  router.use((req: Request, res: Response, next: NextFunction) => {
    if (!tokenManager.verifyBearerHeader(req.headers.authorization)) {
      service.appendLog(
        'warn',
        'security',
        `Rejected unauthenticated bridge request to ${req.path}`,
      );
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Valid Bearer session token is required.',
      });
      return;
    }
    next();
  });

  router.get('/environment', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const env = await service.detectLeanInstallation(true);
      res.json(env);
    } catch (err) {
      next(err);
    }
  });

  router.get('/projects', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const projects = await service.listAvailableProjects();
      res.json({ projects });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/inspect', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectPath = req.body?.projectPath;
      if (typeof projectPath !== 'string' || !projectPath.trim()) {
        throw new BridgeSecurityError('projectPath string is required.', 'INVALID_INPUT', 400);
      }
      const project = await service.inspectProject(projectPath);
      res.json({ project });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/rename', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { projectPath, newName } = req.body ?? {};
      if (typeof projectPath !== 'string' || typeof newName !== 'string') {
        throw new BridgeSecurityError(
          'projectPath and newName strings are required.',
          'INVALID_INPUT',
          400,
        );
      }
      const project = await service.renameProject(projectPath, newName);
      res.json({ project });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/delete', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectPath = req.body?.projectPath;
      if (typeof projectPath !== 'string' || !projectPath.trim()) {
        throw new BridgeSecurityError('projectPath string is required.', 'INVALID_INPUT', 400);
      }
      const result = await service.deleteProject(projectPath);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/save-file', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { projectPath, relativePath, content } = req.body ?? {};
      if (
        typeof projectPath !== 'string' ||
        typeof relativePath !== 'string' ||
        typeof content !== 'string'
      ) {
        throw new BridgeSecurityError(
          'projectPath, relativePath and content strings are required.',
          'INVALID_INPUT',
          400,
        );
      }
      const document = await service.saveProjectFile(projectPath, relativePath, content);
      res.json({ document });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/create-file', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { projectPath, relativePath } = req.body ?? {};
      if (typeof projectPath !== 'string' || typeof relativePath !== 'string') {
        throw new BridgeSecurityError(
          'projectPath and relativePath strings are required.',
          'INVALID_INPUT',
          400,
        );
      }
      const document = await service.createProjectFile(projectPath, relativePath);
      res.status(201).json({ document });
    } catch (err) {
      next(err);
    }
  });

  // ── New projects in the user workspace (`lake new`) ─────────────────────
  router.get('/projects/create-status', (_req: Request, res: Response) => {
    res.json(projectCreator.getStatus());
  });

  router.post('/projects/create', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, mathlib } = req.body ?? {};
      if (typeof name !== 'string' || typeof mathlib !== 'string') {
        throw new BridgeSecurityError(
          'name and mathlib (download, share or none) strings are required.',
          'INVALID_INPUT',
          400,
        );
      }
      // The job runs in the background: progress goes to /projects/create-status.
      res.status(202).json(projectCreator.start(name, mathlib as MathlibMode));
    } catch (err) {
      if (err instanceof ProjectCreationError) {
        res.status(err.httpStatus).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  });

  router.post('/projects/create-cancel', (_req: Request, res: Response) => {
    const cancelled = projectCreator.cancel();
    res.json({ cancelled, status: projectCreator.getStatus() });
  });

  router.post('/projects/trust', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { projectPath, confirmed } = req.body ?? {};
      if (typeof projectPath !== 'string' || !projectPath.trim() || confirmed !== true) {
        throw new BridgeSecurityError(
          'Explicit confirmation (confirmed: true) and projectPath are required.',
          'INVALID_INPUT',
          400,
        );
      }
      const project = await service.trustProject(projectPath);
      res.json({ project });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/revoke-trust', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectPath = req.body?.projectPath;
      if (typeof projectPath !== 'string' || !projectPath.trim()) {
        throw new BridgeSecurityError('projectPath string is required.', 'INVALID_INPUT', 400);
      }
      const project = await service.revokeProjectTrust(projectPath);
      res.json({ project });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/file', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { projectPath, relativePath } = req.body ?? {};
      if (typeof projectPath !== 'string' || typeof relativePath !== 'string') {
        throw new BridgeSecurityError(
          'projectPath and relativePath are required.',
          'INVALID_INPUT',
          400,
        );
      }
      const document = await service.readProjectFile(projectPath, relativePath);
      res.json({ document });
    } catch (err) {
      next(err);
    }
  });

  router.post('/sessions/start', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectPath = req.body?.projectPath;
      if (typeof projectPath !== 'string' || !projectPath.trim()) {
        throw new BridgeSecurityError('projectPath is required.', 'INVALID_INPUT', 400);
      }
      const clientId = req.body?.clientId ?? null;
      if (
        clientId !== null &&
        (typeof clientId !== 'string' || !CLIENT_ID_PATTERN.test(clientId))
      ) {
        throw new BridgeSecurityError('clientId is invalid.', 'INVALID_INPUT', 400);
      }
      let abandoned = false;
      res.on('close', () => {
        abandoned = !res.writableFinished;
      });
      const session = await service.startSession(projectPath, clientId);
      if (abandoned) {
        // The page went away while Lean was starting: it will never use it.
        await service.stopSession(session.id);
        return;
      }
      res.json({ session });
    } catch (err) {
      next(err);
    }
  });

  router.post('/sessions/stop', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sessionId = req.body?.sessionId;
      if (typeof sessionId !== 'string' || !sessionId.trim()) {
        throw new BridgeSecurityError('sessionId is required.', 'INVALID_INPUT', 400);
      }
      await service.stopSession(sessionId);
      res.json({ stopped: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/documents/open', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, relativePath, contentOverride } = req.body ?? {};
      if (typeof sessionId !== 'string' || typeof relativePath !== 'string') {
        throw new BridgeSecurityError(
          'sessionId and relativePath are required.',
          'INVALID_INPUT',
          400,
        );
      }
      if (contentOverride !== undefined && typeof contentOverride !== 'string') {
        throw new BridgeSecurityError('contentOverride must be a string.', 'INVALID_INPUT', 400);
      }
      const result = await service.openDocument(sessionId, relativePath, contentOverride);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/documents/update', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, relativePath, content, version } = req.body ?? {};
      if (
        typeof sessionId !== 'string' ||
        typeof relativePath !== 'string' ||
        typeof content !== 'string' ||
        typeof version !== 'number'
      ) {
        throw new BridgeSecurityError(
          'sessionId, relativePath, content, and numeric version are required.',
          'INVALID_INPUT',
          400,
        );
      }
      const result = await service.updateDocument(sessionId, relativePath, content, version);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/documents/close', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, relativePath } = req.body ?? {};
      if (typeof sessionId !== 'string' || typeof relativePath !== 'string') {
        throw new BridgeSecurityError(
          'sessionId and relativePath are required.',
          'INVALID_INPUT',
          400,
        );
      }
      await service.closeDocument(sessionId, relativePath);
      res.json({ closed: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/diagnostics', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, relativePath } = req.body ?? {};
      if (typeof sessionId !== 'string') {
        throw new BridgeSecurityError('sessionId is required.', 'INVALID_INPUT', 400);
      }
      const diagnostics = service.getDiagnostics(
        sessionId,
        typeof relativePath === 'string' ? relativePath : undefined,
      );
      res.json({ diagnostics });
    } catch (err) {
      next(err);
    }
  });

  router.post('/proof-state', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, relativePath, line, character } = req.body ?? {};
      if (
        typeof sessionId !== 'string' ||
        typeof relativePath !== 'string' ||
        typeof line !== 'number' ||
        typeof character !== 'number' ||
        line < 0 ||
        character < 0
      ) {
        throw new BridgeSecurityError(
          'sessionId, relativePath, non-negative line, and character are required.',
          'INVALID_INPUT',
          400,
        );
      }
      const proof = await service.getProofInformation(sessionId, relativePath, line, character);
      res.json(proof);
    } catch (err) {
      next(err);
    }
  });

  router.post('/document-symbols', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, relativePath } = req.body ?? {};
      if (
        typeof sessionId !== 'string' ||
        !sessionId.trim() ||
        typeof relativePath !== 'string' ||
        !relativePath.trim()
      ) {
        throw new BridgeSecurityError(
          'sessionId and relativePath are required.',
          'INVALID_INPUT',
          400,
        );
      }
      const result = await service.getDocumentSymbols(sessionId, relativePath);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/subexpr-info', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, relativePath, line, character, rpcInfo, exprText } = req.body ?? {};
      if (
        typeof sessionId !== 'string' ||
        !sessionId.trim() ||
        typeof relativePath !== 'string' ||
        !relativePath.trim() ||
        typeof line !== 'number' ||
        !Number.isFinite(line) ||
        typeof character !== 'number' ||
        !Number.isFinite(character) ||
        line < 0 ||
        character < 0
      ) {
        throw new BridgeSecurityError(
          'sessionId, relativePath, non-negative line, and character are required.',
          'INVALID_INPUT',
          400,
        );
      }
      if (exprText !== undefined && typeof exprText !== 'string') {
        throw new BridgeSecurityError('exprText must be a string.', 'INVALID_INPUT', 400);
      }
      const result = await service.getSubexprInfo(
        sessionId,
        relativePath,
        line,
        character,
        rpcInfo,
        exprText,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/proof-timeline', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, relativePath, positions, theoremName } = req.body ?? {};
      if (
        typeof sessionId !== 'string' ||
        !sessionId.trim() ||
        typeof relativePath !== 'string' ||
        !relativePath.trim() ||
        !Array.isArray(positions)
      ) {
        throw new BridgeSecurityError(
          'sessionId, relativePath, and positions array are required.',
          'INVALID_INPUT',
          400,
        );
      }
      if (theoremName !== undefined && theoremName !== null && typeof theoremName !== 'string') {
        throw new BridgeSecurityError(
          'theoremName must be a string or null.',
          'INVALID_INPUT',
          400,
        );
      }
      const validPositions = positions.every(
        (p) =>
          p &&
          typeof p === 'object' &&
          typeof (p as { line?: unknown }).line === 'number' &&
          typeof (p as { character?: unknown }).character === 'number' &&
          (p as { line: number }).line >= 0 &&
          (p as { character: number }).character >= 0,
      );
      if (!validPositions) {
        throw new BridgeSecurityError(
          'Each timeline position must include non-negative numeric line and character.',
          'INVALID_INPUT',
          400,
        );
      }
      const result = await service.getProofTimeline(
        sessionId,
        relativePath,
        positions,
        theoremName ?? null,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  const isText = (value: unknown): value is string =>
    typeof value === 'string' && value.trim() !== '';
  const isIntegerFrom = (min: number, value: unknown): value is number =>
    Number.isInteger(value) && (value as number) >= min;
  const invalidInput = (message: string) => new BridgeSecurityError(message, 'INVALID_INPUT', 400);

  /** The client aborts outdated analyses: stop working on them. */
  const cancellable =
    (answer: (body: Record<string, unknown>, signal: AbortSignal) => Promise<unknown>) =>
    async (req: Request, res: Response, next: NextFunction) => {
      const controller = new AbortController();
      res.on('close', () => controller.abort());
      try {
        res.json(await answer(req.body ?? {}, controller.signal));
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        next(err);
      }
    };
  const flowRoute = (answer: LocalLeanBridgeService['getValidationFlow']) =>
    cancellable(async (body, signal) => {
      const { sessionId, relativePath, declarationName, occurrence, version } = body;
      if (
        !isText(sessionId) ||
        !isText(relativePath) ||
        !isText(declarationName) ||
        declarationName.length > 500 ||
        !isIntegerFrom(0, occurrence) ||
        !isIntegerFrom(1, version)
      ) {
        throw invalidInput(
          'sessionId, relativePath, declarationName, occurrence and version are required.',
        );
      }
      return answer(sessionId, relativePath, { declarationName, occurrence, version }, signal);
    });
  router.post(
    '/proof-flow',
    flowRoute((...args) => service.getValidationFlow(...args)),
  );
  router.post(
    '/proof-flow/dependencies',
    flowRoute((...args) => service.getValidationFlowWithDependencies(...args)),
  );
  router.post(
    '/proof-flow/project',
    cancellable(async ({ sessionId }, signal) => {
      if (!isText(sessionId)) {
        throw invalidInput('sessionId is required.');
      }
      return service.getProjectGraph(sessionId, signal);
    }),
  );
  router.post(
    '/proof-flow/file',
    cancellable(async ({ sessionId, relativePath, version }, signal) => {
      if (!isText(sessionId) || !isText(relativePath) || !isIntegerFrom(1, version)) {
        throw invalidInput('sessionId, relativePath and version are required.');
      }
      return service.getFileGraph(sessionId, relativePath, version, signal);
    }),
  );

  router.post(
    '/widgets',
    cancellable(async ({ sessionId, relativePath, version, line, character }, signal) => {
      if (
        !isText(sessionId) ||
        !isText(relativePath) ||
        !isIntegerFrom(1, version) ||
        !isIntegerFrom(0, line) ||
        !isIntegerFrom(0, character)
      ) {
        throw invalidInput('sessionId, relativePath, version, line and character are required.');
      }
      return service.getLeanWidgets(sessionId, relativePath, version, { line, character }, signal);
    }),
  );

  router.post('/mathlib/find', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, pattern } = req.body ?? {};
      if (!isText(sessionId) || !isValidPattern(pattern)) {
        throw invalidInput(
          `sessionId and a one-line pattern of at most ${MATHLIB_PATTERN_MAX_LENGTH} characters are required.`,
        );
      }
      res.json(await service.findMathlibPattern(sessionId, pattern));
    } catch (err) {
      next(err);
    }
  });

  router.get('/logs', (_req: Request, res: Response) => {
    res.json({ logs: service.getLogs(100) });
  });

  // ── Mathlib library (on-demand isolated project in the user workspace) ───
  router.get('/mathlib/status', (_req: Request, res: Response) => {
    res.json(mathlibManager.getStatus());
  });

  router.post('/mathlib/setup', (_req: Request, res: Response, next: NextFunction) => {
    // startSetup validates synchronously-then schedules the background job;
    // rejection must map to an HTTP error, never an unhandled rejection.
    mathlibManager
      .startSetup()
      .then(() => {
        // The job runs in the background: progress goes to /logs and /mathlib/status.
        res.status(202).json({ started: true, status: mathlibManager.getStatus() });
      })
      .catch((err: unknown) => {
        if (err instanceof MathlibSetupError) {
          res.status(err.httpStatus).json({ error: err.code, message: err.message });
          return;
        }
        next(err);
      });
  });

  router.post('/mathlib/cancel', (_req: Request, res: Response) => {
    const cancelled = mathlibManager.cancel();
    res.json({ cancelled, status: mathlibManager.getStatus() });
  });

  // Search in the Mathlib sources of mathlib-demo (read-only, built on demand).
  router.post('/mathlib/search', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { query, limit } = req.body ?? {};
      if (typeof query !== 'string' || query.length > MATHLIB_SEARCH_MAX_QUERY) {
        throw invalidInput(
          `query must be a string of at most ${MATHLIB_SEARCH_MAX_QUERY} characters.`,
        );
      }
      if (
        limit !== undefined &&
        (!Number.isInteger(limit) || limit < 1 || limit > MATHLIB_SEARCH_MAX_LIMIT)
      ) {
        throw invalidInput(`limit must be an integer between 1 and ${MATHLIB_SEARCH_MAX_LIMIT}.`);
      }
      res.json(mathlibSearch.search(query, (limit as number | undefined) ?? 30));
    } catch (err) {
      next(err);
    }
  });

  // Alphabetical index of the theorems of the same sources.
  router.post('/mathlib/alphabet', (_req: Request, res: Response) => {
    res.json(mathlibSearch.alphabet());
  });

  router.post('/mathlib/alphabet/letter', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { letter } = req.body ?? {};
      if (typeof letter !== 'string' || !MATHLIB_ALPHABET_LETTERS.includes(letter)) {
        throw invalidInput('letter must be one of A–Z or #.');
      }
      res.json(mathlibSearch.letter(letter));
    } catch (err) {
      next(err);
    }
  });

  router.post('/mathlib/alphabet/topic', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { letter, topic, offset, limit } = req.body ?? {};
      if (typeof letter !== 'string' || !MATHLIB_ALPHABET_LETTERS.includes(letter)) {
        throw invalidInput('letter must be one of A–Z or #.');
      }
      if (
        topic !== null &&
        (typeof topic !== 'string' || topic === '' || topic.length > MATHLIB_TOPIC_MAX_LENGTH)
      ) {
        throw invalidInput(
          `topic must be null or a string of 1 to ${MATHLIB_TOPIC_MAX_LENGTH} characters.`,
        );
      }
      if (offset !== undefined && (!Number.isInteger(offset) || offset < 0)) {
        throw invalidInput('offset must be a non-negative integer.');
      }
      if (
        limit !== undefined &&
        (!Number.isInteger(limit) || limit < 1 || limit > MATHLIB_SEARCH_MAX_LIMIT)
      ) {
        throw invalidInput(`limit must be an integer between 1 and ${MATHLIB_SEARCH_MAX_LIMIT}.`);
      }
      res.json(
        mathlibSearch.topic(
          letter,
          topic as string | null,
          (offset as number | undefined) ?? 0,
          (limit as number | undefined) ?? 50,
        ),
      );
    } catch (err) {
      next(err);
    }
  });

  router.post('/mathlib/source', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { file, line } = req.body ?? {};
      if (!isText(file) || file.length > 300 || !isIntegerFrom(1, line)) {
        throw invalidInput('file and line are required.');
      }
      const source = await mathlibSearch.source(file, line);
      if (!source) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'No such Mathlib source.' });
        return;
      }
      res.json(source);
    } catch (err) {
      next(err);
    }
  });

  // ── Pedagogical AI assistant (OpenRouter, free models only) ──────────────

  router.get('/ai/status', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const models = await openRouter.listFreeModels();
      res.json({
        configured: openRouter.configured,
        model: openRouter.selectedModel,
        models,
        // Deliberately never exposes the API key.
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/config', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { apiKey, model } = req.body ?? {};
      if (apiKey !== undefined && apiKey !== null && typeof apiKey !== 'string') {
        throw new BridgeSecurityError('apiKey must be a string or null.', 'INVALID_INPUT', 400);
      }
      if (apiKey !== undefined && apiKey !== null && (apiKey.length < 8 || apiKey.length > 300)) {
        throw new BridgeSecurityError(
          'apiKey must be between 8 and 300 characters.',
          'INVALID_INPUT',
          400,
        );
      }
      if (model !== undefined && model !== null) {
        if (typeof model !== 'string' || !isOpenRouterFreeModelId(model)) {
          throw new BridgeSecurityError(
            'model must be an OpenRouter free model id (vendor/name:free).',
            'INVALID_INPUT',
            400,
          );
        }
      }
      openRouter.setConfig({
        apiKey: apiKey === undefined ? undefined : (apiKey ?? null),
        model: model === undefined ? undefined : (model ?? null),
      });
      service.appendLog(
        'info',
        'bridge',
        `OpenRouter assistant configured (model: ${openRouter.selectedModel ?? 'none'}, key: ${openRouter.maskedKey() ?? 'none'}).`,
      );
      res.json({ configured: openRouter.configured, model: openRouter.selectedModel });
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/explain', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const {
        language,
        theoremName,
        tacticSource,
        goalText,
        hypotheses,
        codeSnippet,
        diagnostics,
        verificationStatus,
        question,
        targetId,
        focus,
      } = req.body ?? {};
      if (
        focus !== undefined &&
        focus !== null &&
        !(AI_FOCUS_KINDS as readonly unknown[]).includes(focus)
      ) {
        throw new BridgeSecurityError(
          `focus must be one of ${AI_FOCUS_KINDS.join(', ')}.`,
          'INVALID_INPUT',
          400,
        );
      }
      if (language !== 'fr' && language !== 'en') {
        throw new BridgeSecurityError("language must be 'fr' or 'en'.", 'INVALID_INPUT', 400);
      }
      for (const [field, value, maxLen] of [
        ['theoremName', theoremName, 200],
        ['tacticSource', tacticSource, 300],
        ['goalText', goalText, 2000],
        ['codeSnippet', codeSnippet, 2500],
        ['verificationStatus', verificationStatus, 100],
        ['question', question, 1000],
        ['targetId', targetId, 300],
      ] as const) {
        if (value !== undefined && value !== null && typeof value !== 'string') {
          throw new BridgeSecurityError(`${field} must be a string or null.`, 'INVALID_INPUT', 400);
        }
        if (typeof value === 'string' && value.length > maxLen) {
          throw new BridgeSecurityError(
            `${field} must be at most ${maxLen} characters.`,
            'INVALID_INPUT',
            400,
          );
        }
      }
      if (
        hypotheses !== undefined &&
        (!Array.isArray(hypotheses) ||
          hypotheses.length > 20 ||
          hypotheses.some((h) => typeof h !== 'string' || h.length > 300))
      ) {
        throw new BridgeSecurityError(
          'hypotheses must be an array of at most 20 strings of 300 characters.',
          'INVALID_INPUT',
          400,
        );
      }
      if (
        diagnostics !== undefined &&
        (!Array.isArray(diagnostics) ||
          diagnostics.length > 10 ||
          diagnostics.some((d) => typeof d !== 'string' || d.length > 400))
      ) {
        throw new BridgeSecurityError(
          'diagnostics must be an array of at most 10 strings of 400 characters.',
          'INVALID_INPUT',
          400,
        );
      }
      const explanation = await openRouter.explain({
        request: {
          language,
          theoremName: theoremName ?? null,
          tacticSource: tacticSource ?? null,
          goalText: goalText ?? null,
          hypotheses: Array.isArray(hypotheses) ? (hypotheses as string[]) : [],
          codeSnippet: codeSnippet ?? null,
          diagnostics: Array.isArray(diagnostics) ? (diagnostics as string[]) : [],
          verificationStatus: verificationStatus ?? null,
          question: question ?? null,
          focus: (focus as AiFocusKind | undefined) ?? null,
        },
        targetId: typeof targetId === 'string' && targetId ? targetId : 'ai-explain',
        explanationId: `ai-explanation-${Date.now()}`,
      });
      service.appendLog(
        'info',
        'bridge',
        `AI explanation generated (model: ${openRouter.selectedModel ?? 'unknown'}).`,
      );
      res.json({ explanation });
    } catch (err) {
      if (err instanceof OpenRouterError) {
        service.appendLog('warn', 'bridge', `AI request failed: ${err.code}`);
        res.status(err.statusCode).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  });

  // Error handling middleware without leaking stack traces
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof BridgeSecurityError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : 'Internal bridge error';
    service.appendLog('error', 'bridge', message);
    res.status(500).json({ error: 'BRIDGE_ERROR', message });
  });

  return { router, tokenManager, mathlibManager, projectCreator };
}

export function attachLeanBridgeWebSocket(params: {
  server: HttpServer;
  path?: string;
  service: LocalLeanBridgeService;
  config: BridgeConfig;
  tokenManager: SessionTokenManager;
}): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
  });

  const wsPath = params.path ?? '/api/bridge/ws';

  params.server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url ?? '/', 'http://127.0.0.1');
    if (reqUrl.pathname !== wsPath) {
      return;
    }

    const trustProxy = Boolean(params.config.trustProxy);
    if (
      !trustProxy &&
      isLoopbackHost(params.config.host) &&
      !isAllowedLoopbackRequestHost(request.headers.host)
    ) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    const origin = request.headers.origin;
    const hostHeader = trustProxy
      ? (request.headers['x-forwarded-host']?.toString() ?? request.headers.host)
      : request.headers.host;
    if (!isOriginAllowed(origin, params.config.allowedOrigins, hostHeader, trustProxy)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    const token = reqUrl.searchParams.get('token') ?? '';
    if (!params.tokenManager.verifyRawToken(token)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const clientId = reqUrl.searchParams.get('client') ?? '';
    wss.handleUpgrade(request, socket, head, (ws: WebSocket) => {
      if (CLIENT_ID_PATTERN.test(clientId)) {
        params.service.clientConnected(clientId);
        ws.on('close', () => params.service.clientDisconnected(clientId));
        // Lets a page that comes back learn that its session ended meanwhile.
        ws.send(
          JSON.stringify({
            event: 'activeSessions',
            payload: { sessionIds: params.service.sessionIdsOf(clientId) },
          }),
        );
      }
      wss.emit('connection', ws, request);
    });
  });

  const broadcast = (event: string, payload: unknown) => {
    const encoded = JSON.stringify({ event, payload });
    for (const client of wss.clients) {
      if (client.readyState === client.OPEN) {
        client.send(encoded);
      }
    }
  };

  params.service.on('diagnostics', (data) => broadcast('diagnostics', data));
  params.service.on('verification', (data) => broadcast('verification', data));
  params.service.on('fileProgress', (data) => broadcast('fileProgress', data));
  params.service.on('sessionChanged', (data) => broadcast('sessionChanged', data));
  params.service.on('log', (data) => broadcast('log', data));

  return wss;
}
