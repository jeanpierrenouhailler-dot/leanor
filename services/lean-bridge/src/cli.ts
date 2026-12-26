import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { LocalLeanBridgeService } from './bridgeService';
import { attachLeanBridgeWebSocket, createLeanBridgeRouter } from './httpServer';
import { isLoopbackHost, SessionTokenManager } from './security';
import type { BridgeConfig } from './types';

function resolveDemoRoot(): string {
  const override = process.env.LEAN_BRIDGE_DEMO_ROOT?.trim();
  if (override) {
    return path.resolve(override);
  }
  return path.resolve(process.cwd(), 'lean/examples');
}

function loadCliConfig(): BridgeConfig {
  const host = process.env.LEAN_BRIDGE_HOST?.trim() || '127.0.0.1';
  if (!isLoopbackHost(host)) {
    throw new Error(
      `Refusing to bind Lean Bridge to non-loopback host '${host}'. Use 127.0.0.1 or localhost.`,
    );
  }
  const port = Number.parseInt(process.env.LEAN_BRIDGE_PORT ?? '43120', 10);
  const workspaceRoot = process.env.LEAN_WORKSPACE_ROOT?.trim();
  const demoRoot = resolveDemoRoot();
  const allowedRoots = workspaceRoot ? [demoRoot, path.resolve(workspaceRoot)] : [demoRoot];
  const allowedOrigins = (process.env.LEAN_BRIDGE_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    host,
    port,
    allowedRoots,
    allowedOrigins,
    maxConcurrentSessions: 2,
    commandTimeoutMs: 5000,
    lspRequestTimeoutMs: 12000,
    tokenTtlMs: 30 * 60 * 1000,
    openRouterApiKey: process.env.OPENROUTER_API_KEY?.trim() || null,
    openRouterModel: process.env.OPENROUTER_MODEL?.trim() || null,
    mathlibWorkspaceRoot: workspaceRoot ? path.resolve(workspaceRoot) : null,
    trustProxy: false,
  };
}

async function main() {
  const config = loadCliConfig();
  const demoProjectPath = path.resolve(resolveDemoRoot(), 'phase0-demo');
  const service = new LocalLeanBridgeService({ config, demoProjectPath });
  const tokenManager = new SessionTokenManager(config.tokenTtlMs);
  const { router, mathlibManager, projectCreator } = createLeanBridgeRouter({
    service,
    config,
    tokenManager,
    mathlibWorkspaceRoot: config.mathlibWorkspaceRoot ?? null,
  });

  const app = express();
  app.use('/api/bridge', router);

  const server = http.createServer(app);
  attachLeanBridgeWebSocket({ server, service, config, tokenManager });

  let stopping = false;
  const shutdown = async () => {
    if (stopping) {
      return;
    }
    stopping = true;
    server.close(); // No new session while the existing ones end.
    mathlibManager.stop();
    projectCreator.stop();
    await service.shutdownAll();
    // Open event streams would keep the server, hence this process, alive.
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());

  // The desktop shell holds the other end of this pipe. It closes whenever the
  // shell ends, even by a crash, and it works on Windows, which has no SIGTERM.
  if (process.env.LEAN_BRIDGE_EXIT_WITH_STDIN === '1') {
    process.stdin.on('close', () => void shutdown());
    process.stdin.on('error', () => void shutdown());
    process.stdin.resume();
  }

  server.listen(config.port, config.host, () => {
    console.log(`Lean Bridge listening strictly on http://${config.host}:${config.port}`);
  });
}

void main();
