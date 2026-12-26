import { describe, expect, it } from 'vitest';
import {
  appendEvent,
  attachAnalysis,
  buildFileGraph,
  buildPipeline,
  chronology,
  dependencyOverview,
  goalEvolution,
  headerFailureStages,
  markFlowStale,
  MAX_JOURNAL_EVENTS,
  pipelineFocus,
  projectSummary,
  stagesUnderAnalysis,
  tacticStatistics,
  verdictOf,
  type AnalysisEvent,
  type DependencyObservation,
  type DocumentDeclaration,
  type FileObservation,
  type ValidationFlow,
} from '@lvl/proof-model';
import { flowOf } from '../fixtures/flows';

const TACTICS = ['constructor', 'exact hp', 'exact hq'];
const textOf = (tactics: string[]) =>
  ['theorem demo (P Q : Prop) : P ∧ Q := by', ...tactics.map((x) => `  ${x}`)].join('\n');

const observe = (change: Partial<DependencyObservation> = {}): DependencyObservation => ({
  leanVersion: '4.0.0',
  name: 'demo',
  kind: 'theorem',
  hasValue: true,
  incomplete: false,
  kernel: { verdict: 'accepted' },
  axioms: [],
  dependencyCount: change.dependencies?.length ?? 0,
  dependencies: [],
  capturedAt: '2026-01-01T00:00:05.000Z',
  ...change,
});
const analysed = (change: Partial<DependencyObservation> = {}, tactics = TACTICS) =>
  attachAnalysis(
    flowOf(tactics),
    {
      command: { marksUnknownNames: true, parse: [], elaboration: [] },
      observation: observe(change),
    },
    textOf(tactics),
  );
const stateOf = (flow: ValidationFlow | null, analysis = 'idle' as const, cancelled = false) =>
  Object.fromEntries(
    buildPipeline({
      stages: flow?.stages ?? [],
      flow,
      analysis,
      analysisCancelled: cancelled,
    }).map((step) => [step.id, step.state]),
  );

describe('validation pipeline', () => {
  it('keeps the stages the server cannot tell waiting, never confirmed', () => {
    const states = stateOf(flowOf(TACTICS));
    expect(states).toEqual({
      reading: 'confirmed',
      parsing: 'confirmed',
      resolution: 'confirmed',
      elaboration: 'confirmed',
      term: 'waiting',
      kernel: 'waiting',
      dependencies: 'waiting',
    });
  });

  it('shows the analysis as running, then the kernel as the final step', () => {
    const flow = flowOf(TACTICS);
    const running = buildPipeline({
      stages: stagesUnderAnalysis(flow.stages),
      flow,
      analysis: 'running',
      analysisCancelled: false,
    });
    expect(running.find((step) => step.id === 'kernel')?.state).toBe('running');
    expect(running.find((step) => step.id === 'dependencies')?.state).toBe('running');
    const done = buildPipeline({
      stages: analysed().stages,
      flow: analysed(),
      analysis: 'done',
      analysisCancelled: false,
    });
    expect(done.map((step) => step.state).every((state) => state === 'confirmed')).toBe(true);
    expect(done.filter((step) => step.isFinal).map((step) => step.id)).toEqual(['kernel']);
    expect(pipelineFocus(done)).toBeNull();
  });

  it('marks an interrupted or failed analysis as interrupted, not as a result', () => {
    expect(stateOf(flowOf(TACTICS), 'idle', true)).toMatchObject({
      term: 'interrupted',
      kernel: 'interrupted',
      dependencies: 'interrupted',
    });
    expect(stateOf(flowOf(TACTICS), 'error' as never)).toMatchObject({
      kernel: 'interrupted',
      dependencies: 'interrupted',
    });
  });

  it('shows where an error stops the proof and what a sorry leaves incomplete', () => {
    const failed = flowOf(TACTICS, { error: true });
    const steps = buildPipeline({
      stages: failed.stages,
      flow: failed,
      analysis: 'idle',
      analysisCancelled: false,
    });
    // The server merges parser and elaborator errors: their origin stays unknown.
    expect(steps.find((step) => step.id === 'elaboration')?.state).toBe('waiting');
    const sorry = analysed({ axioms: ['sorryAx'] });
    expect(stateOf(sorry, 'done' as never).kernel).toBe('incomplete');
  });

  it('never reached anything past a header Lean could not read', () => {
    const steps = buildPipeline({
      stages: headerFailureStages([]),
      flow: null,
      analysis: 'unavailable',
      analysisCancelled: false,
    });
    expect(steps[0]).toMatchObject({ id: 'reading', state: 'failed' });
    expect(steps.slice(1).every((step) => step.state === 'not-applicable')).toBe(true);
    expect(pipelineFocus(steps)?.id).toBe('reading');
  });

  it('confirms nothing once the text changed', () => {
    const steps = stateOf(markFlowStale(analysed()), 'done' as never);
    expect(Object.values(steps).includes('confirmed')).toBe(false);
  });
});

