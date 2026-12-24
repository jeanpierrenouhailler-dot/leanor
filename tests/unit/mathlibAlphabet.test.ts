import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  buildAlphabetIndex,
  createLeanBridgeRouter,
  letterOf,
  LocalLeanBridgeService,
  MATHLIB_ALPHABET_LETTERS,
  MathlibSearchIndex,
  SessionTokenManager,
  topicOf,
  type BridgeConfig,
  type MathlibDeclaration,
} from '@lvl/lean-bridge';

const decl = (name: string, kind: MathlibDeclaration['kind'] = 'theorem'): MathlibDeclaration => ({
  name,
  kind,
  file: 'Mathlib/X.lean',
  line: 1,
  signature: `${kind} ${name} : True`,
  doc: null,
});

/** A small Mathlib package: primes in three namespaces, a root theorem, a definition. */
function makeProject(root: string): string {
  const project = path.join(root, 'mathlib-demo');
  const mathlib = path.join(project, '.lake', 'packages', 'mathlib', 'Mathlib');
  fs.mkdirSync(mathlib, { recursive: true });
  fs.writeFileSync(
    path.join(mathlib, 'Prime.lean'),
    [
      'namespace Nat',
      'theorem Prime.two_le {p : ℕ} (hp : p.Prime) : 2 ≤ p := hp.1',
      'theorem Prime.one_lt {p : ℕ} (hp : p.Prime) : 1 < p := hp.2',
      'theorem prime_two : Prime 2 := by decide',
      'def double (n : ℕ) : ℕ := 2 * n',
      'end Nat',
      'theorem Int.Prime.dvd_mul : True := trivial',
      'lemma Prime.dvd_or_dvd : True := trivial',
      'theorem mul_comm (a b : G) : a * b = b * a := sorry',
    ].join('\n'),
  );
  return project;
}

