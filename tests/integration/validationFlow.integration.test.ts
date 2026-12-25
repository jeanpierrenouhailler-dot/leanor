import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detectLeanEnvironment, LocalLeanBridgeService, type BridgeConfig } from '@lvl/lean-bridge';
import type { FlowStageId, ProjectGraph, ValidationFlow, ValidationNode } from '@lvl/proof-model';
import { createProtocolTestLspTransport } from '../fixtures/stdioLspFixture';

const DEMO = path.resolve(process.cwd(), 'lean/examples/phase0-demo');
const env = await detectLeanEnvironment(4000);

const configFor = (root: string): BridgeConfig => ({
  host: '127.0.0.1',
  port: 0,
  allowedRoots: [root],
  allowedOrigins: [],
  maxConcurrentSessions: 2,
  commandTimeoutMs: 5000,
  lspRequestTimeoutMs: 20000,
  tokenTtlMs: 60000,
});

/** Copy of the demo project: tests may edit, rename and delete its files. */
function copyDemo(): { root: string; project: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-flow-'));
  const project = path.join(root, 'phase0-demo');
  fs.cpSync(DEMO, project, {
    recursive: true,
    filter: (source) => path.basename(source) !== '.lake',
  });
  return { root, project };
}

const rootOf = (flow: ValidationFlow) => flow.nodes.find((n) => n.id === flow.rootNodeId)!;
const steps = (flow: ValidationFlow) => flow.nodes.filter((n) => n.kind === 'step');
const goals = (flow: ValidationFlow) => flow.nodes.filter((n) => n.kind === 'goal');