describe('verdict', () => {
  it('is green only when the kernel accepted the term', () => {
    expect(verdictOf(flowOf(TACTICS)).verdict).toBe('accepted-unconfirmed');
    expect(verdictOf(analysed()).verdict).toBe('kernel-validated');
    expect(verdictOf(analysed({ kernel: { verdict: 'unknown' } })).verdict).toBe(
      'accepted-unconfirmed',
    );
    expect(verdictOf(markFlowStale(analysed())).verdict).toBe('stale');
  });

  it('separates errors, reservations and the absence of an answer', () => {
    expect(verdictOf(flowOf(TACTICS, { error: true })).verdict).toBe('failed');
    expect(verdictOf(analysed({ axioms: ['sorryAx'] })).verdict).toBe('reservations');
    expect(
      verdictOf(analysed({ kernel: { verdict: 'refused', constant: 'demo', text: 'bad' } }))
        .verdict,
    ).toBe('failed');
    expect(verdictOf(null).verdict).toBe('unknown');
    expect(verdictOf(null, { headerFailed: true }).verdict).toBe('header-failed');
  });
});

describe('goal evolution', () => {
  it('follows the goals Lean reported around each tactic, in the order of the text', () => {
    const evolution = goalEvolution(flowOf(TACTICS));
    expect(evolution.gap).toBeNull();
    expect(evolution.points.map((point) => [point.keyword, point.before, point.after])).toEqual([
      ['constructor', 1, 2],
      ['exact', 2, 1],
      ['exact', 1, 0],
    ]);
    expect(evolution.initial).toHaveLength(1);
    expect(evolution.created).toHaveLength(2);
    // `constructor` splits the statement in two: the proof branches there.
    expect(evolution.branchings).toEqual([evolution.points[0]!.stepId]);
    expect(evolution.points[0]!.produced).toHaveLength(2);
    expect(evolution.peak).toBe(2);
    expect(evolution.lifecycles.closed).toHaveLength(2);
    expect(evolution.lifecycles.transformed).toHaveLength(1);
  });

  it('draws no series when there is none', () => {
    expect(goalEvolution(null).gap).toBe('no-flow');
    const none = goalEvolution(flowOf([]));
    expect(none.points).toEqual([]);
    expect(none.gap).not.toBeNull();
    expect(none.peak).toBeNull();
  });
});

describe('tactic statistics', () => {
  it('counts the tactics by name and by what Lean said of them', () => {
    const stats = tacticStatistics(flowOf(TACTICS));
    expect(stats.total).toBe(3);
    expect(stats.byKeyword.map((group) => [group.keyword, group.stepIds.length])).toEqual([
      ['exact', 2],
      ['constructor', 1],
    ]);
    expect(stats.byOutcome.failed).toEqual([]);
    const failed = tacticStatistics(flowOf(TACTICS, { error: true }));
    expect(failed.byOutcome.failed).toHaveLength(1);
    expect(failed.byKeyword.find((group) => group.keyword === 'exact')?.failed).toHaveLength(1);
    expect(tacticStatistics(null).total).toBe(0);
  });
});

