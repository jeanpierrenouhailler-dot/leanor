// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import {
  buildProjectGraph,
  projectCockpit,
  type AnalysisEvent,
  type ObservedFile,
} from '@lvl/proof-model';
import { EventTimeline, ProjectOverview } from '@lvl/visualizations';
import { ProofCockpit } from '../../apps/web/src/components/ProofCockpit';
import { JOURNAL_STORAGE_KEY, useAnalysisJournal } from '../../apps/web/src/useAnalysisJournal';
import type { ProjectGraphState } from '../../apps/web/src/useProjectGraph';
import { flowOf } from '../fixtures/flows';

const fr = getDictionary('fr');
const en = getDictionary('en');

/** A storage of the browser, in memory. */
const memoryStorage = () => {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('history kept between sessions', () => {
  it('keeps what a run saw, and tells the next run apart', () => {
    const storage = memoryStorage();
    const flow = flowOf(['constructor', 'exact hp', 'exact hq']);
    const props = {
      key: 'demo',
      syncState: 'ready' as const,
      flow,
      documentVersion: 1,
      storage,
    };
    const first = renderHook(
      (change: { phase: 'idle' | 'running' }) =>
        useAnalysisJournal({ ...props, dependencyPhase: change.phase, session: 'run-1' }),
      { initialProps: { phase: 'idle' } },
    );
    first.rerender({ phase: 'running' });
    expect(first.result.current.events.map((event) => event.kind)).toEqual([
      'flow-received',
      'analysis-started',
    ]);
    first.unmount();
    expect(storage.items.get(JOURNAL_STORAGE_KEY)).toContain('run-1');

    // Another run of the application, same declaration.
    const second = renderHook(() =>
      useAnalysisJournal({ ...props, dependencyPhase: 'idle', session: 'run-2' }),
    );
    const events = second.result.current.events;
    expect(events.map((event) => [event.kind, event.session])).toEqual([
      ['flow-received', 'run-1'],
      ['analysis-started', 'run-1'],
      // The same answer seen again by this run is recorded again, as its own.
      ['flow-received', 'run-2'],
    ]);
    expect(second.result.current.all.map((journal) => journal.key)).toEqual(['demo']);

    second.result.current.clear();
    second.rerender();
    expect(second.result.current.events).toEqual([]);
    expect(storage.items.get(JOURNAL_STORAGE_KEY)).not.toContain('run-1');
  });

  it('survives a storage that refuses everything', () => {
    const refusing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    const { result } = renderHook(() =>
      useAnalysisJournal({
        key: 'demo',
        syncState: 'syncing',
        dependencyPhase: 'idle',
        flow: null,
        documentVersion: 1,
        storage: refusing,
        session: 'run-1',
      }),
    );
    expect(result.current.events.map((event) => event.kind)).toEqual(['sync-started']);
  });

  it('shows an earlier session apart, translated, with a way to clear it', () => {
    const at = (s: number, day = 26) => new Date(Date.UTC(2026, 11, day, 9, 0, s)).toISOString();
    const event = (change: Partial<AnalysisEvent>): AnalysisEvent => ({
      id: `e:${change.session}:${change.at}`,
      kind: 'flow-received',
      origin: 'observed',
      at: at(0),
      documentVersion: 1,
      nodeId: null,
      stageId: null,
      detail: 'dependencies',
      ...change,
    });
    const onClear = vi.fn();
    render(
      <EventTimeline
        events={[
          event({ session: 'run-1', at: at(0, 25) }),
          event({ session: 'run-2', at: at(1), detail: 'complete' }),
        ]}
        selectedId={null}
        onSelect={vi.fn()}
        locale="fr"
        session="run-2"
        onClear={onClear}
        t={{ cockpit: fr.cockpit }}
      />,
    );
    const earlier = document.querySelector('[data-session="earlier"]')!;
    expect(earlier).toHaveTextContent(/Session précédente — 25 décembre/);
    expect(
      within(earlier as HTMLElement).getByText(fr.cockpit.history.details.dependencies),
    ).toBeInTheDocument();
    const current = document.querySelector('[data-session="current"]')!;
    expect(current).toHaveTextContent(fr.cockpit.history.thisSession);
    // Raw values of Lean are translated, not shown as code.
    expect(
      within(current as HTMLElement).getByText(fr.cockpit.history.details.complete),
    ).toBeInTheDocument();
    expect(screen.queryByText('complete')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: fr.cockpit.history.clear }));
    expect(onClear).toHaveBeenCalled();
  });
});

const graphState = (): ProjectGraphState => ({
  graph: null,
  phase: 'idle',
  errorCode: null,
  load: vi.fn(),
  cancel: vi.fn(),
});

