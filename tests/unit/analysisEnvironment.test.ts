import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  attachAnalysis,
  buildFileGraph,
  buildValidationFlow,
  describeEnvironment,
  type AnalysisEnvironment,
  type DependencyObservation,
  type FileObservation,
  type KernelScope,
  type ValidationNode,
} from '@lvl/proof-model';
import {
  parseFileAnalysis,
  parseKernelScope,
  parseLakeSetup,
  parseProbeResult,
  readLakeOptions,
} from '../../services/lean-bridge/src/dependencyAnalysis';

const SESSION = 'Lean (version 4.14.0, x86_64-unknown-linux-gnu, commit 410fab72, Release)';
const environment = (change: Partial<Parameters<typeof describeEnvironment>[0]> = {}) =>
  describeEnvironment({
    sessionLeanVersion: SESSION,
    probeLeanVersion: '4.14.0',
    lakeOptions: [{ name: 'autoImplicit', value: false }],
    appliedOptions: ['autoImplicit'],
    ...change,
  });

describe('environment of the second run', () => {
  it('is equivalent with the same Lean and every Lake option applied', () => {
    expect(environment()).toMatchObject({ status: 'equivalent', differences: [] });
    expect(environment({ lakeOptions: [], appliedOptions: [] }).status).toBe('equivalent');
  });

  it('is different with another Lean or a Lake option left out', () => {
    expect(environment({ probeLeanVersion: '4.15.0' })).toMatchObject({
      status: 'different',
      differences: ['lean-version'],
    });
    expect(environment({ appliedOptions: [] })).toMatchObject({
      status: 'different',
      differences: ['options-not-applied'],
    });
  });

  it('is unknown rather than equivalent when something could not be read', () => {
    expect(environment({ lakeOptions: null })).toMatchObject({
      status: 'unknown',
      differences: ['options-unread'],
    });
    expect(environment({ sessionLeanVersion: null }).status).toBe('unknown');
  });

  it('is different once a source or the configuration changed since Lean opened the file', () => {
    expect(environment({ changedSinceOpen: ['P/Low.lean'] })).toMatchObject({
      status: 'different',
      differences: ['sources-changed'],
    });
    expect(environment({ changedSinceOpen: ['lakefile.toml'] }).differences).toEqual([
      'project-config-changed',
    ]);
    expect(environment({ changedSinceOpen: [] }).status).toBe('equivalent');
  });

  it('notices a lakefile that turns the kernel check off', () => {
    const skip = [{ name: 'debug.skipKernelTC', value: true }];
    expect(
      environment({ lakeOptions: skip, appliedOptions: ['debug.skipKernelTC'] }),
    ).toMatchObject({ status: 'equivalent', kernelSkippedByLake: true });
    expect(environment().kernelSkippedByLake).toBe(false);
  });
});

