import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Diagnostic } from '@lvl/proof-model';
import {
  encodeLspMessage,
  isJsonRpcNotification,
  isJsonRpcRequest,
  LspMessageParser,
} from '@lvl/lean-protocol';
import {
  createLeanBridgeRouter,
  isValidPattern,
  LocalLeanBridgeService,
  parsePatternDiagnostics,
  PATTERN_SEARCH_FILE,
  PATTERN_SEARCH_LINE,
  patternSearchText,
  SessionTokenManager,
  type LspTransport,
  type MathlibPatternResponse,
} from '@lvl/lean-bridge';

const diag = (
  message: string,
  severity: Diagnostic['severity'] = 'information',
  line = PATTERN_SEARCH_LINE,
): Diagnostic => ({
  id: message,
  documentUri: 'file:///p/x.lean',
  documentVersion: 1,
  range: { start: { line, character: 0 }, end: { line, character: 5 } },
  severity,
  message,
  code: null,
  source: 'Lean 4',
  origin: 'lean-lsp',
  receivedAt: '2026-12-24T00:00:00.000Z',
});

describe('Mathlib pattern search: input and output', () => {
  it('accepts one line of at most 300 characters only', () => {
    expect(isValidPattern('_ + _ = _ + _')).toBe(true);
    expect(isValidPattern('Nat.Prime _ → 2 ≤ _')).toBe(true);
    for (const bad of ['', '   ', 'a\n#eval 1', 'a\r', 'a\u0000', 'x'.repeat(301), 3, null]) {
      expect(isValidPattern(bad), JSON.stringify(bad)).toBe(false);
    }
  });

  it('puts the #find command on its fixed line, after an unchanging header', () => {
    const text = patternSearchText('  _ + _ = _ + _ ');
    expect(text.split('\n')[0]).toBe('import Mathlib');
    expect(text.split('\n')[PATTERN_SEARCH_LINE]).toBe('#find _ + _ = _ + _');
  });

  it('reads one result per information message, the limit and the errors', () => {
    const parsed = parsePatternDiagnostics([
      diag('Nat.add_comm: ∀ (n m : ℕ), n + m = m + n'),
      diag('add_comm: ∀ {G : Type u_1} [inst : AddCommMagma G] (a b : G),\n  a + b = b + a'),
      diag('maximum number of search results reached'),
      diag('some other note', 'information', 0),
      diag('not a result'),
      diag('unknown identifier Foo', 'error'),
    ]);
    expect(parsed.results).toEqual([
      { name: 'Nat.add_comm', type: '∀ (n m : ℕ), n + m = m + n' },
      {
        name: 'add_comm',
        type: '∀ {G : Type u_1} [inst : AddCommMagma G] (a b : G),\n  a + b = b + a',
      },
    ]);
    expect(parsed.truncated).toBe(true);
    expect(parsed.errors).toEqual(['unknown identifier Foo']);
  });
});

/** A language server that answers `#find` in the hidden document after a delay. */
function fakeFindServer(opened: string[]): LspTransport {
  const toServer = new PassThrough();
  const toClient = new PassThrough();
  const parser = new LspMessageParser();
  const exitListeners: Array<(code: number | null, signal: NodeJS.Signals | null) => void> = [];
  const send = (msg: unknown) => toClient.write(encodeLspMessage(msg as never));
  const answer = (uri: string, version: number, text: string) => {
    const pattern = text.split('\n')[PATTERN_SEARCH_LINE]?.replace('#find ', '') ?? '';
    const range = {
      start: { line: PATTERN_SEARCH_LINE, character: 0 },
      end: { line: PATTERN_SEARCH_LINE, character: 5 },
    };
    const diagnostics =
      pattern === 'bad'
        ? [{ range, severity: 1, message: 'unknown identifier bad' }]
        : [
            { range, severity: 3, message: `Found.one: ${pattern}` },
            { range, severity: 3, message: `Found.two: ${pattern}` },
          ];
    setTimeout(() => {
      send({
        jsonrpc: '2.0',
        method: '$/lean/fileProgress',
        params: { textDocument: { uri, version }, processing: [] },
      });
      send({
        jsonrpc: '2.0',
        method: 'textDocument/publishDiagnostics',
        params: { uri, version, diagnostics },
      });
    }, 150);
  };
  toServer.on('data', (chunk: Buffer) => {
    for (const msg of parser.push(chunk)) {
      if (isJsonRpcRequest(msg)) {
        send({
          jsonrpc: '2.0',
          id: msg.id,
          result:
            msg.method === 'initialize'
              ? { capabilities: { textDocumentSync: 1 }, serverInfo: { name: 'fake' } }
              : null,
        });
      } else if (isJsonRpcNotification(msg)) {
        const params = msg.params as {
          textDocument: { uri: string; version: number; text?: string };
          contentChanges?: { text: string }[];
        };
        if (msg.method === 'textDocument/didOpen') {
          opened.push(params.textDocument.uri);
          answer(params.textDocument.uri, params.textDocument.version, params.textDocument.text!);
        } else if (msg.method === 'textDocument/didChange') {
          answer(
            params.textDocument.uri,
            params.textDocument.version,
            params.contentChanges![0]!.text,
          );
        } else if (msg.method === 'exit') {
          for (const listener of exitListeners) listener(0, null);
        }
      }
    }
  });
  return {
    stdin: toServer,
    stdout: toClient,
    stderr: null,
    pid: null,
    kill: () => {
      for (const listener of exitListeners) listener(null, 'SIGTERM');
      return true;
    },
    onExit: (listener) => exitListeners.push(listener),
  };
}