describe('alphabetical index of theorems', () => {
  it('files a theorem under the namespace that directly contains it', () => {
    expect(topicOf('Nat.Prime.two_le')).toBe('Prime');
    expect(topicOf('Nat.prime_two')).toBe('Nat');
    expect(topicOf('mul_comm')).toBeNull();
    expect(letterOf('Prime')).toBe('P');
    expect(letterOf('mul_comm')).toBe('M');
    expect(letterOf('«Prop»')).toBe('P');
    expect(letterOf('_root_helper')).toBe('R');
    expect(letterOf('Élan')).toBe('E');
    expect(letterOf('ΓSpec')).toBe('#');
    expect(letterOf('₀')).toBe('#');
  });

  it('keeps theorems and lemmas only, sorted, the root group first', () => {
    const index = buildAlphabetIndex([
      decl('Nat.Prime.two_le'),
      decl('Prime.dvd_or_dvd', 'lemma'),
      decl('Int.Prime.dvd_mul'),
      decl('Nat.Prime', 'def'),
      decl('Polynomial.eval_add'),
      decl('pow_two'),
      decl('PNat.one_le'),
      decl('ΓSpec.adjunction_unit'),
    ]);
    expect(index.letters.map((l) => l.letter)).toEqual(MATHLIB_ALPHABET_LETTERS);
    expect(index.letters.find((l) => l.letter === 'P')).toEqual({
      letter: 'P',
      topics: 4,
      theorems: 6,
    });
    expect(index.letters.find((l) => l.letter === '#')).toEqual({
      letter: '#',
      topics: 1,
      theorems: 1,
    });
    expect(index.letters.find((l) => l.letter === 'N')?.theorems).toBe(0);

    const topics = index.topics.get('P') ?? [];
    expect(topics.map((t) => t.topic)).toEqual([null, 'PNat', 'Polynomial', 'Prime']);
    expect(topics[3]).toEqual({
      topic: 'Prime',
      theorems: 3,
      namespaces: ['Int.Prime', 'Nat.Prime', 'Prime'],
    });
    expect(index.members.get('P\u0000Prime')?.map((d) => d.name)).toEqual([
      'Int.Prime.dvd_mul',
      'Nat.Prime.two_le',
      'Prime.dvd_or_dvd',
    ]);
    expect(index.members.get('P\u0000')?.map((d) => d.name)).toEqual(['pow_two']);
  });

  it('serves the letters, the topics and pages of theorems from the sources', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mathlib-alphabet-'));
    try {
      const index = new MathlibSearchIndex(() => makeProject(tmp));
      expect(index.alphabet().state).toBe('indexing');
      await index.whenReady();

      const alphabet = index.alphabet();
      expect(alphabet.state).toBe('ready');
      expect(alphabet.theorems).toBe(6);
      expect(alphabet.letters.filter((l) => l.theorems > 0).map((l) => l.letter)).toEqual([
        'M',
        'N',
        'P',
      ]);
      expect(index.letter('P').topics).toEqual([
        { topic: 'Prime', theorems: 4, namespaces: ['Int.Prime', 'Nat.Prime', 'Prime'] },
      ]);
      expect(index.letter('M').topics).toEqual([{ topic: null, theorems: 1, namespaces: [] }]);

      const first = index.topic('P', 'Prime', 0, 2);
      expect(first).toMatchObject({ state: 'ready', letter: 'P', topic: 'Prime', total: 4 });
      expect(first.results.map((d) => d.name)).toEqual(['Int.Prime.dvd_mul', 'Nat.Prime.one_lt']);
      expect(index.topic('P', 'Prime', 2, 2).results.map((d) => d.name)).toEqual([
        'Nat.Prime.two_le',
        'Prime.dvd_or_dvd',
      ]);
      expect(index.topic('Q', 'Prime', 0, 10).total).toBe(0);
      expect(index.topic('M', null, 0, 10).results[0]).toMatchObject({
        name: 'mul_comm',
        file: 'Mathlib/Prime.lean',
        line: 9,
      });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('is unavailable without a Mathlib package', () => {
    const index = new MathlibSearchIndex(() => null);
    expect(index.alphabet()).toEqual({
      state: 'unavailable',
      progress: null,
      theorems: 0,
      letters: [],
    });
    expect(index.letter('P').topics).toEqual([]);
    expect(index.topic('P', 'Prime', 0, 10).results).toEqual([]);
  });
});

describe('alphabetical index endpoints', () => {
  let tmp: string;
  let server: http.Server;
  let baseUrl: string;
  let token: string;
  let service: LocalLeanBridgeService;

  beforeAll(async () => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mathlib-alphabet-http-'));
    const workspaceRoot = path.join(tmp, 'workspace');
    makeProject(workspaceRoot);
    const demoDir = path.join(tmp, 'demo');
    fs.mkdirSync(demoDir);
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

  const post = (route: string, body: unknown, auth = true) =>
    fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:3000',
        'Content-Type': 'application/json',
        ...(auth ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });

  it('requires the Bearer token', async () => {
    expect((await post('/mathlib/alphabet', {}, false)).status).toBe(401);
    expect((await post('/mathlib/alphabet/letter', { letter: 'P' }, false)).status).toBe(401);
    expect(
      (await post('/mathlib/alphabet/topic', { letter: 'P', topic: 'Prime' }, false)).status,
    ).toBe(401);
  });

  it('validates the letter, the topic and the page', async () => {
    for (const body of [{}, { letter: 'p' }, { letter: 'AB' }, { letter: 1 }]) {
      expect((await post('/mathlib/alphabet/letter', body)).status, JSON.stringify(body)).toBe(400);
    }
    for (const body of [
      { letter: 'P' },
      { letter: 'P', topic: '' },
      { letter: 'P', topic: 3 },
      { letter: 'P', topic: 'x'.repeat(201) },
      { letter: 'é', topic: 'Prime' },
      { letter: 'P', topic: 'Prime', offset: -1 },
      { letter: 'P', topic: 'Prime', offset: 0.5 },
      { letter: 'P', topic: 'Prime', limit: 0 },
      { letter: 'P', topic: 'Prime', limit: 101 },
    ]) {
      expect((await post('/mathlib/alphabet/topic', body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it('serves the index of the Mathlib sources of mathlib-demo', async () => {
    let body: { state: string; theorems: number; letters: { letter: string }[] };
    const deadline = Date.now() + 5000;
    do {
      body = await (await post('/mathlib/alphabet', {})).json();
    } while (body.state === 'indexing' && Date.now() < deadline);
    expect(body.state).toBe('ready');
    expect(body.theorems).toBe(6);
    expect(body.letters).toHaveLength(27);

    const letter = await (await post('/mathlib/alphabet/letter', { letter: 'P' })).json();
    expect(letter.topics[0]).toMatchObject({ topic: 'Prime', theorems: 4 });

    const page = await (
      await post('/mathlib/alphabet/topic', { letter: 'P', topic: 'Prime', offset: 3, limit: 5 })
    ).json();
    expect(page).toMatchObject({ total: 4, offset: 3 });
    expect(page.results.map((d: { name: string }) => d.name)).toEqual(['Prime.dvd_or_dvd']);

    const root = await (await post('/mathlib/alphabet/topic', { letter: 'M', topic: null })).json();
    expect(root.results.map((d: { name: string }) => d.name)).toEqual(['mul_comm']);
  });
});
