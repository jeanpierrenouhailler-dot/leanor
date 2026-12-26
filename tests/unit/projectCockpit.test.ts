import { describe, expect, it } from 'vitest';
import {
  COCKPIT_EXPORT_SCHEMA,
  STORED_JOURNAL_LIMITS,
  buildProjectGraph,
  chronology,
  cockpitFileName,
  declarationCockpitExport,
  dependencyOverview,
  goalEvolution,
  observedFileOf,
  parseStoredJournals,
  parseStoredObservations,
  projectCockpit,
  projectCockpitExport,
  serializeJournals,
  serializeObservations,
  sessionGroups,
  tacticStatistics,
  verdictOf,
  type AnalysisEvent,
  type ObservedFile,
  type ProjectGraph,
  type StoredJournal,
} from '@lvl/proof-model';

const event = (change: Partial<AnalysisEvent> = {}): AnalysisEvent => ({
  id: `e:${Math.random()}`,
  kind: 'analysis-started',
  origin: 'observed',
  at: '2026-12-26T10:00:00.000Z',
  documentVersion: 1,
  nodeId: null,
  stageId: null,
  detail: null,
  session: 'run-a',
  ...change,
});

describe('kept journals', () => {
  it('round-trips observed events and drops anything malformed', () => {
    const journals: StoredJournal[] = [
      {
        key: 'k1',
        updatedAt: '2026-12-26T10:00:00.000Z',
        events: [
          event(),
          event({ origin: 'reconstructed', kind: 'kernel-answered' }),
          event({ kind: 'analysis-finished', at: '2026-12-26T10:00:03.000Z' }),
        ],
      },
    ];
    const parsed = parseStoredJournals(serializeJournals(journals));
    expect(parsed).toHaveLength(1);
    // Reconstructed events are read again from Lean: never kept.
    expect(parsed[0]!.events.map((item) => item.kind)).toEqual([
      'analysis-started',
      'analysis-finished',
    ]);
    expect(parsed[0]!.events.every((item) => item.session === 'run-a')).toBe(true);

    expect(parseStoredJournals('not json')).toEqual([]);
    expect(parseStoredJournals(JSON.stringify({ version: 2, journals: [] }))).toEqual([]);
    const tampered = JSON.stringify({
      version: 1,
      journals: [
        {
          key: 'k',
          updatedAt: 'x',
          events: [
            { ...event(), kind: 'made-up' },
            { ...event(), at: 'yesterday' },
            { ...event(), documentVersion: 1.5 },
            event({ id: 'kept' }),
          ],
        },
        { key: 3, updatedAt: 'x', events: [] },
      ],
    });
    expect(parseStoredJournals(tampered).flatMap((j) => j.events.map((e) => e.id))).toEqual([
      'kept',
    ]);
  });

  it('keeps the most recently updated declarations within the limits', () => {
    const many: StoredJournal[] = Array.from(
      { length: STORED_JOURNAL_LIMITS.declarations + 5 },
      (_, index) => ({
        key: `k${index}`,
        updatedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
        events: Array.from({ length: STORED_JOURNAL_LIMITS.events + 10 }, (__, n) =>
          event({ id: `k${index}:${n}` }),
        ),
      }),
    );
    const parsed = parseStoredJournals(serializeJournals(many));
    expect(parsed).toHaveLength(STORED_JOURNAL_LIMITS.declarations);
    expect(parsed[0]!.key).toBe(`k${STORED_JOURNAL_LIMITS.declarations + 4}`);
    expect(parsed.every((journal) => journal.events.length === STORED_JOURNAL_LIMITS.events)).toBe(
      true,
    );
  });

  it('puts earlier runs apart, before this one', () => {
    const groups = sessionGroups(
      [
        event({ session: 'run-old', id: 'old' }),
        event({ session: 'run-now', id: 'now' }),
        event({ session: undefined, id: 'unknown' }),
      ],
      'run-now',
    );
    expect(groups.map((group) => [group.session, group.current])).toEqual([
      ['run-old', false],
      ['run-now', true],
    ]);
    expect(groups[1]!.events.map((item) => item.id)).toEqual(['now', 'unknown']);
  });

  it('never dates the kernel answer with an answer of an earlier run', () => {
    // The flow has no kernel verdict: only the "answer" lookup is exercised.
    const earlier = event({
      kind: 'flow-received',
      detail: 'dependencies',
      session: 'run-old',
      documentVersion: 1,
    });
    expect(chronology([earlier], null, 'run-now')).toEqual([earlier]);
  });
});

