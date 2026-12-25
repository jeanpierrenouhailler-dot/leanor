import { describe, expect, it } from 'vitest';
import {
  attachAnalysis,
  attachDependencies,
  buildValidationFlow,
  initialCollapsedDependencies,
  markFlowStale,
  type DependencyObservation,
  type Diagnostic,
  type ObservedDependency,
  type ValidationNode,
} from '@lvl/proof-model';
import { parseProbeResult } from '../../services/lean-bridge/src/dependencyAnalysis';

const TEXT = 'theorem before : 1 = 2 := by rfl\ntheorem t : 1 = 1 := by\n  rfl';
const range = (line: number, from: number, to: number) => ({
  start: { line, character: from },
  end: { line, character: to },
});
const problem = (severity: Diagnostic['severity'], line: number, message: string): Diagnostic => ({
  id: `${severity}-${line}`,
  documentUri: 'file:///A.lean',
  documentVersion: 1,
  range: range(line, 2, 5),
  severity,
  message,
  source: 'Lean 4',
  origin: 'lean-lsp',
  code: null,
  receivedAt: '2026-01-01T00:00:00.000Z',
});

const flowWith = (diagnostics: Diagnostic[] = []) =>
  buildValidationFlow({
    documentUri: 'file:///A.lean',
    relativePath: 'A.lean',
    documentVersion: 1,
    documentText: TEXT,
    declaration: {
      id: 't',
      name: 't',
      kind: 'theorem',
      keyword: 'theorem',
      detail: null,
      range: { start: { line: 1, character: 0 }, end: { line: 2, character: 5 } },
      selectionRange: range(1, 8, 9),
      origin: 'lean-lsp',
    },
    occurrence: 0,
    signatureText: 't : 1 = 1',
    containsSorryToken: false,
    blocks: [],
    tactics: [],
    goalsAvailable: true,
    truncated: false,
    diagnostics,
    elaboration: 'complete',
    capturedAt: '2026-01-01T00:00:00.000Z',
  });

const dependency = (
  name: string,
  change: Partial<ObservedDependency> = {},
): ObservedDependency => ({
  name,
  kind: 'theorem',
  module: 'Init.Core',
  inStatement: false,
  inProof: true,
  usesSorry: false,
  refused: false,
  range: null,
  signature: null,
  ...change,
});
const observe = (change: Partial<DependencyObservation> = {}): DependencyObservation => ({
  leanVersion: '4.0.0',
  name: 't',
  kind: 'theorem',
  hasValue: true,
  incomplete: false,
  kernel: { verdict: 'accepted' },
  axioms: [],
  dependencyCount: change.dependencies?.length ?? 0,
  dependencies: [],
  capturedAt: '2026-01-01T00:00:01.000Z',
  ...change,
});
const attach = (observation: DependencyObservation, diagnostics: Diagnostic[] = []) =>
  attachDependencies(flowWith(diagnostics), observation, TEXT);
const root = (flow: ReturnType<typeof attach>) => flow.nodes[0]!;
const verdict = (flow: ReturnType<typeof attach>) =>
  flow.nodes.find((node): node is ValidationNode => node.kind === 'validation')!;
const outcome = (flow: ReturnType<typeof attach>, id: string) =>
  verdict(flow).checks.find((check) => check.id === id)!.outcome;

