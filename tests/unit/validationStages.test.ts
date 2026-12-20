import { describe, expect, it } from 'vitest';
import {
  analysedStages,
  headerFailureStages,
  kernelResult,
  serverStages,
  stagesUnderAnalysis,
  staleStages,
  type CommandObservation,
  type Diagnostic,
  type FlowStage,
  type FlowStageId,
  type ObservedError,
  type TermObservation,
} from '@lvl/proof-model';

const diagnostic = (severity: Diagnostic['severity'], message = 'message'): Diagnostic => ({
  id: message,
  documentUri: 'file:///A.lean',
  documentVersion: 1,
  range: { start: { line: 2, character: 4 }, end: { line: 2, character: 8 } },
  severity,
  message,
  source: 'Lean 4',
  origin: 'lean-lsp',
  code: null,
  receivedAt: '2026-01-01T00:00:00.000Z',
});
const server = (change: Partial<Parameters<typeof serverStages>[0]> = {}) =>
  serverStages({
    elaboration: 'complete',
    errors: [],
    warnings: [],
    hasAdjacentError: false,
    isKnown: true,
    ...change,
  });
const summary = (stages: FlowStage[]) =>
  Object.fromEntries(stages.map((stage) => [stage.id, `${stage.outcome}/${stage.reason}`]));
const get = (stages: FlowStage[], id: FlowStageId) => stages.find((stage) => stage.id === id)!;

const error = (text: string, unknownName = false): ObservedError => ({
  position: { line: 2, character: 4 },
  text,
  unknownName,
});
const command = (change: Partial<CommandObservation> = {}): CommandObservation => ({
  marksUnknownNames: true,
  parse: [],
  elaboration: [],
  ...change,
});
const term = (change: Partial<TermObservation> = {}): TermObservation => ({
  name: 't',
  kind: 'theorem',
  hasValue: true,
  incomplete: false,
  reliesOnSorry: false,
  kernel: { verdict: 'accepted' },
  ...change,
});

describe('stages told by the Lean server', () => {
  it('keeps the kernel and the term unobserved, even when nothing is wrong', () => {
    expect(summary(server())).toEqual({
      reading: 'confirmed/imports-loaded',
      parsing: 'confirmed/no-error-reported',
      resolution: 'confirmed/no-error-reported',
      elaboration: 'confirmed/no-error-reported',
      term: 'not-observable/needs-analysis',
      kernel: 'not-observable/needs-analysis',
      diagnostics: 'confirmed/no-error-reported',
    });
  });

  it('does not guess which stage an error comes from, whatever its text', () => {
    const stages = server({ errors: [diagnostic('error', "unexpected token 'theorem'")] });
    for (const id of ['parsing', 'resolution', 'elaboration'] as const) {
      expect(get(stages, id)).toMatchObject({
        outcome: 'not-observable',
        reason: 'origin-needs-analysis',
        messages: [],
        provenance: { category: 'unavailable' },
      });
    }
    expect(get(stages, 'diagnostics')).toMatchObject({
      outcome: 'failed',
      messages: [{ text: "unexpected token 'theorem'", position: { line: 2, character: 4 } }],
    });
  });

  it('confirms nothing next to an error, nor while Lean is working', () => {
    expect(get(server({ hasAdjacentError: true }), 'parsing').outcome).toBe('not-observable');
    expect(get(server({ hasAdjacentError: true }), 'diagnostics').outcome).toBe('confirmed');
    const working = server({ elaboration: 'in-progress' });
    for (const id of ['parsing', 'resolution', 'elaboration', 'diagnostics'] as const) {
      expect(get(working, id)).toMatchObject({ outcome: 'pending', reason: 'elaborating' });
    }
    expect(get(server({ isKnown: false }), 'elaboration').outcome).toBe('not-observable');
  });

  it('stops everything at a header Lean could not read', () => {
    const stages = headerFailureStages([diagnostic('error', 'unknown module')]);
    expect(get(stages, 'reading')).toMatchObject({
      outcome: 'failed',
      messages: [{ text: 'unknown module' }],
    });
    for (const id of ['parsing', 'resolution', 'elaboration', 'term', 'kernel'] as const) {
      expect(get(stages, id)).toMatchObject({
        outcome: 'not-applicable',
        reason: 'stopped-before',
      });
    }
  });
});

