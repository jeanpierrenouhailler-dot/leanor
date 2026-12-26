import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  attachLeanBridgeWebSocket,
  createLeanBridgeRouter,
  LocalLeanBridgeService,
  SessionTokenManager,
  type BridgeConfig,
} from './services/lean-bridge/src/index';

async function startServer() {
  const port = 3000;
  const host = '0.0.0.0';

  const demoRoot = path.resolve(process.cwd(), 'lean/examples');
  const demoProjectPath = path.resolve(demoRoot, 'phase0-demo');
  const customWorkspace = process.env.LEAN_WORKSPACE_ROOT?.trim();
  const allowedRoots = customWorkspace ? [demoRoot, path.resolve(customWorkspace)] : [demoRoot];

  const allowedOrigins: string[] = [];
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    try {
      allowedOrigins.push(new URL(appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const extraOrigins = (process.env.LEAN_BRIDGE_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  allowedOrigins.push(...extraOrigins);

  const config: BridgeConfig = {
    host: '127.0.0.1',
    port,
    allowedRoots,
    allowedOrigins,
    maxConcurrentSessions: 2,
    commandTimeoutMs: 5000,
    lspRequestTimeoutMs: 12000,
    tokenTtlMs: 30 * 60 * 1000,
    openRouterApiKey: process.env.OPENROUTER_API_KEY?.trim() || null,
    openRouterModel: process.env.OPENROUTER_MODEL?.trim() || null,
    mathlibWorkspaceRoot: customWorkspace ? path.resolve(customWorkspace) : null,
    trustProxy: Boolean(appUrl),
  };

  const bridgeService = new LocalLeanBridgeService({
    config,
    demoProjectPath,
  });
  const tokenManager = new SessionTokenManager(config.tokenTtlMs);
  const {
    router: bridgeRouter,
    mathlibManager,
    projectCreator,
  } = createLeanBridgeRouter({
    service: bridgeService,
    config,
    tokenManager,
    mathlibWorkspaceRoot: config.mathlibWorkspaceRoot ?? null,
  });

  const app = express();
  app.set('trust proxy', appUrl ? 1 : false);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'lean-visual-lab', phase: 0 });
  });

  app.use('/api/bridge', bridgeRouter);

  const httpServer = http.createServer(app);
  attachLeanBridgeWebSocket({
    server: httpServer,
    path: '/api/bridge/ws',
    service: bridgeService,
    config,
    tokenManager,
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true' ? { server: httpServer } : false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const cleanup = async () => {
    mathlibManager.stop();
    projectCreator.stop();
    await bridgeService.shutdownAll();
    httpServer.close(() => process.exit(0));
  };

  process.on('SIGINT', () => void cleanup());
  process.on('SIGTERM', () => void cleanup());

  httpServer.listen(port, host, () => {
    console.log(`Lean Visual Lab server listening on http://${host}:${port}`);
  });
}

void startServer();