describe('attachDependencies', () => {
  it('keeps an accepted theorem validated and confirms its axioms', () => {
    const flow = attach(observe({ axioms: ['propext', 'Classical.choice', 'Quot.sound'] }));
    expect(root(flow)).toMatchObject({ status: 'validated', statusReason: 'accepted-by-lean' });
    expect(outcome(flow, 'transitive-axioms')).toBe('confirmed');
    expect(outcome(flow, 'proof-term')).toBe('confirmed');
    expect(outcome(flow, 'kernel')).toBe('confirmed');
  });

  it('turns the verdict into an error when the kernel refuses, and only then', () => {
    const kernel = { verdict: 'refused' as const, constant: 'fake', text: '(kernel) mismatch' };
    const flow = attach(
      observe({ kernel, dependencies: [dependency('fake', { module: null, refused: true })] }),
    );
    expect(root(flow)).toMatchObject({
      status: 'error',
      statusReason: 'kernel-refused-dependency',
    });
    expect(verdict(flow).status).toBe('error');
    expect(outcome(flow, 'kernel')).toBe('failed');
    expect(flow.nodes.find((node) => node.label === 'fake')).toMatchObject({
      status: 'error',
      statusReason: 'dependency-refused-by-kernel',
    });
    expect(flow.nodes.some((node) => node.status === 'validated')).toBe(false);
    expect(root(attach(observe({ kernel: { ...kernel, constant: 't' } }))).statusReason).toBe(
      'kernel-refused',
    );
    // Even next to a "sorry", which would only be a warning.
    expect(root(attach(observe({ kernel, axioms: ['sorryAx'] }))).status).toBe('error');
    const undecided = attach(observe({ kernel: { verdict: 'unknown' } }));
    expect(root(undecided).status).toBe('validated');
    expect(outcome(undecided, 'kernel')).toBe('not-observable');
  });

  it('gives the stages even when Lean keeps no constant', () => {
    const before = flowWith();
    const command = { marksUnknownNames: true, parse: [], elaboration: [] };
    const flow = attachAnalysis(before, { command, observation: null }, TEXT);
    expect(flow.nodes).toBe(before.nodes);
    expect(flow.dependencies).toBeUndefined();
    expect(flow.stages.find((stage) => stage.id === 'elaboration')!.reason).toBe('elaborated');
    expect(flow.stages.find((stage) => stage.id === 'kernel')!.reason).toBe('no-constant');
    const complete = attachAnalysis(before, { command, observation: observe() }, TEXT);
    expect(complete.dependencies).toBeDefined();
    expect(complete.stages.every((stage) => stage.outcome === 'confirmed')).toBe(true);
  });

  it('withdraws the acceptance when a dependency relies on sorry', () => {
    const flow = attach(
      observe({
        axioms: ['sorryAx'],
        dependencies: [dependency('hole', { module: 'Lib.Base', usesSorry: true })],
      }),
    );
    expect(root(flow)).toMatchObject({ status: 'warning', statusReason: 'sorry-in-dependency' });
    expect(verdict(flow).status).toBe('warning');
    expect(flow.edges.find((edge) => edge.to === 'validation')!.status).toBe('warning');
    expect(outcome(flow, 'transitive-axioms')).toBe('failed');
    // Its own term is complete; what it relies on is not.
    expect(outcome(flow, 'proof-term')).toBe('confirmed');
    expect(outcome(flow, 'kernel')).toBe('not-applicable');
    expect(flow.nodes.find((node) => node.kind === 'library')!.status).toBe('warning');
    expect(flow.nodes.some((node) => node.status === 'validated')).toBe(false);
  });

  it('settles the doubt left by earlier problems, in both directions', () => {
    const earlier = [problem('error', 0, 'failed')];
    expect(root(attach(observe(), earlier))).toMatchObject({
      status: 'validated',
      statusReason: 'accepted-despite-neighbours',
    });
    expect(root(attach(observe({ axioms: ['sorryAx'] }), earlier)).statusReason).toBe(
      'sorry-in-dependency',
    );
  });

  it('never softens an error of the declaration itself', () => {
    const flow = attach(observe(), [problem('error', 2, 'failed')]);
    expect(root(flow)).toMatchObject({ status: 'error', statusReason: 'errors-in-declaration' });
  });

  it('does not present an added axiom as validated', () => {
    const flow = attach(
      observe({
        axioms: ['magic'],
        dependencies: [
          dependency('magic', { kind: 'axiom' }),
          dependency('propext', { kind: 'axiom' }),
        ],
      }),
    );
    expect(root(flow).statusReason).toBe('non-standard-axioms');
    const status = (name: string) =>
      flow.nodes.find((node) => node.id === `dependency:${name}`)!.status;
    expect(status('magic')).toBe('warning');
    expect(status('propext')).toBe('not-applicable');
  });

  it('groups by file, library and module without mixing statement and proof', () => {
    const flow = attach(
      observe({
        dependencies: [
          dependency('before', { module: null, range: range(0, 0, 32) }),
          dependency('Eq', { module: 'Init.Prelude', inStatement: true, inProof: false }),
          dependency('Nat.add', { module: 'Init.Data.Nat' }),
          dependency('Both', { module: 'Mathlib.Logic', inStatement: true }),
        ],
      }),
    );
    const relation = (to: string) => flow.edges.find((edge) => edge.to === to)!.label;
    expect(relation('dependencies:file')).toBe('used-in-proof');
    expect(relation('dependencies:library:Init')).toBe('used-in-both');
    expect(flow.nodes.find((node) => node.id === 'dependency:Eq')).toMatchObject({
      dependency: { inStatement: true, inProof: false },
    });
    expect(flow.nodes.find((node) => node.id === 'dependency:before')).toMatchObject({
      filePath: 'A.lean',
      code: 'theorem before : 1 = 2 := by rfl',
    });
    const ids = new Set(flow.nodes.map((node) => node.id));
    expect(ids.size).toBe(flow.nodes.length);
    expect(new Set(flow.edges.map((edge) => edge.id)).size).toBe(flow.edges.length);
    expect(flow.edges.every((edge) => ids.has(edge.from) && ids.has(edge.to))).toBe(true);
    expect(initialCollapsedDependencies(flow)).toHaveLength(5);
  });

  it('states what it could not determine', () => {
    const flow = attach(
      observe({
        axioms: ['sorryAx'],
        dependencyCount: 900,
        dependencies: [dependency('late', { usesSorry: null })],
      }),
    );
    expect(flow.limitations).toEqual(
      expect.arrayContaining(['dependencies-truncated', 'sorry-origin-unknown']),
    );
    expect(flow.nodes.find((node) => node.id === 'dependency:late')!.status).toBe('unverified');
  });

  it('loses every confirmation once the document changed', () => {
    const stale = markFlowStale(attach(observe({ dependencies: [dependency('a')] })));
    expect(stale.nodes.some((node) => node.status === 'validated')).toBe(false);
    expect(outcome(stale, 'transitive-axioms')).toBe('pending');
  });
});