describe.skipIf(!env.lean.installed)(
  'Validation flow with the real Lean 4 server (requires installed lean binary)',
  () => {
    let root: string;
    let project: string;
    let service: LocalLeanBridgeService;
    let sessionId: string;
    let version = 0;

    beforeAll(async () => {
      ({ root, project } = copyDemo());
      fs.writeFileSync(path.join(project, 'Phase0Demo/Flow.lean'), '-- empty\n');
      service = new LocalLeanBridgeService({ config: configFor(root), demoProjectPath: project });
      sessionId = (await service.startSession(project)).id;
    }, 60_000);

    afterAll(async () => {
      await service?.shutdownAll();
      fs.rmSync(root, { recursive: true, force: true });
    });

    /** Waits for the complete answer the way the interface does. */
    async function flowOf(
      file: string,
      documentVersion: number,
      declarationName: string,
      occurrence = 0,
    ): Promise<ValidationFlow> {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        try {
          const { flow } = await service.getValidationFlow(sessionId, file, {
            declarationName,
            occurrence,
            version: documentVersion,
          });
          if (flow.elaboration !== 'in-progress') {
            return flow;
          }
        } catch (err) {
          if ((err as { code?: string }).code !== 'ELABORATION_PENDING') {
            throw err;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      throw new Error('Lean did not finish the document');
    }

    /** Sends a new version of the scratch file and maps one declaration. */
    async function check(text: string, name: string, occurrence = 0): Promise<ValidationFlow> {
      version += 1;
      if (version === 1) {
        await service.openDocument(sessionId, 'Phase0Demo/Flow.lean', text);
      } else {
        await service.updateDocument(sessionId, 'Phase0Demo/Flow.lean', text, version);
      }
      return flowOf('Phase0Demo/Flow.lean', version, name, occurrence);
    }

    it('maps a branching proof of the demo project with its exact positions', async () => {
      const file = 'Phase0Demo/Basic.lean';
      const { document } = await service.openDocument(sessionId, file);
      const flow = await flowOf(file, document.version, 'Phase0Demo.and_intro_demo');
      expect(rootOf(flow)).toMatchObject({
        kind: 'theorem',
        keyword: 'theorem',
        status: 'validated',
        proofStyle: 'tactic',
        signatureText: 'Phase0Demo.and_intro_demo (P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q',
      });
      expect(steps(flow).map((n) => [n.label, n.range!.start.line + 1])).toEqual([
        ['constructor', 29],
        ['exact hP', 30],
        ['exact hQ', 31],
      ]);
      expect(goals(flow).map((n) => [n.targetText, n.lifecycle])).toEqual([
        ['P ∧ Q', 'transformed'],
        ['P', 'closed'],
        ['Q', 'closed'],
      ]);
      expect(goals(flow)[0]!.hypotheses.map((h) => `${h.names.join(' ')} : ${h.typeText}`)).toEqual(
        ['P Q : Prop', 'hP : P', 'hQ : Q'],
      );
      expect(flow.limitations).toEqual([]);
      const lines = document.content.split('\n');
      for (const node of steps(flow)) {
        const { start, end } = node.range!;
        expect(lines[start.line]!.slice(start.character, end.character)).toBe(node.code);
      }
    }, 60_000);

    it('follows branches of cases, with a goal per constructor', async () => {
      const file = 'Phase0Demo/ProgressiveExamples.lean';
      const { document } = await service.openDocument(sessionId, file);
      const flow = await flowOf(file, document.version, 'Phase0Demo.Progressive.or_comm_and_demo');
      const cases = steps(flow).find((n) => n.keyword === 'cases')!;
      const produced = flow.edges.filter((e) => e.from === cases.id);
      expect(produced).toHaveLength(2);
      expect(rootOf(flow).status).toBe('validated');
      expect(goals(flow).every((n) => n.lifecycle !== 'open')).toBe(true);
    }, 60_000);

    it('tracks an edit: validated, then in error, then sorry, then repaired', async () => {
      const proof = (last: string) =>
        `theorem t (P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q := by\n  constructor\n  · exact hP\n  · ${last}\n`;
      expect(rootOf(await check(proof('exact hQ'), 't')).status).toBe('validated');

      const broken = await check(proof('exact hP'), 't');
      expect(rootOf(broken)).toMatchObject({
        status: 'error',
        statusReason: 'errors-in-declaration',
      });
      const failing = steps(broken).filter((n) => n.status === 'error');
      expect(failing.map((n) => n.range!.start.line)).toEqual([3]);
      expect(failing[0]!.diagnosticIds.length).toBeGreaterThan(0);
      expect(broken.nodes.some((n) => n.status === 'validated')).toBe(false);

      const admitted = await check(proof('sorry'), 't');
      expect(rootOf(admitted)).toMatchObject({ status: 'warning', statusReason: 'uses-sorry' });
      expect(goals(admitted).some((n) => n.lifecycle === 'admitted')).toBe(true);

      expect(rootOf(await check(proof('exact hQ'), 't')).status).toBe('validated');
    }, 60_000);

    it('shows the goal left open by an unfinished proof', async () => {
      const flow = await check(
        'theorem t (P : Prop) (h : P) : P ∧ P := by\n  constructor\n  · exact h\n',
        't',
      );
      expect(rootOf(flow).status).toBe('error');
      expect(goals(flow).filter((n) => n.lifecycle === 'open')).toHaveLength(1);
    }, 60_000);

    it('never accepts a truncated theorem, whose error lies outside of it', async () => {
      const flow = await check('theorem t : 1 = 2 :=\n', 't');
      expect(rootOf(flow).status).toBe('error');
    }, 60_000);

    it('does not validate a theorem resting on an earlier broken one', async () => {
      const text = 'theorem bad : 1 = 2 := by\n  decide\n\ntheorem t : 1 = 2 := bad\n';
      expect(rootOf(await check(text, 't'))).toMatchObject({
        status: 'warning',
        statusReason: 'prior-problems',
      });
    }, 60_000);

    it('tells theorems, functions and term proofs apart, and homonymous examples', async () => {
      const text = [
        'def double (n : Nat) : Nat := n + n',
        'theorem t (P : Prop) (h : P) : P := h',
        'example : 1 = 1 := rfl',
        'example : 2 = 2 := by\n  rfl',
        '',
      ].join('\n');
      const def = await check(text, 'double');
      expect(rootOf(def).kind).toBe('definition');
      expect(def.nodes).toHaveLength(2);

      const term = await flowOf('Phase0Demo/Flow.lean', version, 't');
      expect(rootOf(term)).toMatchObject({ proofStyle: 'term', status: 'validated' });
      expect(term.limitations).toContain('term-proof');

      const { declarations } = await service.getDocumentSymbols(sessionId, 'Phase0Demo/Flow.lean');
      expect(declarations.map((d) => d.keyword)).toEqual(['def', 'theorem', 'example', 'example']);
      const name = declarations[3]!.name;
      const second = await flowOf(
        'Phase0Demo/Flow.lean',
        version,
        name,
        declarations.slice(0, 3).filter((d) => d.name === name).length,
      );
      expect(steps(second).map((n) => n.label)).toEqual(['rfl']);
    }, 60_000);

    it('refuses an outdated version and an answer overtaken by an edit', async () => {
      const text = (n: number) => `theorem t : ${n} = ${n} := by\n  rfl\n`;
      await check(text(1), 't');
      const old = version;
      await check(text(2), 't');
      const query = { declarationName: 't', occurrence: 0 };
      await expect(
        service.getValidationFlow(sessionId, 'Phase0Demo/Flow.lean', { ...query, version: old }),
      ).rejects.toMatchObject({ code: 'STALE_DOCUMENT', statusCode: 409 });

      const overtaken = service.getValidationFlow(sessionId, 'Phase0Demo/Flow.lean', {
        ...query,
        version,
      });
      const outcome = overtaken.then(
        () => 'answered',
        (err: { code?: string }) => err.code,
      );
      version += 1;
      await service.updateDocument(sessionId, 'Phase0Demo/Flow.lean', text(3), version);
      expect(await outcome).toBe('STALE_DOCUMENT');
      const last = await flowOf('Phase0Demo/Flow.lean', version, 't');
      expect(goals(last)[0]!.targetText).toBe('3 = 3');
    }, 60_000);

    it('reports a removed declaration and a deleted or renamed file', async () => {
      await check('theorem kept : True := trivial\n', 'kept');
      await expect(flowOf('Phase0Demo/Flow.lean', version, 'gone')).rejects.toMatchObject({
        code: 'DECLARATION_NOT_FOUND',
      });
      fs.renameSync(
        path.join(project, 'Phase0Demo/Flow.lean'),
        path.join(project, 'Phase0Demo/Renamed.lean'),
      );
      await expect(flowOf('Phase0Demo/Flow.lean', version, 'kept')).rejects.toMatchObject({
        code: 'FILE_NOT_FOUND',
      });
    }, 60_000);

    it('stops an aborted analysis and reports the end of the session', async () => {
      const file = 'Phase0Demo/Basic.lean';
      const { document } = await service.openDocument(sessionId, file);
      await flowOf(file, document.version, 'Phase0Demo.and_intro_demo');
      const query = {
        declarationName: 'Phase0Demo.and_intro_demo',
        occurrence: 0,
        version: document.version,
      };
      const controller = new AbortController();
      const aborted = service.getValidationFlow(sessionId, file, query, controller.signal);
      controller.abort();
      await expect(aborted).rejects.toThrow();
      // The session is not affected.
      expect(rootOf(await flowOf(file, document.version, query.declarationName)).status).toBe(
        'validated',
      );
      await service.stopSession(sessionId);
      await expect(service.getValidationFlow(sessionId, file, query)).rejects.toMatchObject({
        code: 'SESSION_NOT_FOUND',
      });
    }, 60_000);
  },
);

describe('Validation flow degraded modes (stdio protocol fixture)', () => {
  const file = 'Phase0Demo/Basic.lean';
  const start = async () => {
    const { root, project } = copyDemo();
    const service = new LocalLeanBridgeService({
      config: configFor(root),
      demoProjectPath: project,
      customTransportFactory: () => createProtocolTestLspTransport(),
    });
    const session = await service.startSession(project);
    return { root, service, sessionId: session.id };
  };

  it('establishes no kind, step or goal when Lean sends no semantic tokens', async () => {
    const { root, service, sessionId } = await start();
    try {
      const query = { declarationName: 'Phase0Demo.implication_demo', occurrence: 0, version: 1 };
      await expect(service.getValidationFlow(sessionId, file, query)).rejects.toMatchObject({
        code: 'DOCUMENT_NOT_OPEN',
      });
      await service.openDocument(sessionId, file);
      const { flow } = await service.getValidationFlow(sessionId, file, query);
      expect(rootOf(flow).kind).toBe('definition');
      expect(flow.nodes).toHaveLength(2);
    } finally {
      await service.shutdownAll();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('refuses paths that leave the project', async () => {
    const { root, service, sessionId } = await start();
    try {
      await expect(
        service.getValidationFlow(sessionId, '../../etc/passwd', {
          declarationName: 'x',
          occurrence: 0,
          version: 1,
        }),
      ).rejects.toMatchObject({ statusCode: 403 });
    } finally {
      await service.shutdownAll();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe.skipIf(!env.lean.installed)('Dependency analysis with the real Lean 4', () => {
  const FILE = 'Phase0Demo/Deps.lean';
  const TEXT = [
    'import Phase0Demo.Hidden',
    'def twice (n : Nat) := n + n',
    'theorem viaImport (a : Nat) : a = a + 0 := by exact importedHole a',
    'theorem viaAxiom : 3 < 5 := importedAxiom 3',
    'theorem honest (a b : Nat) (h : a < b) : twice a = a + a := by rfl',
    'theorem auto (a b : Nat) (h : a < b) : a + 1 ≤ b := by omega',
    'example : True := trivial',
    'theorem broken : 1 = 2 := by rfl',
    'theorem afterBroken (n : Nat) : 0 + n = n := by rw [Nat.zero_add]',
    'theorem usesBroken : 1 = 2 := broken',
  ].join('\n');
  let root: string;
  let project: string;
  let service: LocalLeanBridgeService;
  let sessionId: string;

  beforeAll(async () => {
    ({ root, project } = copyDemo());
    fs.writeFileSync(
      path.join(project, 'Phase0Demo/Hidden.lean'),
      [
        'axiom importedAxiom : ∀ n : Nat, n < 5',
        'theorem importedHole (a : Nat) : a = a + 0 := by sorry',
      ].join('\n'),
    );
    fs.writeFileSync(path.join(project, FILE), TEXT);
    execFileSync(env.lake.path!, ['build', 'Phase0Demo.Hidden'], { cwd: project });
    service = new LocalLeanBridgeService({ config: configFor(root), demoProjectPath: project });
    sessionId = (await service.startSession(project)).id;
    await service.openDocument(sessionId, FILE);
  }, 120_000);

  afterAll(async () => {
    await service?.shutdownAll();
    fs.rmSync(root, { recursive: true, force: true });
  });

  async function settled<T>(run: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await run();
      } catch (err) {
        if ((err as { code?: string }).code !== 'ELABORATION_PENDING' || attempt > 60) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }
  const query = (declarationName: string) => ({ declarationName, occurrence: 0, version: 1 });
  const analyse = async (name: string, signal?: AbortSignal) =>
    (
      await settled(() =>
        service.getValidationFlowWithDependencies(sessionId, FILE, query(name), signal),
      )
    ).flow;
  /** Folders of the analyses under way. */
  const temporary = () =>
    fs.readdirSync(os.tmpdir()).filter((name) => name.startsWith('lvl-dependencies-'));
  const started = async (known: string[]) => {
    while (temporary().length === known.length) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  };
  const dependency = (flow: ValidationFlow, name: string) =>
    flow.nodes.find((node) => node.id === `dependency:${name}`);
  const verdictOf = (flow: ValidationFlow) =>
    flow.nodes.find((node): node is ValidationNode => node.kind === 'validation')!;

  it('finds the "sorry" of an imported file that the Lean server does not report', async () => {
    await analyse('viaImport');
    const { flow: before } = await service.getValidationFlow(sessionId, FILE, query('viaImport'));
    expect(rootOf(before).status).toBe('validated');
    const flow = await analyse('viaImport');
    expect(rootOf(flow)).toMatchObject({ status: 'warning', statusReason: 'sorry-in-dependency' });
    expect(dependency(flow, 'importedHole')).toMatchObject({
      kind: 'theorem',
      status: 'warning',
      dependency: { moduleName: 'Phase0Demo.Hidden', inProof: true, inStatement: false },
    });
    expect(verdictOf(flow).axioms).toContainEqual({ name: 'sorryAx', standard: false });
  }, 60_000);

  it('reports an axiom added by an imported file', async () => {
    const flow = await analyse('viaAxiom');
    expect(rootOf(flow)).toMatchObject({ status: 'warning', statusReason: 'non-standard-axioms' });
    expect(dependency(flow, 'importedAxiom')).toMatchObject({
      status: 'warning',
      statusReason: 'non-standard-axiom',
    });
  }, 60_000);

  it('separates the statement from the proof and locates constants of the file', async () => {
    const flow = await analyse('honest');
    expect(dependency(flow, 'twice')).toMatchObject({
      filePath: FILE,
      code: 'def twice (n : Nat) := n + n',
      dependency: { moduleName: null, inStatement: true, usesSorry: false },
    });
    const omega = await analyse('auto');
    const inProofOnly = omega.nodes.filter(
      (node) => 'dependency' in node && node.dependency?.inProof && !node.dependency.inStatement,
    );
    expect(inProofOnly.some((node) => node.label.startsWith('Lean.Omega.'))).toBe(true);
    expect(omega.nodes.some((node) => node.label.includes('_proof_'))).toBe(false);
  }, 60_000);

  it('tells which declarations really depend on an earlier failure', async () => {
    const { flow: before } = await service.getValidationFlow(sessionId, FILE, query('afterBroken'));
    expect(rootOf(before).statusReason).toBe('prior-problems');
    expect(rootOf(await analyse('afterBroken'))).toMatchObject({
      status: 'validated',
      statusReason: 'accepted-despite-neighbours',
    });
    expect(rootOf(await analyse('usesBroken'))).toMatchObject({
      status: 'warning',
      statusReason: 'sorry-in-dependency',
    });
    expect(rootOf(await analyse('broken')).status).toBe('error');
  }, 60_000);

  it('refuses rather than guesses: anonymous declaration, version, concurrency', async () => {
    const known = temporary();
    const { declarations } = await service.getDocumentSymbols(sessionId, FILE);
    const example = declarations.find((decl) => decl.keyword === 'example')!;
    const anonymous = await analyse(example.name);
    expect(anonymous.dependencies).toBeUndefined();
    expect(Object.fromEntries(anonymous.stages.map((s) => [s.id, s.reason]))).toMatchObject({
      elaboration: 'elaborated',
      term: 'no-constant',
      kernel: 'no-constant',
    });
    await expect(
      service.getValidationFlowWithDependencies(sessionId, FILE, { ...query('auto'), version: 9 }),
    ).rejects.toMatchObject({ code: 'STALE_DOCUMENT' });

    const first = analyse('auto');
    await started(known);
    await expect(analyse('honest')).rejects.toMatchObject({ code: 'ANALYSIS_BUSY' });
    expect(rootOf(await first).status).toBe('validated');
  }, 60_000);

  it('cancels, leaves no temporary file, and can run again at once', async () => {
    const known = temporary();
    const controller = new AbortController();
    const cancelled = analyse('auto', controller.signal);
    const outcome = expect(cancelled).rejects.toMatchObject({ code: 'ANALYSIS_CANCELLED' });
    await started(known);
    controller.abort();
    expect(rootOf(await analyse('auto')).status).toBe('validated');
    await outcome;
    expect(temporary()).toEqual(known);
  }, 60_000);

  it('stops an analysis that exceeds the time limit', async () => {
    const limited = new LocalLeanBridgeService({
      config: { ...configFor(root), dependencyTimeoutMs: 50 },
      demoProjectPath: project,
    });
    try {
      const { id } = await limited.startSession(project);
      await limited.openDocument(id, FILE);
      await expect(
        settled(() => limited.getValidationFlowWithDependencies(id, FILE, query('auto'))),
      ).rejects.toMatchObject({ code: 'ANALYSIS_TIMEOUT' });
    } finally {
      await limited.shutdownAll();
    }
  }, 60_000);

  const edgesOf = (graph: ProjectGraph) =>
    graph.edges.map((edge) => [
      graph.nodes.find((node) => node.id === edge.from)!.label,
      graph.nodes.find((node) => node.id === edge.to)!.label,
      edge.names,
    ]);

  it('maps the files of the project from the imports Lean resolves', async () => {
    const deep = 'a/b/c/d/e/f';
    fs.mkdirSync(path.join(project, 'Phase0Demo', deep), { recursive: true });
    fs.writeFileSync(path.join(project, 'Phase0Demo', deep, 'Deep.lean'), '');
    fs.writeFileSync(
      path.join(project, 'Phase0Demo/Imports.lean'),
      [
        '-- import Phase0Demo.Basic',
        'import Phase0Demo.a.b.c.d.e.f.Deep',
        'import Nope.Missing',
        'import Lean',
      ].join('\n'),
    );
    const known = temporary();
    const { graph } = await service.getProjectGraph(sessionId);
    const edges = edgesOf(graph);
    expect(edges).toContainEqual([
      'Phase0Demo.lean',
      'Phase0Demo/Basic.lean',
      ['Phase0Demo.Basic'],
    ]);
    expect(edges.filter(([from]) => from === 'Phase0Demo/Imports.lean')).toEqual([
      ['Phase0Demo/Imports.lean', `Phase0Demo/${deep}/Deep.lean`, [`Phase0Demo.a.b.c.d.e.f.Deep`]],
      ['Phase0Demo/Imports.lean', 'Nope.Missing', ['Nope.Missing']],
      ['Phase0Demo/Imports.lean', 'Lean', ['Lean']],
    ]);
    expect(graph.nodes.find((node) => node.label === 'Nope.Missing')).toMatchObject({
      status: 'warning',
      statusReason: 'module-not-found',
    });
    expect(graph.nodes.some((node) => node.status === 'validated')).toBe(false);
    expect(temporary()).toEqual(known);
  }, 60_000);

  it('reads the imports of unsaved text, which is what the reader sees', async () => {
    const file = 'Phase0Demo/ControlledErrors.lean';
    const { document } = await service.openDocument(
      sessionId,
      file,
      'import Phase0Demo.Hidden\ntheorem t : True := trivial',
    );
    const { graph } = await service.getProjectGraph(sessionId);
    expect(edgesOf(graph)).toContainEqual([file, 'Phase0Demo/Hidden.lean', ['Phase0Demo.Hidden']]);
    expect(document.content).toContain('Hidden');
    expect(fs.readFileSync(path.join(project, file), 'utf8')).not.toContain('Hidden');
  }, 60_000);

  it('maps the declarations of a file, with the other files they use', async () => {
    const { graph } = await settled(() => service.getFileGraph(sessionId, FILE, 1));
    expect(edgesOf(graph).sort()).toEqual(
      [
        ['honest', 'twice', ['twice']],
        ['usesBroken', 'broken', ['broken']],
        ['viaAxiom', 'Phase0Demo/Hidden.lean', ['importedAxiom']],
        ['viaImport', 'Phase0Demo/Hidden.lean', ['importedHole']],
      ].sort(),
    );
    const status = Object.fromEntries(graph.nodes.map((n) => [n.label, n.statusReason]));
    expect(status).toEqual({
      twice: 'accepted-dependency',
      viaImport: 'sorry-in-dependency',
      viaAxiom: 'non-standard-axioms',
      honest: 'accepted-dependency',
      auto: 'accepted-dependency',
      [graph.nodes[5]!.label]: 'no-constant',
      broken: 'errors-in-declaration',
      afterBroken: 'accepted-dependency',
      usesBroken: 'sorry-in-dependency',
      'Phase0Demo/Hidden.lean': 'grouping-reservation',
    });
    for (const [id, target] of Object.entries(graph.targets)) {
      if (target.declaration) {
        const { flow } = await settled(() =>
          service.getValidationFlow(sessionId, FILE, {
            declarationName: target.declaration!.name,
            occurrence: target.declaration!.occurrence,
            version: 1,
          }),
        );
        expect(flow.declaration.range, id).toEqual(graph.nodes.find((n) => n.id === id)!.range);
      }
    }
  }, 60_000);

  it('attributes constructors and projections to their type', async () => {
    const file = 'Phase0Demo/ProgressiveExamples.lean';
    await service.openDocument(
      sessionId,
      file,
      [
        'namespace N',
        'structure P where',
        '  x : Nat',
        'inductive T | leaf | node (p : P)',
        'def make : T := .node { x := 1 }',
        'theorem px (p : P) : p.x = p.x := rfl',
        'mutual',
        'def ev : Nat → Bool',
        '  | 0 => true',
        '  | n + 1 => od n',
        'def od : Nat → Bool',
        '  | 0 => false',
        '  | n + 1 => ev n',
        'end',
        'theorem evz : ev 0 = true := by simp [ev]',
        'end N',
      ].join('\n'),
    );
    const { graph } = await settled(() => service.getFileGraph(sessionId, file, 1));
    const edges = edgesOf(graph);
    for (const edge of [
      ['N.T', 'N.P', ['N.P']],
      ['N.make', 'N.T', ['N.T', 'N.T.node']],
      ['N.make', 'N.P', ['N.P.mk']],
      ['N.px', 'N.P', ['N.P', 'N.P.x']],
    ]) {
      expect(edges).toContainEqual(edge);
    }
    expect(edges.some(([from, to]) => from === 'N.evz' && to === 'N.ev')).toBe(true);
    // The compiled terms of ev and od go through a fixpoint: their calls are read in the source.
    const calls = graph.edges.filter(
      (edge) => edge.kind === 'dependency' && edge.relation === 'called-in-source',
    );
    const label = (id: string) => graph.nodes.find((node) => node.id === id)!.label;
    expect(calls.map((edge) => [label(edge.from), label(edge.to)]).sort()).toEqual([
      ['N.ev', 'N.od'],
      ['N.od', 'N.ev'],
    ]);
    expect(graph.nodes.map((node) => node.label)).toContain('N.od');
    expect(graph.limitations).toContain('declarations-outside-outline');
    expect(graph.nodes.every((node) => node.status === 'validated')).toBe(true);
  }, 60_000);

  it('refuses a file map for another version or path, and cancels cleanly', async () => {
    await expect(service.getFileGraph(sessionId, FILE, 9)).rejects.toMatchObject({
      code: 'STALE_DOCUMENT',
    });
    await expect(service.getFileGraph(sessionId, '../out.lean', 1)).rejects.toThrow();
    await expect(service.getProjectGraph('unknown')).rejects.toMatchObject({
      code: 'SESSION_NOT_FOUND',
    });
    const controller = new AbortController();
    const known = temporary();
    const cancelled = service.getProjectGraph(sessionId, controller.signal);
    const outcome = expect(cancelled).rejects.toMatchObject({ code: 'ANALYSIS_CANCELLED' });
    await started(known);
    controller.abort();
    await outcome;
    expect(temporary()).toEqual(known);
  }, 60_000);
});

describe.skipIf(!env.lean.installed)('Validation stages with the real Lean 4', () => {
  const FILE = 'Phase0Demo/Stages.lean';
  const TEXT = [
    'import Lean',
    'theorem good (a b : Nat) : a + b = b + a := by exact Nat.add_comm a b',
    'theorem syntaxError (a : Nat) : a = a := by',
    '  exact (rfl',
    'theorem unknownName (a : Nat) : a = a := by exact doesNotExist a',
    'theorem typeError (a : Nat) : a = a + 1 := Nat.add_comm a 1',
    'theorem badStatement (a : Nat) : a = "x" := rfl',
    'theorem hole (a : Nat) : a = a + 0 := by sorry',
    'theorem viaHole (a : Nat) : a = a + 0 := hole a',
    'set_option debug.skipKernelTC true in',
    'open Lean in',
    'run_cmd Elab.Command.liftCoreM <| addDecl <| .thmDecl {',
    '  name := `fake, levelParams := [], type := mkConst ``False, value := mkConst ``True.intro }',
    'theorem viaFake : 1 = 2 := fake.elim',
    'theorem afterFake : 1 = 2 := viaFake',
    'theorem compiled : 2 ^ 10 = 1024 := by native_decide',
    'inductive Tree | leaf | node (children : List Tree)',
    'theorem leaf : Tree.leaf = Tree.leaf := rfl',
    'theorem simpUnknown (a : Nat) : a = a := by simp [nopeLemma]',
    'axiom assumed : 1 = 3',
    'theorem before : True := trivial )',
    'theorem after : True := trivial',
  ].join('\n');
  let root: string;
  let project: string;
  let service: LocalLeanBridgeService;
  let sessionId: string;
  let marksNames: boolean;

  beforeAll(async () => {
    ({ root, project } = copyDemo());
    fs.writeFileSync(path.join(project, FILE), TEXT);
    service = new LocalLeanBridgeService({ config: configFor(root), demoProjectPath: project });
    sessionId = (await service.startSession(project)).id;
    await service.openDocument(sessionId, FILE);
    const version = execFileSync(env.lean.path!, ['--version'], { cwd: project }).toString();
    // Errors about unknown names are marked by the recent versions only.
    marksNames = Number(/version 4\.(\d+)/.exec(version)![1]) >= 30;
  }, 120_000);

  afterAll(async () => {
    await service?.shutdownAll();
    fs.rmSync(root, { recursive: true, force: true });
  });

  async function settled<T>(run: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await run();
      } catch (err) {
        if ((err as { code?: string }).code !== 'ELABORATION_PENDING' || attempt > 60) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }
  const query = (declarationName: string) => ({ declarationName, occurrence: 0, version: 1 });
  const analyse = async (name: string) =>
    (await settled(() => service.getValidationFlowWithDependencies(sessionId, FILE, query(name))))
      .flow;
  const stages = (flow: ValidationFlow) =>
    Object.fromEntries(flow.stages.map((s) => [s.id, `${s.outcome}/${s.reason}`]));
  const stage = (flow: ValidationFlow, id: FlowStageId) => flow.stages.find((s) => s.id === id)!;

  it('confirms every stage of a sound proof, once it was analysed', async () => {
    const flow = await analyse('good');
    expect(flow.stages.map((s) => s.outcome)).toEqual(Array(7).fill('confirmed'));
    const { flow: before } = await service.getValidationFlow(sessionId, FILE, query('good'));
    expect(stages(before)).toMatchObject({
      parsing: 'confirmed/no-error-reported',
      term: 'not-observable/needs-analysis',
      kernel: 'not-observable/needs-analysis',
    });
  }, 120_000);

  it('tells which stage an error comes from, with the message and place of Lean', async () => {
    const syntax = await analyse('syntaxError');
    expect(stages(syntax)).toMatchObject({
      parsing: 'failed/syntax-errors',
      elaboration: 'not-observable/partial-syntax',
      term: 'failed/term-with-hole',
      kernel: 'not-applicable/incomplete-proof',
    });
    expect(stage(syntax, 'parsing').messages[0]).toMatchObject({
      position: { line: 3, character: 12 },
      text: expect.stringContaining("unexpected token 'theorem'"),
    });
    const types = await analyse('typeError');
    expect(stages(types)).toMatchObject({
      parsing: 'confirmed/parsed',
      elaboration: 'failed/elaboration-errors',
    });
    expect(stage(types, 'elaboration').messages[0]!.position!.line).toBe(5);
    expect(stages(await analyse('badStatement'))).toMatchObject({
      elaboration: 'failed/elaboration-errors',
      term: 'not-applicable/no-term-after-error',
      kernel: 'not-applicable/no-term-after-error',
    });
  }, 120_000);

  it('identifies an unknown name exactly when this Lean version marks it', async () => {
    const flow = await analyse('unknownName');
    expect(stages(flow)).toMatchObject(
      marksNames
        ? {
            resolution: 'failed/unknown-names',
            elaboration: 'failed/elaboration-unknown-names',
          }
        : {
            resolution: 'not-observable/names-not-marked',
            elaboration: 'failed/elaboration-errors',
          },
    );
    const messages = stage(flow, marksNames ? 'resolution' : 'elaboration').messages;
    expect(messages[0]!.text).toContain('doesNotExist');
    // An error that nevertheless leaves a complete term.
    expect(stages(await analyse('simpUnknown'))).toMatchObject({
      term: 'confirmed/term-complete',
      kernel: 'confirmed/kernel-accepted',
    });
  }, 120_000);

  it('does not present a proof by "sorry" as checked by the kernel', async () => {
    expect(stages(await analyse('hole'))).toMatchObject({
      elaboration: 'confirmed/elaborated',
      term: 'failed/term-with-hole',
      kernel: 'not-applicable/incomplete-proof',
    });
    expect(stages(await analyse('viaHole'))).toMatchObject({
      term: 'confirmed/term-complete',
      kernel: 'not-applicable/incomplete-proof',
    });
  }, 120_000);

  it('detects a proof resting on a declaration that bypassed the kernel', async () => {
    const { flow: before } = await settled(() =>
      service.getValidationFlow(sessionId, FILE, query('viaFake')),
    );
    expect(stage(before, 'diagnostics').outcome).toBe('confirmed');
    const direct = await analyse('viaFake');
    for (const flow of [direct, await analyse('afterFake')]) {
      expect(rootOf(flow)).toMatchObject({
        status: 'error',
        statusReason: 'kernel-refused-dependency',
      });
      expect(stage(flow, 'kernel')).toMatchObject({
        outcome: 'failed',
        constantName: 'fake',
        messages: [
          { text: expect.stringMatching(/^\(kernel\) declaration type mismatch, 'fake'/) },
        ],
      });
    }
    expect(direct.nodes.find((n) => n.id === 'dependency:fake')!.status).toBe('error');
    const { graph } = await settled(() => service.getFileGraph(sessionId, FILE, 1));
    const status = Object.fromEntries(graph.nodes.map((n) => [n.label, n.status]));
    expect(status).toMatchObject({
      good: 'validated',
      viaFake: 'error',
      afterFake: 'error',
      Tree: 'validated',
      leaf: 'validated',
    });
  }, 120_000);

  it('never accuses a sound proof: compiled code, inductive types, axioms', async () => {
    const compiled = await analyse('compiled');
    expect(['confirmed/kernel-accepted', 'not-observable/kernel-undecided']).toContain(
      stages(compiled).kernel,
    );
    expect(rootOf(compiled).status).toBe('warning');
    expect(stages(await analyse('Tree'))).toMatchObject({
      term: 'not-applicable/no-body',
      kernel: 'confirmed/kernel-accepted',
    });
    expect(stages(await analyse('leaf')).kernel).toBe('confirmed/kernel-accepted');
    expect(stages(await analyse('assumed'))).toMatchObject({
      term: 'not-applicable/no-body',
      kernel: 'not-applicable/no-body',
    });
  }, 120_000);

  it('does not blame a declaration for what is written around it', async () => {
    for (const name of ['before', 'after']) {
      expect(stages(await analyse(name)), name).toMatchObject({
        parsing: 'confirmed/parsed',
        kernel: 'confirmed/kernel-accepted',
      });
    }
  }, 120_000);

  it('reports a header Lean cannot read, with or without a chosen declaration', async () => {
    const headers = {
      missing: 'import Nope.Missing',
      broken: 'import',
      failing: 'import Phase0Demo.Failing',
    };
    fs.writeFileSync(path.join(project, 'Phase0Demo/Failing.lean'), 'theorem no : 1 = 2 := rfl\n');
    for (const [name, header] of Object.entries(headers)) {
      const file = `Phase0Demo/Header_${name}.lean`;
      fs.writeFileSync(path.join(project, file), `${header}\ntheorem a : True := trivial\n`);
      await service.openDocument(sessionId, file);
      await expect(
        settled(() => service.getValidationFlow(sessionId, file, query('a'))),
        name,
      ).rejects.toMatchObject({ code: 'HEADER_FAILED' });
      expect(await service.getDocumentSymbols(sessionId, file), name).toEqual({
        declarations: [],
        headerFailed: true,
      });
      await expect(service.getFileGraph(sessionId, file, 1), name).rejects.toMatchObject({
        code: 'HEADER_FAILED',
      });
    }
  }, 120_000);
});

describe.skipIf(!env.lean.installed || !env.lake.installed)(
  'Kernel check of imported constants and Lake options, with the real Lean 4',
  () => {
    const FILE = 'Phase0Demo/UsesBypass.lean';
    const TEXT = [
      'import Phase0Demo.Bypass',
      'theorem viaImported : False := fake',
      'theorem viaSound : True := sound',
      // An error with autoImplicit = false only: the probe must apply the lakefile's options.
      'theorem implicitName (h : x = x) : True := trivial',
    ].join('\n');
    let root: string;
    let project: string;
    let service: LocalLeanBridgeService;
    let sessionId: string;

    beforeAll(async () => {
      ({ root, project } = copyDemo());
      fs.appendFileSync(
        path.join(project, 'lakefile.toml'),
        'leanOptions = { autoImplicit = false }\n',
      );
      fs.writeFileSync(
        path.join(project, 'Phase0Demo/Bypass.lean'),
        [
          'import Lean',
          'open Lean in',
          'set_option debug.skipKernelTC true in',
          'run_cmd Elab.Command.liftCoreM <| addDecl <| .thmDecl {',
          '  name := `fake, levelParams := [], type := mkConst ``False, value := mkConst ``True.intro }',
          'theorem sound : True := trivial',
        ].join('\n'),
      );
      fs.writeFileSync(path.join(project, FILE), TEXT);
      // The compiled module holds `fake`, which the kernel never saw.
      execFileSync(env.lake.path!, ['build', 'Phase0Demo.Bypass'], { cwd: project });
      service = new LocalLeanBridgeService({ config: configFor(root), demoProjectPath: project });
      sessionId = (await service.startSession(project)).id;
      await service.openDocument(sessionId, FILE);
      await service.openDocument(sessionId, 'Phase0Demo/Bypass.lean');
    }, 300_000);

    afterAll(async () => {
      await service?.shutdownAll();
      fs.rmSync(root, { recursive: true, force: true });
    });

    async function settled<T>(run: () => Promise<T>): Promise<T> {
      for (let attempt = 0; ; attempt += 1) {
        try {
          return await run();
        } catch (err) {
          if ((err as { code?: string }).code !== 'ELABORATION_PENDING' || attempt > 120) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
    }
    const analyse = async (declarationName: string) =>
      (
        await settled(() =>
          service.getValidationFlowWithDependencies(sessionId, FILE, {
            declarationName,
            occurrence: 0,
            version: 1,
          }),
        )
      ).flow;
    const verdictOf = (flow: ValidationFlow) =>
      flow.nodes.find((node): node is ValidationNode => node.kind === 'validation')!;

    it('refuses a proof resting on an imported declaration that bypassed the kernel', async () => {
      const flow = await analyse('viaImported');
      expect(verdictOf(flow)).toMatchObject({
        status: 'error',
        statusReason: 'kernel-refused-dependency',
      });
      expect(flow.stages.find((s) => s.id === 'kernel')).toMatchObject({
        outcome: 'failed',
        constantName: 'fake',
      });
      // Same Lean, same options as the session: the run's answer stands.
      expect(flow.limitations).not.toContain('environment-not-equivalent');
      expect(flow.limitations).not.toContain('environment-unknown');
    }, 120_000);

    it('confirms a sound imported proof, and says libraries were taken as compiled', async () => {
      const flow = await analyse('viaSound');
      expect(verdictOf(flow).status).toBe('validated');
      expect(flow.stages.find((s) => s.id === 'kernel')).toMatchObject({
        outcome: 'confirmed',
        reason: 'kernel-accepted',
      });
      expect(flow.limitations).toContain('kernel-libraries-trusted');
    }, 120_000);

    it('applies the lakefile options, so both runs report the same errors', async () => {
      const flow = await analyse('implicitName');
      expect(verdictOf(flow).status).toBe('error');
    }, 120_000);

    it('marks the declarations of a file map that use the bypassed constant', async () => {
      const { graph } = await settled(() => service.getFileGraph(sessionId, FILE, 1));
      const node = (label: string) => graph.nodes.find((n) => n.label === label)!;
      expect(node('viaImported')).toMatchObject({
        status: 'error',
        statusReason: 'kernel-refused-dependency',
      });
      expect(node('viaSound').status).toBe('validated');
    }, 120_000);

    it('confirms nothing once an import or the lakefile changed since Lean opened the file', async () => {
      const bypass = path.join(project, 'Phase0Demo/Bypass.lean');
      fs.appendFileSync(bypass, '\n-- edited outside the session\n');
      let flow = await analyse('viaSound');
      expect(flow.limitations).toEqual(
        expect.arrayContaining(['project-changed-since-open', 'environment-not-equivalent']),
      );
      expect(flow.stages.find((s) => s.id === 'kernel')!.outcome).not.toBe('confirmed');

      // Reopened, Lean reads its imports again: the run's answer stands again.
      await service.openDocument(sessionId, FILE);
      flow = (
        await settled(() =>
          service.getValidationFlowWithDependencies(sessionId, FILE, {
            declarationName: 'viaSound',
            occurrence: 0,
            version: 2,
          }),
        )
      ).flow;
      expect(flow.limitations).not.toContain('project-changed-since-open');
      expect(flow.stages.find((s) => s.id === 'kernel')).toMatchObject({ outcome: 'confirmed' });

      fs.appendFileSync(path.join(project, 'lakefile.toml'), '# edited\n');
      flow = (
        await settled(() =>
          service.getValidationFlowWithDependencies(sessionId, FILE, {
            declarationName: 'viaSound',
            occurrence: 0,
            version: 2,
          }),
        )
      ).flow;
      expect(flow.limitations).toContain('project-changed-since-open');
    }, 240_000);

    it('reports a refused constant that has no place in its own file', async () => {
      const { graph } = await settled(() =>
        service.getFileGraph(sessionId, 'Phase0Demo/Bypass.lean', 1),
      );
      expect(graph.limitations).toContain('kernel-refused-unlocated');
    }, 120_000);
  },
);

describe.skipIf(!env.lean.installed)('Special cases of Lean 4, with the real Lean 4', () => {
  const FILE = 'Phase0Demo/Cases.lean';
  const TEXT = [
    'theorem withCase (p q : Prop) (hp : p) (hq : q) : p ∧ q := by',
    '  constructor',
    '  case left => exact hp',
    '  case right => exact hq',
    'theorem withRepeat (p : Prop) (hp : p) : p ∧ p ∧ p := by',
    '  repeat (first | exact hp | constructor)',
    'theorem compiled : 2 ^ 10 = 1024 := by native_decide',
    'theorem term (a : Nat) : a + 0 = a := Nat.add_zero a',
  ].join('\n');
  let root: string;
  let project: string;
  let service: LocalLeanBridgeService;
  let sessionId: string;

  beforeAll(async () => {
    ({ root, project } = copyDemo());
    fs.writeFileSync(path.join(project, FILE), TEXT);
    service = new LocalLeanBridgeService({ config: configFor(root), demoProjectPath: project });
    sessionId = (await service.startSession(project)).id;
    await service.openDocument(sessionId, FILE);
  }, 120_000);

  afterAll(async () => {
    await service?.shutdownAll();
    fs.rmSync(root, { recursive: true, force: true });
  });

  const analyse = async (declarationName: string) => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return (
          await service.getValidationFlowWithDependencies(sessionId, FILE, {
            declarationName,
            occurrence: 0,
            version: 1,
          })
        ).flow;
      } catch (err) {
        if ((err as { code?: string }).code !== 'ELABORATION_PENDING' || attempt > 120) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  };
  const labels = (flow: ValidationFlow) =>
    flow.nodes.filter((node) => node.kind === 'step').map((node) => node.label);
  const verdictOf = (flow: ValidationFlow) =>
    flow.nodes.find((node): node is ValidationNode => node.kind === 'validation')!;
  const kernel = (flow: ValidationFlow) => flow.stages.find((s) => s.id === 'kernel')!;

  it('shows the steps inside "case", the case itself being structure', async () => {
    const flow = await analyse('withCase');
    expect(labels(flow)).toEqual(['constructor', 'exact hp', 'exact hq']);
    expect(verdictOf(flow).status).toBe('validated');
  }, 60_000);

  it('shows a "repeat" as one step and says its runs are merged', async () => {
    const flow = await analyse('withRepeat');
    expect(labels(flow)).toEqual(['repeat (first | exact hp | constructor)']);
    expect(flow.limitations).toContain('iterations-merged');
    expect(verdictOf(flow).status).toBe('validated');
  }, 60_000);

  it('does not present native_decide as a proof checked by the kernel alone', async () => {
    const flow = await analyse('compiled');
    expect(verdictOf(flow)).toMatchObject({
      status: 'warning',
      statusReason: 'non-standard-axioms',
    });
    expect((verdictOf(flow).axioms ?? []).map((axiom) => axiom.name)).toContain(
      'Lean.ofReduceBool',
    );
    expect(kernel(flow).outcome).not.toBe('confirmed');
  }, 60_000);

  it('invents no step for a proof by term', async () => {
    const flow = await analyse('term');
    expect(labels(flow)).toEqual([]);
    expect(flow.limitations).toContain('term-proof');
    expect(kernel(flow)).toMatchObject({ outcome: 'confirmed', reason: 'kernel-accepted' });
  }, 60_000);
});