describe('dependency overview', () => {
  it('lists direct dependencies and the transitive axioms, nothing more', () => {
    const before = dependencyOverview(flowOf(TACTICS));
    expect(before).toMatchObject({ analysed: false, total: null, axioms: null, direct: [] });
    const flow = analysed({
      axioms: ['propext', 'sorryAx'],
      dependencies: [
        {
          name: 'And.intro',
          kind: 'constructor',
          module: 'Init.Prelude',
          inStatement: false,
          inProof: true,
          usesSorry: false,
          refused: false,
          range: null,
          signature: null,
        },
        {
          name: 'helper',
          kind: 'theorem',
          module: null,
          inStatement: true,
          inProof: true,
          usesSorry: true,
          refused: false,
          range: { start: { line: 0, character: 0 }, end: { line: 0, character: 4 } },
          signature: null,
        },
        {
          name: 'Iff',
          kind: 'inductive',
          module: 'Init.Core',
          inStatement: true,
          inProof: false,
          usesSorry: null,
          refused: false,
          range: null,
          signature: null,
        },
      ],
    });
    const overview = dependencyOverview(flow);
    expect(overview.analysed).toBe(true);
    expect(overview.total).toBe(3);
    expect(overview.direct.map((item) => item.name).sort()).toEqual(['And.intro', 'Iff', 'helper']);
    expect(overview.withSorry).toEqual(['dependency:helper']);
    expect(overview.sorryUnknown).toEqual(['dependency:Iff']);
    expect(overview.local).toEqual(['dependency:helper']);
    expect(overview.axioms?.map((axiom) => axiom.name)).toEqual(['propext', 'sorryAx']);
    expect(overview.byKind.map((group) => group.kind).sort()).toEqual([
      'constructor',
      'inductive',
      'theorem',
    ]);
  });
});

const FILE_TEXT = ['theorem a : True := trivial', 'theorem b : True := a', 'def c := 1'].join('\n');
const declaration = (name: string, line: number, keyword: string): DocumentDeclaration => ({
  id: name,
  name,
  kind: 'other',
  keyword,
  detail: null,
  range: {
    start: { line, character: 0 },
    end: { line, character: FILE_TEXT.split('\n')[line]!.length },
  },
  selectionRange: { start: { line, character: 8 }, end: { line, character: 9 } },
  origin: 'lean-lsp',
});
const DECLARATIONS = [
  declaration('a', 0, 'theorem'),
  declaration('b', 1, 'theorem'),
  declaration('c', 2, 'def'),
];
const constant = (
  name: string,
  kind: 'theorem' | 'def',
  line: number,
  change: Partial<FileObservation['constants'][number]> = {},
): FileObservation['constants'][number] => ({
  name,
  kind,
  position: { line, character: 8 },
  range: { start: { line, character: 0 }, end: { line, character: 20 } },
  statement: { local: [], imported: [] },
  proof: { local: [], imported: [] },
  axioms: [],
  kernel: { verdict: 'accepted' },
  ...change,
});
const fileGraph = () =>
  buildFileGraph({
    relativePath: 'A.lean',
    documentVersion: 2,
    documentText: FILE_TEXT,
    declarations: DECLARATIONS,
    diagnostics: [],
    observation: {
      leanVersion: '4.14.0',
      capturedAt: '2026-01-01T00:00:00.000Z',
      constants: [
        constant('a', 'theorem', 0),
        constant('b', 'theorem', 1, { axioms: ['sorryAx'] }),
        constant('c', 'def', 2),
      ],
      imported: [],
    },
  });