describe('LocalLeanBridgeService.findMathlibPattern', () => {
  let tmp: string;
  let project: string;
  let plain: string;
  let service: LocalLeanBridgeService;
  const opened: string[] = [];

  beforeAll(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mathlib-pattern-'));
    project = path.join(tmp, 'mathlib-demo');
    fs.mkdirSync(path.join(project, '.lake', 'packages', 'mathlib'), { recursive: true });
    fs.writeFileSync(path.join(project, '.lake', 'packages', 'mathlib', 'Mathlib.lean'), '');
    fs.writeFileSync(path.join(project, 'lean-toolchain'), 'leanprover/lean4:v4.37.0-rc2\n');
    plain = path.join(tmp, 'plain');
    fs.mkdirSync(plain);
    fs.writeFileSync(path.join(plain, 'lean-toolchain'), 'leanprover/lean4:v4.37.0-rc2\n');
    service = new LocalLeanBridgeService({
      config: {
        host: '127.0.0.1',
        port: 0,
        allowedRoots: [tmp],
        allowedOrigins: [],
        maxConcurrentSessions: 2,
        commandTimeoutMs: 2000,
        lspRequestTimeoutMs: 2000,
        tokenTtlMs: 60000,
      },
      demoProjectPath: plain,
      customTransportFactory: () => fakeFindServer(opened),
    });
  });

  afterAll(async () => {
    await service.shutdownAll();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  const follow = async (sessionId: string, pattern: string) => {
    const first = await service.findMathlibPattern(sessionId, pattern);
    let last: MathlibPatternResponse = first;
    const deadline = Date.now() + 5000;
    while (last.state === 'running' && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      last = await service.findMathlibPattern(sessionId, pattern);
    }
    return { first, last };
  };

  it('runs #find in a hidden document never written to disk, then reads the results', async () => {
    await service.trustProject(project);
    const { id } = await service.startSession(project);

    const { first, last } = await follow(id, '_ + _ = _ + _');
    expect(first.state).toBe('running');
    expect(last.state).toBe('done');
    expect(last.results.map((r) => r.name)).toEqual(['Found.one', 'Found.two']);
    expect(last.results[0]!.type).toBe('_ + _ = _ + _');
    expect(opened).toEqual([expect.stringMatching(new RegExp(`/${PATTERN_SEARCH_FILE}$`))]);
    expect(fs.existsSync(path.join(project, PATTERN_SEARCH_FILE))).toBe(false);

    // Same pattern again: answered from the finished search, nothing resent.
    expect((await service.findMathlibPattern(id, '_ + _ = _ + _')).state).toBe('done');

    // A new pattern changes the same document; Lean errors are reported.
    const bad = await follow(id, 'bad');
    expect(bad.last.state).toBe('error');
    expect(bad.last.errors).toEqual(['unknown identifier bad']);
    expect(opened).toHaveLength(1);
    await service.stopSession(id);
  });

  it('refuses a project without Mathlib and an unknown session', async () => {
    await service.trustProject(plain);
    const { id } = await service.startSession(plain);
    await expect(service.findMathlibPattern(id, '_ = _')).rejects.toMatchObject({
      code: 'MATHLIB_MISSING',
    });
    await service.stopSession(id);
    await expect(service.findMathlibPattern('nope', '_ = _')).rejects.toMatchObject({
      code: 'SESSION_NOT_FOUND',
    });
  });
});

describe('POST /mathlib/find', () => {
  let server: http.Server;
  let baseUrl: string;
  let token: string;
  let tmp: string;
  let service: LocalLeanBridgeService;

  beforeAll(async () => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mathlib-find-http-'));
    const config = {
      host: '127.0.0.1',
      port: 0,
      allowedRoots: [tmp],
      allowedOrigins: ['http://localhost:3000'],
      maxConcurrentSessions: 1,
      commandTimeoutMs: 2000,
      lspRequestTimeoutMs: 400,
      tokenTtlMs: 60000,
    };
    service = new LocalLeanBridgeService({ config, demoProjectPath: tmp });
    const tokenManager = new SessionTokenManager(config.tokenTtlMs);
    token = tokenManager.issueToken().token;
    const { router } = createLeanBridgeRouter({ service, config, tokenManager });
    const app = express();
    app.use('/api/bridge', router);
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Unexpected address type');
    baseUrl = `http://127.0.0.1:${addr.port}/api/bridge`;
  });

  afterAll(async () => {
    await service.shutdownAll();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  const post = (body: unknown, auth = true) =>
    fetch(`${baseUrl}/mathlib/find`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:3000',
        'Content-Type': 'application/json',
        ...(auth ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });

  it('requires the token, one session id and a one-line pattern', async () => {
    expect((await post({ sessionId: 's', pattern: '_ = _' }, false)).status).toBe(401);
    for (const body of [
      {},
      { pattern: '_ = _' },
      { sessionId: 's' },
      { sessionId: 's', pattern: '' },
      { sessionId: 's', pattern: '_ = _\n#eval 1' },
      { sessionId: 's', pattern: 'x'.repeat(301) },
      { sessionId: 's', pattern: 7 },
    ]) {
      expect((await post(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await post({ sessionId: 'nope', pattern: '_ = _' })).status).toBe(404);
  });
});
