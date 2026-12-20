import express from 'express';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import {
  attachLeanBridgeWebSocket,
  createLeanBridgeRouter,
  LocalLeanBridgeService,
  SessionTokenManager,
  type BridgeConfig,
} from '@lvl/lean-bridge';
import { createProtocolTestLspTransport } from '../fixtures/stdioLspFixture';

const DEMO_ROOT = path.resolve(process.cwd(), 'lean/examples');
const DEMO = path.join(DEMO_ROOT, 'phase0-demo');
const PAGE_A = 'page-aaaaaaaa';
const PAGE_B = 'page-bbbbbbbb';

describe('Sessions of a page that was reloaded or closed (protocol fixture)', () => {
  const cleanups: Array<() => Promise<void> | void> = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  async function startBridge(graceMs: number) {
    const config: BridgeConfig = {
      host: '127.0.0.1',
      port: 0,
      allowedRoots: [DEMO_ROOT],
      allowedOrigins: [],
      maxConcurrentSessions: 2,
      commandTimeoutMs: 3000,
      lspRequestTimeoutMs: 3000,
      tokenTtlMs: 60000,
    };
    const service = new LocalLeanBridgeService({
      config,
      demoProjectPath: DEMO,
      customTransportFactory: () => createProtocolTestLspTransport(),
      clientReconnectGraceMs: graceMs,
    });
    const stopped: string[] = [];
    service.on('sessionChanged', (session: { id: string; state: string }) => {
      if (session.state === 'stopped') {
        stopped.push(session.id);
      }
    });
    const tokenManager = new SessionTokenManager();
    const { router } = createLeanBridgeRouter({ service, config, tokenManager });
    const server = http.createServer(express().use('/api/bridge', router));
    attachLeanBridgeWebSocket({ server, service, config, tokenManager });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const { port } = server.address() as AddressInfo;
    const { token } = tokenManager.issueToken();
    cleanups.push(async () => {
      await service.shutdownAll();
      server.closeAllConnections();
      server.close();
    });

    const start = async (clientId?: unknown) => {
      const res = await fetch(`http://127.0.0.1:${port}/api/bridge/sessions/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ projectPath: DEMO, clientId }),
      });
      const body = (await res.json()) as { session?: { id: string }; error?: string };
      return { status: res.status, id: body.session?.id ?? '', error: body.error };
    };
    /** Opens the page's event stream; resolves with the sessions it is told about. */
    const openStream = async (clientId: string) => {
      const socket = new WebSocket(
        `ws://127.0.0.1:${port}/api/bridge/ws?token=${token}&client=${clientId}`,
      );
      cleanups.push(() => socket.terminate());
      const sessionIds = await new Promise<string[]>((resolve, reject) => {
        socket.on('error', reject);
        socket.once('message', (data) => {
          const message = JSON.parse(String(data)) as {
            event: string;
            payload: { sessionIds: string[] };
          };
          expect(message.event).toBe('activeSessions');
          resolve(message.payload.sessionIds);
        });
      });
      const close = async () => {
        socket.close();
        await new Promise((resolve) => socket.once('close', resolve));
        await new Promise((resolve) => setTimeout(resolve, 20));
      };
      return { sessionIds, close };
    };
    return { service, stopped, start, openStream };
  }

  it('lets a page be reloaded again and again without reaching the session limit', async () => {
    const { start, openStream, stopped } = await startBridge(60_000);
    for (let reload = 0; reload < 5; reload += 1) {
      const page = `page-reload-${reload}`;
      const stream = await openStream(page);
      expect((await start(page)).status).toBe(200);
      await stream.close();
    }
    expect(stopped.length).toBeGreaterThanOrEqual(3);
  });

  it('ends the session of a closed page after the delay, and no other', async () => {
    const { start, openStream, stopped } = await startBridge(80);
    const streamA = await openStream(PAGE_A);
    await openStream(PAGE_B);
    const a = await start(PAGE_A);
    await start(PAGE_B);
    await streamA.close();
    await expect.poll(() => stopped).toEqual([a.id]);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(stopped).toEqual([a.id]);
  });

  it('keeps the session of a page whose stream comes back in time', async () => {
    const { start, openStream, stopped } = await startBridge(300);
    const stream = await openStream(PAGE_A);
    const { id } = await start(PAGE_A);
    await stream.close();
    expect((await openStream(PAGE_A)).sessionIds).toEqual([id]);
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(stopped).toEqual([]);
  });

  it('still enforces the limit on open pages and on callers without a page', async () => {
    const { start, openStream, stopped } = await startBridge(0);
    await openStream(PAGE_A);
    expect((await start(PAGE_A)).status).toBe(200);
    expect((await start()).status).toBe(200);
    expect(await start(PAGE_A)).toMatchObject({ status: 429, error: 'SESSION_LIMIT_REACHED' });
    expect(stopped).toEqual([]);
  });

  it('rejects a malformed page id', async () => {
    const { start } = await startBridge(0);
    expect(await start('a b')).toMatchObject({ status: 400, error: 'INVALID_INPUT' });
    expect(await start(42)).toMatchObject({ status: 400, error: 'INVALID_INPUT' });
  });
});
