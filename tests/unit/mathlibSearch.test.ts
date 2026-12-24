import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createLeanBridgeRouter,
  LocalLeanBridgeService,
  MathlibSearchIndex,
  parseLeanDeclarations,
  SessionTokenManager,
  type BridgeConfig,
} from '@lvl/lean-bridge';

const names = (source: string) =>
  parseLeanDeclarations(source, 'Mathlib/X.lean').map((d) => d.name);

describe('parseLeanDeclarations', () => {
  it('prefixes names with the open namespaces, as Lean does', () => {
    const source = [
      'namespace Nat',
      'theorem a : True := trivial',
      'namespace Prime',
      'lemma b : True := trivial',
      'end Prime',
      'theorem c : True := trivial',
      'end Nat',
      'theorem d : True := trivial',
    ].join('\n');
    expect(names(source)).toEqual(['Nat.a', 'Nat.Prime.b', 'Nat.c', 'd']);
  });

  it('closes one scope per component of a dotted `end`', () => {
    // From Mathlib/Topology/Maps/Basic.lean: `end IsInducing.IsInducing`
    // closes both the namespace and the section of that name.
    const source = [
      'namespace Topology',
      'section IsInducing',
      'namespace IsInducing',
      'theorem a : True := trivial',
      'end IsInducing.IsInducing',
      'namespace IsEmbedding',
      'theorem b : True := trivial',
      'end IsEmbedding',
      'end Topology',
      'namespace A.B',
      'theorem c : True := trivial',
      'end A.B',
      'theorem d : True := trivial',
    ].join('\n');
    expect(names(source)).toEqual([
      'Topology.IsInducing.a',
      'Topology.IsEmbedding.b',
      'A.B.c',
      'd',
    ]);
  });

  it('handles anonymous and public sections, `_root_` and dotted names', () => {
    const source = [
      'public section',
      'namespace Nat',
      'section',
      'theorem Prime.two_le : True := trivial',
      'end',
      'theorem _root_.top : True := trivial',
      'end Nat',
      'end',
    ].join('\n');
    expect(names(source)).toEqual(['Nat.Prime.two_le', 'top']);
  });

  it('skips private and anonymous declarations, comments and indented lines', () => {
    const source = [
      '/- theorem inComment : True := trivial -/',
      '/-!',
      'theorem inModuleDoc : True := trivial',
      '-/',
      'private theorem hidden : True := trivial',
      'instance : Inhabited Nat := ⟨0⟩',
      '  theorem indented : True := trivial',
      '-- theorem lineComment : True := trivial',
      'instance instFoo : Inhabited Nat := ⟨0⟩',
      '@[simp] protected lemma kept : True := trivial',
    ].join('\n');
    const decls = parseLeanDeclarations(source, 'Mathlib/X.lean');
    expect(decls.map((d) => [d.name, d.kind])).toEqual([
      ['instFoo', 'instance'],
      ['kept', 'lemma'],
    ]);
  });

  it('keeps the first sentence of a docstring, even across an attribute line', () => {
    const source = [
      '/-- Euclid’s theorem on the **infinitude of primes**. Here given in the form:',
      'for every `n`, there exists a prime number `p ≥ n`. -/',
      '@[simp]',
      'theorem exists_infinite_primes (n : ℕ) : ∃ p, n ≤ p ∧ Prime p := by',
      '  sorry',
      'structure S where',
      '  /-- A field docstring must not leak. -/',
      '  x : Nat',
      'theorem undocumented : True := trivial',
    ].join('\n');
    const decls = parseLeanDeclarations(source, 'Mathlib/X.lean');
    expect(decls[0].doc).toBe('Euclid’s theorem on the **infinitude of primes**.');
    expect(decls[0].line).toBe(4);
    expect(decls.find((d) => d.name === 'undocumented')!.doc).toBeNull();
  });

  it('reads the signature up to `:=`, over several lines, without the proof cases', () => {
    const source = [
      'theorem five_le {p : ℕ} (hp : p.Prime) (h_two : p ≠ 2)',
      '    (h_three : p ≠ 3) : 5 ≤ p := by',
      '  omega',
      'theorem Prime.two_le : ∀ {p : ℕ}, Prime p → 2 ≤ p',
      '  | 0, h => (not_prime_zero h).elim',
      '  | n + 2, _ => by omega',
      'class Foo (α : Type) where',
      '  foo : α',
    ].join('\n');
    const [a, b, c] = parseLeanDeclarations(source, 'Mathlib/X.lean');
    expect(a.signature).toBe(
      'theorem five_le {p : ℕ} (hp : p.Prime) (h_two : p ≠ 2) (h_three : p ≠ 3) : 5 ≤ p',
    );
    expect(b.signature).toBe('theorem Prime.two_le : ∀ {p : ℕ}, Prime p → 2 ≤ p');
    expect(c.signature).toBe('class Foo (α : Type)');
  });
});

/** A tiny fake Mathlib package inside a fake mathlib-demo project. */
function makeProject(root: string): string {
  const project = path.join(root, 'mathlib-demo');
  const mathlib = path.join(project, '.lake', 'packages', 'mathlib', 'Mathlib');
  fs.mkdirSync(path.join(mathlib, 'Data', 'Nat'), { recursive: true });
  fs.writeFileSync(
    path.join(mathlib, 'Data', 'Nat', 'Prime.lean'),
    [
      'namespace Nat',
      '/-- Euclid’s theorem on the infinitude of primes. -/',
      'theorem exists_infinite_primes (n : ℕ) : ∃ p, n ≤ p ∧ Prime p := by',
      '  exact foo',
      '',
      '  -- still the proof',
      '  rfl',
      'theorem Prime.two_le {p : ℕ} (hp : p.Prime) : 2 ≤ p := hp.1',
      'theorem prime_two_le_helper : True := trivial',
      'end Nat',
    ].join('\n'),
  );
  fs.writeFileSync(
    path.join(mathlib, 'Algebra.lean'),
    'theorem mul_comm (a b : G) : a * b = b * a := sorry\n',
  );
  return project;
}