const projectMap = (): ProjectGraph =>
  buildProjectGraph({
    leanVersion: '4.37.0',
    capturedAt: '2026-12-26T10:00:00.000Z',
    files: [
      {
        relativePath: 'P/Top.lean',
        readable: true,
        headerError: false,
        imports: [
          { module: 'P.Mid', relativePath: 'P/Mid.lean', found: true },
          { module: 'Mathlib.Data.Nat', relativePath: null, found: true },
        ],
      },
      {
        relativePath: 'P/Mid.lean',
        readable: true,
        headerError: false,
        imports: [{ module: 'P.Low', relativePath: 'P/Low.lean', found: true }],
      },
      { relativePath: 'P/Low.lean', readable: true, headerError: false, imports: [] },
      {
        relativePath: 'P/Broken.lean',
        readable: true,
        headerError: true,
        imports: [{ module: 'Nowhere', relativePath: null, found: false }],
      },
    ],
  });

const observed = (
  relativePath: string,
  freshness: ObservedFile['freshness'],
  statuses: Array<ObservedFile['declarations'][number]['status']>,
  capturedAt = '2026-12-26T10:00:00.000Z',
): ObservedFile => ({
  relativePath,
  capturedAt,
  leanVersion: '4.37.0',
  freshness,
  declarations: statuses.map((status, index) => ({
    label: `d${index}`,
    kind: 'theorem',
    status,
  })),
});

describe('project cockpit', () => {
  it('reads the structure from the map: imports, depth, header errors, missing modules', () => {
    const data = projectCockpit({
      projectGraph: projectMap(),
      observations: [],
      journals: [],
      projectRoot: '/p',
    });
    expect(data.totals).toMatchObject({
      files: 4,
      importEdges: 2,
      headerErrors: 1,
      missingModules: ['Nowhere'],
    });
    const row = (path: string) => data.files.find((item) => item.relativePath === path)!;
    expect(row('P/Top.lean')).toMatchObject({
      imports: 1,
      importedBy: 0,
      depth: 2,
      libraries: ['Mathlib'],
    });
    expect(row('P/Low.lean')).toMatchObject({ imports: 0, importedBy: 1, depth: 0 });
    expect(row('P/Broken.lean').header).toBe('header-error');
    expect(data.layers).toEqual([2, 1, 1]);
    // Nothing analysed: nothing counted, never as valid.
    expect(data.current).toEqual({
      files: 0,
      declarations: 0,
      counts: { validated: 0, warning: 0, error: 0, 'in-progress': 0, unverified: 0 },
    });
    expect(row('P/Top.lean').observation).toBeNull();
  });

  it('counts only the current observations, keeping the freshest per file', () => {
    const data = projectCockpit({
      projectGraph: projectMap(),
      observations: [
        observed('P/Top.lean', 'earlier', ['validated', 'validated', 'validated']),
        observed('P/Top.lean', 'current', ['validated', 'error']),
        observed('P/Mid.lean', 'stale', ['warning']),
        observed('P/Low.lean', 'earlier', ['validated']),
      ],
      journals: [],
      projectRoot: '/p',
    });
    expect(data.current.files).toBe(1);
    expect(data.current.counts).toMatchObject({ validated: 1, error: 1, warning: 0 });
    expect(data.olderFiles).toBe(2);
    expect(
      data.files.find((row) => row.relativePath === 'P/Top.lean')!.observation!.freshness,
    ).toBe('current');
  });

  it('lists the followed declarations of this project only, the most recent first', () => {
    const data = projectCockpit({
      projectGraph: null,
      observations: [],
      projectRoot: '/p',
      journals: [
        {
          key: JSON.stringify(['/p', 'P/Top.lean', 'a', 0]),
          updatedAt: '2026-12-26T09:00:00.000Z',
          events: [event({ at: '2026-12-26T09:00:00.000Z', session: 'run-old' })],
        },
        {
          key: JSON.stringify(['/p', 'P/Mid.lean', 'b', 1]),
          updatedAt: '2026-12-26T11:00:00.000Z',
          events: [
            event({ at: '2026-12-26T11:00:00.000Z', session: 'run-a' }),
            event({ kind: 'analysis-finished', at: '2026-12-26T11:00:02.000Z', session: 'run-b' }),
          ],
        },
        {
          key: JSON.stringify(['/other', 'X.lean', 'c', 0]),
          updatedAt: '2026-12-26T12:00:00.000Z',
          events: [event()],
        },
        { key: 'not json', updatedAt: '2026-12-26T12:00:00.000Z', events: [event()] },
      ],
    });
    expect(data.hasMap).toBe(false);
    expect(data.followed.map((item) => [item.name, item.occurrence, item.sessions])).toEqual([
      ['b', 1, 2],
      ['a', 0, 1],
    ]);
  });

  it('reads the declarations of a file map, and keeps observations between runs', () => {
    const graph = {
      schemaVersion: 1,
      scope: 'file',
      relativePath: 'A.lean',
      documentVersion: 3,
      freshness: 'current',
      targets: {},
      leanVersion: '4.37.0',
      capturedAt: '2026-12-26T10:00:00.000Z',
      edges: [],
      diagnostics: [],
      limitations: [],
      nodes: [
        { kind: 'theorem', label: 'ok', status: 'validated', filePath: 'A.lean' },
        { kind: 'definition', label: 'f', status: 'unverified', filePath: 'A.lean' },
        { kind: 'theorem', label: 'other', status: 'error', filePath: 'B.lean' },
        { kind: 'library', label: 'Init', status: 'not-applicable', filePath: null },
      ],
    } as unknown as ProjectGraph;
    const file = observedFileOf(graph)!;
    expect(file.declarations).toEqual([
      { label: 'ok', kind: 'theorem', status: 'validated' },
      { label: 'f', kind: 'definition', status: 'unverified' },
    ]);
    const { freshness: _freshness, ...rest } = file;
    const kept = parseStoredObservations(
      serializeObservations([
        { ...rest, projectRoot: '/p' },
        { ...rest, projectRoot: '/p', capturedAt: '2026-12-25T10:00:00.000Z' },
      ]),
    );
    // One per file: the most recent.
    expect(kept).toHaveLength(1);
    expect(kept[0]!.capturedAt).toBe('2026-12-26T10:00:00.000Z');
    expect(
      parseStoredObservations(
        JSON.stringify({
          version: 1,
          files: [
            { ...rest, projectRoot: '/p', capturedAt: 'never' },
            {
              ...rest,
              projectRoot: '/p',
              declarations: [{ label: 'x', kind: 'theorem', status: 'proved' }],
            },
          ],
        }),
      ),
    ).toEqual([{ ...rest, projectRoot: '/p', declarations: [] }]);
  });
});