describe('stages completed by the analysis', () => {
  const analysed = (c: CommandObservation | null, t: TermObservation | null, from = server()) =>
    analysedStages(from, c, t);

  it('confirms each stage of an accepted proof, the kernel speaking for itself', () => {
    const stages = analysed(command(), term());
    expect(stages.every((stage) => stage.outcome === 'confirmed')).toBe(true);
    expect(get(stages, 'kernel').provenance).toMatchObject({
      category: 'lean-direct',
      sources: ['kernelReplay'],
    });
    expect(get(stages, 'parsing').provenance.category).toBe('lean-computed');
  });

  it('tells a syntax error from an elaboration error', () => {
    const syntax = analysed(
      command({ parse: [error('unexpected token')] }),
      term({ incomplete: true, reliesOnSorry: true }),
    );
    expect(summary(syntax)).toMatchObject({
      parsing: 'failed/syntax-errors',
      resolution: 'not-observable/partial-syntax',
      elaboration: 'not-observable/partial-syntax',
      term: 'failed/term-with-hole',
      kernel: 'not-applicable/incomplete-proof',
    });
    expect(get(syntax, 'parsing').messages).toEqual([
      { position: { line: 2, character: 4 }, text: 'unexpected token', severity: 'error' },
    ]);
    const both = analysed(
      command({ parse: [error('unknown tactic')], elaboration: [error('unsolved goals')] }),
      term({ incomplete: true, reliesOnSorry: true }),
    );
    expect(get(both, 'elaboration')).toMatchObject({
      outcome: 'failed',
      messages: [{ text: 'unsolved goals' }],
    });
  });

  it('recognizes an unknown name only when Lean marks it', () => {
    const marked = analysed(
      command({ elaboration: [error('Unknown identifier `x`', true)] }),
      null,
    );
    expect(summary(marked)).toMatchObject({
      resolution: 'failed/unknown-names',
      elaboration: 'failed/elaboration-unknown-names',
      term: 'not-applicable/no-term-after-error',
      kernel: 'not-applicable/no-term-after-error',
    });
    const unmarked = { elaboration: [error("unknown identifier 'x'")] };
    expect(
      summary(analysed(command({ ...unmarked, marksUnknownNames: false }), null)),
    ).toMatchObject({
      resolution: 'not-observable/names-not-marked',
      elaboration: 'failed/elaboration-errors',
    });
    expect(summary(analysed(command(unmarked), null))).toMatchObject({
      resolution: 'not-observable/names-after-error',
    });
  });

  it('keeps the stages independent: an error may leave a complete term', () => {
    const stages = analysed(
      command({ elaboration: [error('Unknown identifier `lemma`', true)] }),
      term(),
    );
    expect(summary(stages)).toMatchObject({
      resolution: 'failed/unknown-names',
      term: 'confirmed/term-complete',
      kernel: 'confirmed/kernel-accepted',
    });
  });

  it('never passes off a proof by "sorry" as checked by the kernel', () => {
    expect(
      summary(analysed(command(), term({ incomplete: true, reliesOnSorry: true }))),
    ).toMatchObject({
      elaboration: 'confirmed/elaborated',
      term: 'failed/term-with-hole',
      kernel: 'not-applicable/incomplete-proof',
    });
    expect(summary(analysed(command(), term({ reliesOnSorry: true })))).toMatchObject({
      term: 'confirmed/term-complete',
      kernel: 'not-applicable/incomplete-proof',
    });
  });

  it('reports a refusal of the kernel in every case, and nothing when it is undecided', () => {
    const refused = { verdict: 'refused' as const, constant: 'fake', text: '(kernel) mismatch' };
    expect(kernelResult(term({ kernel: { ...refused, constant: 't' } })).reason).toBe(
      'kernel-refused',
    );
    for (const reliesOnSorry of [false, true]) {
      expect(kernelResult(term({ kernel: refused, reliesOnSorry }))).toMatchObject({
        outcome: 'failed',
        reason: 'kernel-refused-dependency',
        constantName: 'fake',
        messages: [{ text: '(kernel) mismatch', position: null }],
      });
    }
    expect(kernelResult(term({ kernel: { verdict: 'unknown' } }))).toMatchObject({
      outcome: 'not-observable',
      reason: 'kernel-undecided',
    });
    expect(kernelResult(term({ kind: 'axiom', hasValue: false }))).toMatchObject({
      outcome: 'not-applicable',
      reason: 'no-body',
    });
  });

  it('says what stays unknown: no constant, command not found', () => {
    expect(summary(analysed(command(), null))).toMatchObject({
      elaboration: 'confirmed/elaborated',
      term: 'not-observable/no-constant',
      kernel: 'not-observable/no-constant',
    });
    const lost = analysed(null, term(), server({ errors: [diagnostic('error')] }));
    expect(summary(lost)).toMatchObject({
      parsing: 'not-observable/not-located',
      kernel: 'confirmed/kernel-accepted',
    });
    expect(get(analysed(null, term()), 'parsing').outcome).toBe('confirmed');
  });
});

describe('stages over time', () => {
  it('shows as under way only what the analysis is about to tell', () => {
    expect(summary(stagesUnderAnalysis(server({ errors: [diagnostic('error')] })))).toEqual({
      reading: 'confirmed/imports-loaded',
      parsing: 'pending/analysing',
      resolution: 'pending/analysing',
      elaboration: 'pending/analysing',
      term: 'pending/analysing',
      kernel: 'pending/analysing',
      diagnostics: 'failed/errors-reported',
    });
  });

  it('confirms nothing once the code changed', () => {
    const stages = staleStages(analysedStages(server(), command(), term()));
    expect(stages).toHaveLength(7);
    for (const stage of stages) {
      expect(stage).toMatchObject({ outcome: 'not-observable', reason: 'stale', messages: [] });
    }
  });
});