describe('MathlibSearchIndex', () => {
  let tmp: string;
  let project: string;
  let outside: string;

  beforeAll(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mathlib-search-'));
    project = makeProject(tmp);
    outside = path.join(tmp, 'outside');
    fs.mkdirSync(outside);
    fs.writeFileSync(path.join(outside, 'Secret.lean'), 'theorem secret : True := trivial\n');
    // Links pointing outside the package are never followed.
    fs.symlinkSync(outside, path.join(project, '.lake/packages/mathlib/Mathlib/Linked'));
    fs.symlinkSync(
      path.join(outside, 'Secret.lean'),
      path.join(project, '.lake/packages/mathlib/Mathlib/Secret.lean'),
    );
  });

  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('is unavailable without a Mathlib package', () => {
    const index = new MathlibSearchIndex(() => path.join(tmp, 'missing'));
    expect(index.search('prime', 10)).toMatchObject({ state: 'unavailable', results: [] });
    expect(new MathlibSearchIndex(() => null).search('prime', 10).state).toBe('unavailable');
  });

  it('builds on the first search, then finds every word, best names first', async () => {
    const index = new MathlibSearchIndex(() => project);
    expect(index.search('prime', 10).state).toBe('indexing');
    await index.whenReady();

    const exact = index.search('Nat.Prime.two_le', 10);
    expect(exact.state).toBe('ready');
    expect(exact.indexed).toBe(4);
    expect(exact.results[0]).toMatchObject({
      name: 'Nat.Prime.two_le',
      kind: 'theorem',
      file: 'Mathlib/Data/Nat/Prime.lean',
      line: 8,
    });

    const words = index.search('infinitude primes', 10);
    expect(words.results.map((r) => r.name)).toEqual(['Nat.exists_infinite_primes']);

    const limited = index.search('prime', 1);
    expect(limited.total).toBe(3);
    expect(limited.results).toHaveLength(1);
    expect(index.search('   ', 10).results).toEqual([]);
    expect(index.search('secret', 10).total).toBe(0);
  });

  it('reads the source of a declaration, inside the Mathlib package only', async () => {
    const index = new MathlibSearchIndex(() => project);
    const source = await index.source('Mathlib/Data/Nat/Prime.lean', 3);
    expect(source).toEqual({
      file: 'Mathlib/Data/Nat/Prime.lean',
      line: 3,
      lines: [
        'theorem exists_infinite_primes (n : ℕ) : ∃ p, n ≤ p ∧ Prime p := by',
        '  exact foo',
        '',
        '  -- still the proof',
        '  rfl',
      ],
      truncated: false,
    });
    for (const [file, line] of [
      ['Mathlib/../../../outside/Secret.lean', 1],
      ['../Mathlib/Algebra.lean', 1],
      ['Mathlib/Secret.lean', 1],
      ['Mathlib/Linked/Secret.lean', 1],
      ['Other/Algebra.lean', 1],
      ['Mathlib/Algebra.lean', 0],
      ['Mathlib/Algebra.lean', 99],
      ['Mathlib/Missing.lean', 1],
    ] as const) {
      expect(await index.source(file, line), `${file}:${line}`).toBeNull();
    }
  });
});

describe('Mathlib search endpoints', () => {
  let tmp: string;
  let server: http.Server;
  let baseUrl: string;
  let token: string;
  let service: LocalLeanBridgeService;

  beforeAll(async () => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mathlib-search-http-'));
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
    expect((await post('/mathlib/search', { query: 'prime' }, false)).status).toBe(401);
    expect(
      (await post('/mathlib/source', { file: 'Mathlib/Algebra.lean', line: 1 }, false)).status,
    ).toBe(401);
  });

  it('validates the query, the limit and the source request', async () => {
    for (const body of [
      {},
      { query: 3 },
      { query: 'x'.repeat(201) },
      { query: 'prime', limit: 0 },
      { query: 'prime', limit: 101 },
      { query: 'prime', limit: 1.5 },
    ]) {
      expect((await post('/mathlib/search', body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await post('/mathlib/source', { file: 'Mathlib/Algebra.lean' })).status).toBe(400);
    expect((await post('/mathlib/source', { file: '', line: 1 })).status).toBe(400);
    expect((await post('/mathlib/source', { file: '../../etc/passwd', line: 1 })).status).toBe(404);
  });

  it('searches the Mathlib sources of mathlib-demo and returns a source excerpt', async () => {
    let body: { state: string; results: { name: string; file: string; line: number }[] };
    const deadline = Date.now() + 5000;
    do {
      body = await (await post('/mathlib/search', { query: 'mul_comm', limit: 5 })).json();
    } while (body.state === 'indexing' && Date.now() < deadline);
    expect(body.state).toBe('ready');
    expect(body.results[0]).toMatchObject({ name: 'mul_comm', file: 'Mathlib/Algebra.lean' });

    const res = await post('/mathlib/source', { file: 'Mathlib/Algebra.lean', line: 1 });
    expect(res.status).toBe(200);
    expect((await res.json()).lines[0]).toContain('theorem mul_comm');
  });
});