describe('cockpit export', () => {
  it('writes the declaration cockpit as data, telling earlier runs apart', () => {
    const exported = declarationCockpitExport(
      {
        project: 'p',
        file: 'A.lean',
        declaration: 'demo',
        flow: null,
        verdict: verdictOf(null),
        pipeline: [],
        goals: goalEvolution(null),
        tactics: tacticStatistics(null),
        dependencies: dependencyOverview(null),
        events: [event({ session: 'run-old' }), event({ session: 'run-now' })],
        indicators: [],
        session: 'run-now',
      },
      '2026-12-26T12:00:00.000Z',
    );
    expect(exported.schema).toBe(COCKPIT_EXPORT_SCHEMA);
    expect(exported.scope).toBe('declaration');
    expect(exported.chronology.map((item) => item.run)).toEqual([
      'earlier-session',
      'this-session',
    ]);
    expect(JSON.parse(JSON.stringify(exported))).toEqual(exported);
  });

  it('writes the project cockpit without the internal keys', () => {
    const data = projectCockpit({
      projectGraph: projectMap(),
      observations: [observed('P/Top.lean', 'current', ['validated'])],
      journals: [
        {
          key: JSON.stringify(['/p', 'P/Top.lean', 'a', 0]),
          updatedAt: '2026-12-26T09:00:00.000Z',
          events: [event()],
        },
      ],
      projectRoot: '/p',
    });
    const exported = projectCockpitExport(data, 'p', '2026-12-26T12:00:00.000Z');
    expect(exported.scope).toBe('project');
    expect(exported.files).toHaveLength(4);
    expect(exported.followed[0]).not.toHaveProperty('key');
    expect(
      exported.files.find((row) => row.relativePath === 'P/Top.lean')!.observation,
    ).toMatchObject({
      freshness: 'current',
      counts: { validated: 1 },
    });
  });

  it('names the file without characters a disk refuses', () => {
    expect(cockpitFileName('Nat.Prime / two_le: «x»', 'md', new Date(2026, 11, 26, 9, 5))).toBe(
      'cockpit-Nat.Prime-two_le-x-20261226-0905.md',
    );
    expect(cockpitFileName('///', 'json', new Date(2026, 0, 2, 3, 4))).toBe(
      'cockpit-cockpit-20260102-0304.json',
    );
  });
});