describe('cockpit export', () => {
  let saved: { name: string; blob: Blob }[];
  beforeEach(() => {
    saved = [];
    let lastBlob: Blob | null = null;
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: (blob: Blob) => {
        lastBlob = blob;
        return 'blob:test';
      },
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push({ name: this.download, blob: lastBlob! });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('saves the declaration cockpit as JSON and as a readable report', async () => {
    render(
      <ProofCockpit
        flow={flowOf(['constructor', 'exact hp', 'exact hq'])}
        headerStages={null}
        isElaborating={false}
        targetName="demo"
        projectName="p"
        relativePath="A.lean"
        declarations={[]}
        projectGraph={graphState()}
        fileGraph={graphState()}
        dependencyPhase="idle"
        onAnalyse={vi.fn()}
        onCancel={vi.fn()}
        journal={[]}
        session="run-1"
        locale="fr"
        onShowNode={vi.fn()}
        onOpenWorkbench={vi.fn()}
        onOpenTarget={vi.fn()}
        t={fr}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: fr.cockpit.exportMenu.title }));
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(fr.cockpit.exportMenu.jsonHelp) }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(fr.cockpit.exportMenu.markdownHelp) }),
    );
    expect(saved.map((file) => file.name)).toEqual([
      expect.stringMatching(/^cockpit-demo-\d{8}-\d{4}\.json$/),
      expect.stringMatching(/^cockpit-demo-\d{8}-\d{4}\.md$/),
    ]);
    const json = JSON.parse(await saved[0]!.blob.text());
    expect(json).toMatchObject({
      schema: 'lean-visual-lab/cockpit@1',
      scope: 'declaration',
      subject: { project: 'p', file: 'A.lean', declaration: 'demo' },
    });
    expect(json.pipeline.length).toBeGreaterThan(0);
    const markdown = await saved[1]!.blob.text();
    expect(markdown).toContain('# Cockpit de preuve — demo');
    expect(markdown).toContain(`## ${fr.cockpit.report.pipeline}`);
    expect(markdown).toContain(fr.cockpit.report.source);
    expect(document.querySelector('[data-cockpit-export] [role="status"]')).toHaveTextContent(
      /Enregistré : cockpit-demo-/,
    );
  });
});

describe('project cockpit', () => {
  const map = buildProjectGraph({
    leanVersion: '4.37.0',
    capturedAt: '2026-12-26T10:00:00.000Z',
    files: [
      {
        relativePath: 'Top.lean',
        readable: true,
        headerError: false,
        imports: [{ module: 'Low', relativePath: 'Low.lean', found: true }],
      },
      { relativePath: 'Low.lean', readable: true, headerError: false, imports: [] },
      { relativePath: 'Bad.lean', readable: true, headerError: true, imports: [] },
    ],
  });
  const observation = (
    relativePath: string,
    freshness: ObservedFile['freshness'],
    statuses: Array<ObservedFile['declarations'][number]['status']>,
  ): ObservedFile => ({
    relativePath,
    capturedAt: '2026-12-25T08:30:00.000Z',
    leanVersion: '4.37.0',
    freshness,
    declarations: statuses.map((status, index) => ({
      label: `d${index}`,
      kind: 'theorem',
      status,
    })),
  });

  it('shows the structure, counts only what Lean answered, and opens a file', () => {
    const onOpenFile = vi.fn();
    const data = projectCockpit({
      projectGraph: map,
      observations: [
        observation('Top.lean', 'current', ['validated', 'error']),
        observation('Low.lean', 'earlier', ['validated']),
      ],
      journals: [],
      projectRoot: '/p',
    });
    render(
      <ProjectOverview
        data={data}
        projectName="p"
        mapPhase="done"
        onLoadMap={vi.fn()}
        onOpenFile={onOpenFile}
        onOpenDeclaration={vi.fn()}
        locale="fr"
        t={{ cockpit: fr.cockpit }}
      />,
    );
    const figure = (id: string) => document.querySelector(`[data-figure="${id}"]`)!;
    expect(figure('files')).toHaveTextContent('3');
    expect(figure('imports')).toHaveTextContent('1');
    expect(figure('header-errors')).toHaveTextContent('1');
    expect(figure('analysed')).toHaveTextContent('1');
    // The bar counts the current file only; the earlier one is announced apart.
    expect(
      screen.getByRole('img', { name: /1 acceptées par Lean, 1 en erreur/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 autre fichier n’a qu’une observation plus ancienne/),
    ).toBeInTheDocument();
    const row = (path: string) => document.querySelector(`[data-file="${path}"]`) as HTMLElement;
    expect(row('Bad.lean')).toHaveTextContent(
      fr.cockpit.project.table.headerStates['header-error'],
    );
    expect(row('Bad.lean').querySelector('[data-freshness]')).toHaveAttribute(
      'data-freshness',
      'never',
    );
    expect(row('Low.lean')).toHaveTextContent(/session précédente, le 25 déc/);
    fireEvent.click(
      within(row('Top.lean')).getByRole('button', { name: fr.cockpit.project.table.open }),
    );
    expect(onOpenFile).toHaveBeenCalledWith({ relativePath: 'Top.lean' });
  });

  it('says nothing is known before the map is read, in English too', () => {
    const onLoadMap = vi.fn();
    render(
      <ProjectOverview
        data={projectCockpit({
          projectGraph: null,
          observations: [],
          journals: [],
          projectRoot: '/p',
        })}
        projectName="p"
        mapPhase="idle"
        onLoadMap={onLoadMap}
        onOpenFile={vi.fn()}
        onOpenDeclaration={vi.fn()}
        locale="en"
        t={{ cockpit: en.cockpit }}
      />,
    );
    expect(screen.getByText(en.cockpit.project.noMap)).toBeInTheDocument();
    expect(screen.getByText(en.cockpit.project.declarations.empty)).toBeInTheDocument();
    expect(document.querySelector('[data-figure="files"]')).toHaveTextContent('—');
    fireEvent.click(screen.getByRole('button', { name: en.cockpit.project.loadMap }));
    expect(onLoadMap).toHaveBeenCalled();
  });
});