describe('parseProbeResult', () => {
  it('accepts a declaration unknown to Lean', () => {
    expect(parseProbeResult('{"lean":"4","errorLines":[3],"target":null,"command":null}')).toEqual({
      run: { leanVersion: '4', appliedOptions: [] },
      errorLines: [3],
      command: null,
      observation: null,
    });
  });

  const target = {
    name: 't',
    kind: 'theorem',
    hasValue: true,
    axioms: [],
    dependencies: [],
    dependencyCount: 0,
    kernel: { verdict: 'accepted' },
  };
  const command = { marksUnknownNames: true, parse: [], elaboration: [] };
  const written = (change: object) =>
    JSON.stringify({ lean: '4', errorLines: [], target, command, ...change });

  it('never reads an unexpected answer as an acceptance of the kernel', () => {
    expect(parseProbeResult(written({})).observation!.kernel).toEqual({ verdict: 'accepted' });
    const bad = { line: 1, character: 'x', text: 'no' };
    for (const change of [
      { target: { ...target, kernel: undefined } },
      { target: { ...target, kernel: { verdict: 'ok' } } },
      { target: { ...target, kernel: { verdict: 'refused' } } },
      { target: { ...target, name: null } },
      { command: undefined },
      { command: { ...command, parse: null } },
      { command: { ...command, elaboration: [bad] } },
    ]) {
      expect(() => parseProbeResult(written(change)), JSON.stringify(change)).toThrow();
    }
  });

  it('rejects malformed results instead of reading them as "no axiom"', () => {
    for (const text of [
      '',
      '[]',
      '{"errorLines":[]}',
      '{"errorLines":[],"target":{"dependencies":[]}}',
      '{"errorLines":[],"target":{"dependencies":[],"axioms":[1]}}',
      '{"errorLines":[],"target":{"dependencies":[{}],"axioms":[]}}',
    ]) {
      expect(() => parseProbeResult(text), text).toThrow();
    }
  });
});