describe('project summary', () => {
  const byId = (indicators: ReturnType<typeof projectSummary>) =>
    Object.fromEntries(indicators.map((indicator) => [indicator.id, indicator]));

  it('gives no figure for a map that was not asked for', () => {
    const summary = byId(
      projectSummary({
        relativePath: 'A.lean',
        declarations: DECLARATIONS,
        projectGraph: null,
        fileGraph: null,
        flow: null,
      }),
    );
    expect(summary.files).toMatchObject({ state: 'not-analysed', value: null });
    expect(summary.validated).toMatchObject({ state: 'not-analysed', value: null, total: null });
    expect(summary.declarations).toMatchObject({ state: 'available', value: 3 });
    expect(summary.theorems).toMatchObject({ value: 2, total: 3 });
    expect(summary.dependencies).toMatchObject({ state: 'unavailable', value: null });
  });

  it('counts the verdicts of the file map, on the theorems of that map', () => {
    const summary = byId(
      projectSummary({
        relativePath: 'A.lean',
        declarations: DECLARATIONS,
        projectGraph: null,
        fileGraph: fileGraph(),
        flow: null,
      }),
    );
    expect(summary.validated).toMatchObject({ state: 'available', value: 1, total: 2 });
    expect(summary.validated.items[0]).toMatchObject({
      label: 'a',
      target: { relativePath: 'A.lean', declaration: { name: 'a', occurrence: 0 } },
    });
    expect(summary.reservations).toMatchObject({ value: 1 });
    expect(summary.failed).toMatchObject({ value: 0 });
    expect(summary['sorry-or-axioms'].items.map((item) => item.label)).toEqual(['b']);
    const stale = byId(
      projectSummary({
        relativePath: 'A.lean',
        declarations: DECLARATIONS,
        projectGraph: null,
        fileGraph: markFlowStale(fileGraph()),
        flow: null,
      }),
    );
    expect(stale.validated).toMatchObject({ state: 'stale', value: 0 });
  });

  it('counts the dependencies of the declaration once analysed', () => {
    const summary = byId(
      projectSummary({
        relativePath: 'A.lean',
        declarations: DECLARATIONS,
        projectGraph: null,
        fileGraph: null,
        flow: analysed(),
      }),
    );
    expect(summary.dependencies).toMatchObject({ state: 'available', value: 0, total: 0 });
    expect(
      byId(
        projectSummary({
          relativePath: 'A.lean',
          declarations: null,
          projectGraph: null,
          fileGraph: null,
          flow: flowOf(TACTICS),
        }),
      ).dependencies,
    ).toMatchObject({ state: 'not-analysed', value: null });
  });
});

describe('chronology', () => {
  const event = (kind: AnalysisEvent['kind'], at: string | null, version = 1): AnalysisEvent => ({
    id: `${kind}:${at}`,
    kind,
    origin: 'observed',
    at,
    documentVersion: version,
    nodeId: null,
    stageId: null,
    detail: null,
  });

  it('keeps observed events apart from those read from a final answer', () => {
    const observed = [
      event('sync-started', '2026-01-01T00:00:00.500Z'),
      event('flow-received', '2026-01-01T00:00:09.000Z'),
    ];
    // Lean does not date the kernel's verdict: undated, it comes last.
    const events = chronology(observed, analysed());
    expect(events.map((item) => [item.kind, item.origin, item.at !== null])).toEqual([
      ['sync-started', 'observed', true],
      ['flow-received', 'observed', true],
      ['kernel-answered', 'reconstructed', false],
    ]);
    // Dated when the answer carrying it was seen to arrive.
    const answered = {
      ...event('flow-received', '2026-01-01T00:00:12.000Z'),
      detail: 'dependencies',
    };
    const later = chronology([...observed, answered], analysed());
    expect(later.at(-1)).toMatchObject({ kind: 'kernel-answered', at: answered.at });
    const failed = chronology([], flowOf(TACTICS, { error: true }));
    expect(failed.map((item) => item.kind)).toEqual(['error-reported']);
    expect(failed[0]!.nodeId).not.toBeNull();
    expect(chronology([], markFlowStale(analysed()))).toEqual([]);
  });

  it('records each change once and stays bounded', () => {
    let journal: AnalysisEvent[] = [];
    journal = appendEvent(journal, event('elaborating', '2026-01-01T00:00:01.000Z'));
    journal = appendEvent(journal, event('elaborating', '2026-01-01T00:00:02.000Z'));
    expect(journal).toHaveLength(1);
    journal = appendEvent(journal, event('elaborating', '2026-01-01T00:00:03.000Z', 2));
    expect(journal).toHaveLength(2);
    for (let i = 0; i < MAX_JOURNAL_EVENTS + 10; i += 1) {
      journal = appendEvent(journal, event('text-changed', null, i + 10));
    }
    expect(journal).toHaveLength(MAX_JOURNAL_EVENTS);
  });
});
