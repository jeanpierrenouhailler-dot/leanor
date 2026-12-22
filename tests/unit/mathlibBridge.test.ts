import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createLeanBridgeRouter,
  LocalLeanBridgeService,
  MathlibProjectManager,
  SessionTokenManager,
  type BridgeConfig,
} from '@lvl/lean-bridge';
import { MATHLIB_CATALOG_FILE, buildMathlibCatalogFile, mathlibCatalog } from '@lvl/proof-model';

/**
 * Mathlib library endpoints: status reporting and the on-demand setup job
 * launcher, both behind the bridge Bearer-token authentication.
 */
describe('Mathlib library bridge endpoints', () => {
  let tmpDir: string;
  let workspaceRoot: string;
  let server: http.Server;
  let baseUrl: string;
  let token: string;
  let service: LocalLeanBridgeService;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mathlib-'));
    workspaceRoot = path.join(tmpDir, 'workspace');
    const demoDir = path.join(tmpDir, 'demo');
    fs.mkdirSync(demoDir, { recursive: true });

    const config: BridgeConfig = {
      host: '127.0.0.1',
      port: 0,
      allowedRoots: [workspaceRoot],
      allowedOrigins: ['http://localhost:3000'],
      maxConcurrentSessions: 1,
      commandTimeoutMs: 2000,
      lspRequestTimeoutMs: 400,
      tokenTtlMs: 60000,
    };
    service = new LocalLeanBridgeService({ config, demoProjectPath: demoDir });
    const tokenManager = new SessionTokenManager(config.tokenTtlMs);
    token = tokenManager.issueToken().token;
    const { router } = createLeanBridgeRouter({
      service,
      config,
      tokenManager,
      mathlibWorkspaceRoot: workspaceRoot,
    });
    const app = express();
    app.use('/api/bridge', router);
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Unexpected address type');
    }
    baseUrl = `http://127.0.0.1:${addr.port}/api/bridge`;
  });

  afterAll(async () => {
    await service.shutdownAll();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('rejects /mathlib/status without a Bearer token', async () => {
    const res = await fetch(`${baseUrl}/mathlib/status`, {
      headers: { Origin: 'http://localhost:3000' },
    });
    expect(res.status).toBe(401);
  });

  it('reports a not_created status inside the user workspace when Mathlib is absent', async () => {
    const res = await fetch(`${baseUrl}/mathlib/status`, {
      headers: { Origin: 'http://localhost:3000', Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const status = (await res.json()) as {
      workspaceRoot: string | null;
      projectPath: string | null;
      exists: boolean;
      hasMathlibDep: boolean;
      state: string;
      busy: boolean;
    };
    expect(status.workspaceRoot).toBe(workspaceRoot);
    expect(status.projectPath).toBe(path.join(workspaceRoot, 'mathlib-demo'));
    expect(status.exists).toBe(false);
    expect(status.hasMathlibDep).toBe(false);
    expect(status.state).toBe('not_created');
    expect(status.busy).toBe(false);
  });

  it('reports a ready status for an existing mathlib-demo project', async () => {
    const projectPath = path.join(workspaceRoot, 'mathlib-demo');
    fs.mkdirSync(projectPath, { recursive: true });
    fs.writeFileSync(path.join(projectPath, 'lean-toolchain'), 'leanprover/lean4:v4.37.0-rc2\n');
    fs.writeFileSync(
      path.join(projectPath, 'lakefile.toml'),
      'name = "mathlib-demo"\n\n[[require]]\nname = "mathlib"\ngit = "https://github.com/leanprover-community/mathlib4"\nrev = "master"\n',
    );
    fs.writeFileSync(path.join(projectPath, 'lake-manifest.json'), '{}');

    const res = await fetch(`${baseUrl}/mathlib/status`, {
      headers: { Origin: 'http://localhost:3000', Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const status = (await res.json()) as {
      state: string;
      hasMathlibDep: boolean;
      toolchain: string | null;
    };
    expect(status.state).toBe('ready');
    expect(status.hasMathlibDep).toBe(true);
    expect(status.toolchain).toBe('leanprover/lean4:v4.37.0-rc2');
  });

  it('rejects setup when the workspace root is outside the allowed roots with 403', async () => {
    const outsideRoot = path.join(tmpDir, 'outside');
    fs.mkdirSync(outsideRoot, { recursive: true });
    // Rebuild a router whose mathlib workspace root escapes the allowed roots.
    const config: BridgeConfig = {
      host: '127.0.0.1',
      port: 0,
      allowedRoots: [workspaceRoot],
      allowedOrigins: ['http://localhost:3000'],
      maxConcurrentSessions: 1,
      commandTimeoutMs: 2000,
      lspRequestTimeoutMs: 400,
      tokenTtlMs: 60000,
    };
    const tokenManager = new SessionTokenManager(config.tokenTtlMs);
    const escapedToken = tokenManager.issueToken().token;
    const { router } = createLeanBridgeRouter({
      service,
      config,
      tokenManager,
      mathlibWorkspaceRoot: outsideRoot,
    });
    const app = express();
    app.use('/restricted', router);
    const escapedServer = http.createServer(app);
    await new Promise<void>((resolve) => {
      escapedServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = escapedServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Unexpected address type');
    }
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/restricted/mathlib/setup`, {
        method: 'POST',
        headers: { Origin: 'http://localhost:3000', Authorization: `Bearer ${escapedToken}` },
      });
      expect(res.status).toBe(403);
      const body = (await res.json()) as { error: string };
      expect(body.error).toBe('MATHLIB_ROOT_NOT_ALLOWED');
    } finally {
      await new Promise<void>((resolve) => escapedServer.close(() => resolve()));
    }
  });

  it('rejects setup without a configured workspace root with 400 (no side effect)', async () => {
    // No LEAN_WORKSPACE_ROOT: startSetup must fail fast before touching disk
    // or spawning any lake process.
    const config: BridgeConfig = {
      host: '127.0.0.1',
      port: 0,
      allowedRoots: [workspaceRoot],
      allowedOrigins: ['http://localhost:3000'],
      maxConcurrentSessions: 1,
      commandTimeoutMs: 2000,
      lspRequestTimeoutMs: 400,
      tokenTtlMs: 60000,
    };
    const tokenManager = new SessionTokenManager(config.tokenTtlMs);
    const noRootToken = tokenManager.issueToken().token;
    const { router } = createLeanBridgeRouter({
      service,
      config,
      tokenManager,
      mathlibWorkspaceRoot: null,
    });
    const app = express();
    app.use('/no-root', router);
    const noRootServer = http.createServer(app);
    await new Promise<void>((resolve) => {
      noRootServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = noRootServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Unexpected address type');
    }
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/no-root/mathlib/setup`, {
        method: 'POST',
        headers: { Origin: 'http://localhost:3000', Authorization: `Bearer ${noRootToken}` },
      });
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error: string };
      expect(body.error).toBe('MATHLIB_NO_WORKSPACE_ROOT');
    } finally {
      await new Promise<void>((resolve) => noRootServer.close(() => resolve()));
    }
  });

  it('detects incompatible_toolchain only when elan is absent and host Lean mismatches Mathlib toolchain', () => {
    const tcWorkspace = path.join(tmpDir, 'tc-workspace');
    const mathlibDemo = path.join(tcWorkspace, 'mathlib-demo');
    fs.mkdirSync(mathlibDemo, { recursive: true });
    fs.writeFileSync(path.join(mathlibDemo, 'lean-toolchain'), 'leanprover/lean4:v4.37.0-rc2\n');
    fs.writeFileSync(
      path.join(mathlibDemo, 'lakefile.toml'),
      'name = "mathlib-demo"\n\n[[require]]\nname = "mathlib"\n',
    );
    fs.writeFileSync(path.join(mathlibDemo, 'lake-manifest.json'), '{}');

    const mismatchedManager = new MathlibProjectManager(
      tcWorkspace,
      [tcWorkspace],
      () => undefined,
      {
        hostLeanVersion: 'Lean (version 4.14.0, commit abc)',
        elanInstalled: false,
        skipHostProbe: true,
      },
    );
    expect(mismatchedManager.getStatus().state).toBe('incompatible_toolchain');

    // When elan is present, elan switches toolchains automatically so state remains ready.
    const elanManager = new MathlibProjectManager(tcWorkspace, [tcWorkspace], () => undefined, {
      hostLeanVersion: 'Lean (version 4.14.0, commit abc)',
      elanInstalled: true,
      skipHostProbe: true,
    });
    expect(elanManager.getStatus().state).toBe('ready');

    // cancel() returns false when idle and cleanly resets state when active.
    expect(elanManager.cancel()).toBe(false);
    (elanManager as unknown as { busy: boolean }).busy = true;
    expect(elanManager.cancel()).toBe(true);
    expect(elanManager.getStatus().busy).toBe(false);
    expect(elanManager.getStatus().lastError).toContain('cancelled');
  });

  it('writes the ready-to-use catalog file once in a ready project and never overwrites it', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mathlib-catalog-'));
    try {
      const projectPath = path.join(root, 'mathlib-demo');
      const options = { hostLeanVersion: null, elanInstalled: true, skipHostProbe: true };
      const manager = new MathlibProjectManager(root, [root], () => undefined, options);

      // Not created yet: nothing is written.
      expect(manager.getStatus().catalogFile).toBeNull();
      expect(fs.existsSync(path.join(projectPath, MATHLIB_CATALOG_FILE))).toBe(false);

      fs.mkdirSync(projectPath, { recursive: true });
      fs.writeFileSync(path.join(projectPath, 'lean-toolchain'), 'leanprover/lean4:v4.37.0-rc2\n');
      fs.writeFileSync(
        path.join(projectPath, 'lakefile.toml'),
        'name = "mathlib-demo"\n\n[[require]]\nname = "mathlib"\n',
      );
      fs.writeFileSync(path.join(projectPath, 'lake-manifest.json'), '{}');

      const status = manager.getStatus();
      expect(status.state).toBe('ready');
      expect(status.catalogFile).toBe(MATHLIB_CATALOG_FILE);
      const target = path.join(projectPath, MATHLIB_CATALOG_FILE);
      expect(fs.readFileSync(target, 'utf8')).toBe(buildMathlibCatalogFile());

      // The file belongs to the user: their edits survive later status reads.
      fs.writeFileSync(target, '-- my own notes\n');
      expect(manager.getStatus().catalogFile).toBe(MATHLIB_CATALOG_FILE);
      expect(fs.readFileSync(target, 'utf8')).toBe('-- my own notes\n');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('builds a catalog file with every catalog theorem as a named Lean theorem', () => {
    const content = buildMathlibCatalogFile();
    const entries = mathlibCatalog.flatMap((domain) => domain.entries);
    expect(content.startsWith('import Mathlib\n')).toBe(true);
    expect(content).toContain('namespace MathlibDemo.Catalogue');
    expect(content.trimEnd().endsWith('end MathlibDemo.Catalogue')).toBe(true);
    expect(content).not.toMatch(/^example\b/m);
    const names = [...content.matchAll(/^theorem (\S+)/gm)].map((m) => m[1]);
    expect(names).toHaveLength(entries.length);
    expect(new Set(names).size).toBe(entries.length);
    for (const entry of entries) {
      expect(content).toContain(`#check @${entry.id}\n`);
      expect(content).toContain(entry.description.fr);
    }
  });
});