describe('answers of Lake and of the probe', () => {
  it('reads the options of lake setup-file, before and since Lake 5', () => {
    expect(
      parseLakeSetup('{"setupOptions":{"autoImplicit":false},"paths":{"srcPath":["."]}}'),
    ).toEqual([{ name: 'autoImplicit', value: false }]);
    expect(
      parseLakeSetup(
        'info: building\n{"dynlibs":[],"name":"P.Top","options":{"maxHeartbeats":400000,"x":{"y":1}}}',
      ),
    ).toEqual([{ name: 'maxHeartbeats', value: 400000 }]);
    expect(parseLakeSetup('{"paths":{}}')).toEqual([]);
  });

  it('reads the whole answer of Lake, megabytes long with Mathlib', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-lake-'));
    try {
      // A stand-in for lake: one JSON line of 3 MB, as Lake 5 writes for Mathlib.
      const lake = path.join(dir, 'lake');
      const imports = JSON.stringify(
        Object.fromEntries(
          Array.from({ length: 60000 }, (_, i) => [
            `Mathlib.M${i}`,
            [`/x/.lake/packages/mathlib/M${i}.olean`],
          ]),
        ),
      );
      fs.writeFileSync(
        path.join(dir, 'answer.json'),
        `{"importArts":${imports},"options":{"autoImplicit":false}}\n`,
      );
      fs.writeFileSync(lake, `#!/bin/sh\ncat "${path.join(dir, 'answer.json')}"\n`, {
        mode: 0o755,
      });
      expect(fs.statSync(path.join(dir, 'answer.json')).size).toBeGreaterThan(3_000_000);
      const options = await readLakeOptions({
        projectRoot: dir,
        lakeExecutable: lake,
        file: path.join(dir, 'A.lean'),
        timeoutMs: 10000,
        signal: new AbortController().signal,
      });
      expect(options).toEqual([{ name: 'autoImplicit', value: false }]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('never reads an unclear answer of Lake as "no option"', () => {
    for (const text of ['', 'error: unknown command', '{"options":[1]}', '{oops']) {
      expect(parseLakeSetup(text), text).toBeNull();
    }
  });

  it('reads the reach of the kernel check, and nothing from older probes', () => {
    expect(parseKernelScope(undefined)).toBeNull();
    expect(
      parseKernelScope({
        projectBuild: true,
        projectChecked: 3,
        projectNotChecked: ['Tree'],
        projectNotCheckedCount: 1,
        undecided: [],
        undecidedCount: -2,
        libraryConstants: 40,
      }),
    ).toEqual({
      projectBuild: true,
      projectChecked: 3,
      projectNotChecked: ['Tree'],
      projectNotCheckedCount: 1,
      undecided: [],
      undecidedCount: 0,
      libraryConstants: 40,
    });
  });

  it('keeps the options the probe applied and the constants it refuses out of place', () => {
    const declaration = parseProbeResult(
      '{"lean":"4.14.0","options":["autoImplicit"],"errorLines":[],"target":null,"command":null}',
    );
    expect(declaration.run).toEqual({ leanVersion: '4.14.0', appliedOptions: ['autoImplicit'] });
    const file = parseFileAnalysis(
      JSON.stringify({
        lean: '4.14.0',
        errorLines: [],
        constants: [],
        imported: [],
        hiddenRefusals: [{ constant: 'bad', text: '(kernel) declaration type mismatch' }, {}],
      }),
      [],
    );
    expect(file.observation.hiddenRefusals).toEqual([
      { constant: 'bad', text: '(kernel) declaration type mismatch' },
    ]);
  });
});

const TEXT = 'theorem t : 1 = 1 := by\n  rfl';
const range = (line: number, from: number, to: number) => ({
  start: { line, character: from },
  end: { line, character: to },
});
const flowOf = (text = TEXT) =>
  buildValidationFlow({
    documentUri: 'file:///A.lean',
    relativePath: 'A.lean',
    documentVersion: 1,
    documentText: text,
    declaration: {
      id: 't',
      name: 't',
      kind: 'theorem',
      keyword: 'theorem',
      detail: null,
      range: { start: { line: 0, character: 0 }, end: { line: 1, character: 5 } },
      selectionRange: range(0, 8, 9),
      origin: 'lean-lsp',
    },
    occurrence: 0,
    signatureText: 't : 1 = 1',
    containsSorryToken: false,
    blocks: [],
    tactics: [],
    goalsAvailable: true,
    truncated: false,
    diagnostics: [],
    elaboration: 'complete',
    capturedAt: '2026-01-01T00:00:00.000Z',
  });
const scope: KernelScope = {
  projectBuild: true,
  projectChecked: 2,
  projectNotChecked: [],
  projectNotCheckedCount: 0,
  undecided: [],
  undecidedCount: 0,
  libraryConstants: 12,
};
const observe = (change: Partial<DependencyObservation> = {}): DependencyObservation => ({
  leanVersion: '4.14.0',
  name: 't',
  kind: 'theorem',
  hasValue: true,
  incomplete: false,
  kernel: { verdict: 'accepted' },
  axioms: [],
  dependencyCount: 0,
  dependencies: [],
  capturedAt: '2026-01-01T00:00:00.000Z',
  kernelScope: scope,
  environment: environment(),
  ...change,
});
const analysed = (observation: DependencyObservation, text = TEXT) =>
  attachAnalysis(
    flowOf(text),
    { command: { marksUnknownNames: true, parse: [], elaboration: [] }, observation },
    text,
  );
const verdict = (flow: ReturnType<typeof analysed>) =>
  flow.nodes.find((node): node is ValidationNode => node.kind === 'validation')!;
const kernelStage = (flow: ReturnType<typeof analysed>) =>
  flow.stages.find((stage) => stage.id === 'kernel')!;

describe('verdicts that rest on the second run', () => {
  it('confirms the kernel only in the session’s environment, and says what it took on trust', () => {
    const flow = analysed(observe());
    expect(kernelStage(flow)).toMatchObject({ outcome: 'confirmed', reason: 'kernel-accepted' });
    expect(verdict(flow).status).toBe('validated');
    expect(flow.limitations).toContain('kernel-libraries-trusted');
    expect(flow.limitations).not.toContain('environment-not-equivalent');
  });

  it('presents nothing as confirmed by a run in another environment', () => {
    for (const [env, limitation] of [
      [environment({ probeLeanVersion: '4.15.0' }), 'environment-not-equivalent'],
      [environment({ lakeOptions: null }), 'environment-unknown'],
    ] as Array<[AnalysisEnvironment, string]>) {
      const flow = analysed(observe({ environment: env }));
      expect(kernelStage(flow)).toMatchObject({
        outcome: 'not-observable',
        reason: 'kernel-undecided',
      });
      expect(flow.limitations).toContain(limitation);
    }
  });

  it('keeps a refusal of the kernel, even from another environment', () => {
    const refused = { verdict: 'refused' as const, constant: 'bad', text: '(kernel) mismatch' };
    const flow = analysed(
      observe({ kernel: refused, environment: environment({ probeLeanVersion: '4.15.0' }) }),
    );
    expect(verdict(flow)).toMatchObject({
      status: 'error',
      statusReason: 'kernel-refused-dependency',
    });
  });

  it('does not validate an undecided kernel check where it may be turned off', () => {
    const text = 'set_option debug.skipKernelTC true in\n' + TEXT;
    expect(verdict(analysed(observe({ kernel: { verdict: 'unknown' } }))).status).toBe('validated');
    expect(verdict(analysed(observe({ kernel: { verdict: 'unknown' } }), text))).toMatchObject({
      status: 'unverified',
      statusReason: 'kernel-bypass-undecided',
    });
    const lake = environment({
      lakeOptions: [{ name: 'debug.skipKernelTC', value: true }],
      appliedOptions: ['debug.skipKernelTC'],
    });
    const flow = analysed(observe({ kernel: { verdict: 'unknown' }, environment: lake }));
    expect(verdict(flow).statusReason).toBe('kernel-bypass-undecided');
    expect(flow.limitations).toContain('kernel-skipped-by-lake');
  });

  it('says when imported constants of the project were not all checked again', () => {
    const partial = { ...scope, projectNotChecked: ['Tree'], projectNotCheckedCount: 1 };
    expect(analysed(observe({ kernelScope: partial })).limitations).toContain(
      'kernel-imports-unchecked',
    );
  });
});

describe('file map from the second run', () => {
  const observation = (change: Partial<FileObservation> = {}): FileObservation => ({
    leanVersion: '4.14.0',
    capturedAt: '2026-01-01T00:00:00.000Z',
    constants: [
      {
        name: 't',
        kind: 'theorem',
        position: { line: 0, character: 8 },
        range: { start: { line: 0, character: 0 }, end: { line: 1, character: 5 } },
        statement: { local: [], imported: [] },
        proof: { local: [], imported: [] },
        axioms: [],
        kernel: { verdict: 'accepted' },
      },
    ],
    imported: [],
    kernelScope: scope,
    environment: environment(),
    ...change,
  });
  const graph = (change: Partial<FileObservation> = {}, text = TEXT) =>
    buildFileGraph({
      relativePath: 'A.lean',
      documentVersion: 1,
      documentText: text,
      declarations: [
        {
          id: 't',
          name: 't',
          kind: 'theorem',
          keyword: 'theorem',
          detail: null,
          range: { start: { line: 0, character: 0 }, end: { line: 1, character: 5 } },
          selectionRange: range(0, 8, 9),
          origin: 'lean-lsp',
        },
      ],
      diagnostics: [],
      observation: observation(change),
    });
  const node = (g: ReturnType<typeof graph>) => g.nodes.find((n) => n.label === 't')!;

  it('validates the declaration when the kernel accepts it in the same environment', () => {
    expect(node(graph())).toMatchObject({ status: 'validated' });
  });

  it('counts the declarations shown and the answers of the kernel', () => {
    expect(graph().coverage).toEqual([
      { id: 'declarations-shown', count: 1, total: 1 },
      { id: 'declarations-without-constant', count: 0 },
      { id: 'kernel-accepted', count: 1, total: 1 },
      { id: 'kernel-refused', count: 0, total: 1 },
      { id: 'kernel-undecided', count: 0, total: 1 },
    ]);
    // Outside the session's environment, nothing counts as accepted.
    const other = graph({ environment: environment({ probeLeanVersion: '4.15.0' }) });
    expect(other.coverage).toContainEqual({ id: 'kernel-undecided', count: 1, total: 1 });
  });

  it('withdraws the kernel’s acceptance outside the session’s environment', () => {
    expect(graph().limitations).not.toContain('kernel-undecided');
    const other = graph({ environment: environment({ probeLeanVersion: '4.15.0' }) });
    expect(other.limitations).toEqual(
      expect.arrayContaining(['kernel-undecided', 'environment-not-equivalent']),
    );
  });

  it('reports a refusal out of place and an undecided check where it may be off', () => {
    expect(
      graph({ hiddenRefusals: [{ constant: 'bad', text: 'mismatch' }] }).limitations,
    ).toContain('kernel-refused-unlocated');
    const undecided = observation().constants.map((c) => ({
      ...c,
      kernel: { verdict: 'unknown' as const },
    }));
    expect(
      node(graph({ constants: undecided }, 'set_option debug.skipKernelTC true in\n' + TEXT)),
    ).toMatchObject({ status: 'unverified', statusReason: 'kernel-bypass-undecided' });
  });
});

describe('calls between the members of a mutual block', () => {
  const at = (line: number) => ({
    start: { line, character: 0 },
    end: { line: line + 2, character: 10 },
  });
  const member = (name: string, line: number, sourceCalls: number[], proof: number[] = []) => ({
    name,
    kind: 'def' as const,
    position: { line, character: 4 },
    range: at(line),
    statement: { local: [], imported: [] },
    proof: { local: proof, imported: [] },
    axioms: [],
    kernel: { verdict: 'accepted' as const },
    sourceCalls,
  });
  const graphOf = (constants: FileObservation['constants']) =>
    buildFileGraph({
      relativePath: 'M.lean',
      documentVersion: 1,
      documentText: 'mutual\n'.repeat(12),
      declarations: [],
      diagnostics: [],
      observation: {
        leanVersion: '4.14.0',
        capturedAt: '2026-01-01T00:00:00.000Z',
        constants,
        imported: [],
      },
    });

  it('draws the calls Lean resolved in the source, apart from uses in the terms', () => {
    const graph = graphOf([member('ev', 1, [1]), member('od', 4, [0]), member('z', 8, [], [0])]);
    const relations = graph.edges.map((edge) =>
      edge.kind === 'dependency' ? `${edge.from}>${edge.to}:${edge.relation}` : '',
    );
    expect(relations.sort()).toEqual([
      'constant:ev>constant:od:called-in-source',
      'constant:od>constant:ev:called-in-source',
      'constant:z>constant:ev:used-in-proof',
    ]);
  });

  it('adds no call where the term already shows the use, nor from older probes', () => {
    const shown = graphOf([member('ev', 1, [1], [1]), member('od', 4, [])]);
    expect(shown.edges.map((edge) => edge.kind === 'dependency' && edge.relation)).toEqual([
      'used-in-proof',
    ]);
    const older = graphOf([
      { ...member('ev', 1, []), sourceCalls: undefined },
      member('od', 4, []),
    ]);
    expect(older.edges).toEqual([]);
  });
});
