// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import {
  attachAnalysis,
  headerFailureStages,
  markFlowStale,
  type AnalysisEvent,
  type DependencyObservation,
  type DocumentDeclaration,
  type ValidationFlow,
} from '@lvl/proof-model';
import { ProofCockpit, type ProofCockpitProps } from '../../apps/web/src/components/ProofCockpit';
import { useAnalysisJournal } from '../../apps/web/src/useAnalysisJournal';
import type { ProjectGraphState } from '../../apps/web/src/useProjectGraph';
import { flowOf } from '../fixtures/flows';

const t = getDictionary('fr');
const c = t.cockpit;
const TACTICS = ['constructor', 'exact hp', 'exact hq'];
const TEXT = ['theorem demo (P Q : Prop) : P ∧ Q := by', ...TACTICS.map((x) => `  ${x}`)].join(
  '\n',
);

const analysed = (change: Partial<DependencyObservation> = {}, flow = flowOf(TACTICS)) =>
  attachAnalysis(
    flow,
    {
      command: { marksUnknownNames: true, parse: [], elaboration: [] },
      observation: {
        leanVersion: '4.0.0',
        name: 'demo',
        kind: 'theorem',
        hasValue: true,
        incomplete: false,
        kernel: { verdict: 'accepted' },
        axioms: ['propext'],
        dependencyCount: 2,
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
            inProof: false,
            usesSorry: true,
            refused: false,
            range: { start: { line: 0, character: 0 }, end: { line: 0, character: 4 } },
            signature: null,
          },
        ],
        capturedAt: '2026-01-01T00:00:05.000Z',
        ...change,
      },
    },
    TEXT,
  );

const graphState = (): ProjectGraphState => ({
  graph: null,
  phase: 'idle',
  errorCode: null,
  load: vi.fn(),
  cancel: vi.fn(),
});
const DECLARATIONS: DocumentDeclaration[] = [
  {
    id: 'helper',
    name: 'helper',
    kind: 'theorem',
    keyword: 'theorem',
    detail: null,
    range: { start: { line: 0, character: 0 }, end: { line: 0, character: 4 } },
    selectionRange: { start: { line: 0, character: 0 }, end: { line: 0, character: 4 } },
    origin: 'lean-lsp',
  },
];

function cockpit(change: Partial<ProofCockpitProps> = {}) {
  const props: ProofCockpitProps = {
    flow: flowOf(TACTICS),
    headerStages: null,
    isElaborating: false,
    targetName: 'demo',
    projectName: 'demo-project',
    relativePath: 'A.lean',
    declarations: DECLARATIONS,
    projectGraph: graphState(),
    fileGraph: graphState(),
    dependencyPhase: 'idle',
    onAnalyse: vi.fn(),
    onCancel: vi.fn(),
    journal: [],
    locale: 'fr',
    onShowNode: vi.fn(),
    onOpenWorkbench: vi.fn(),
    onOpenTarget: vi.fn(),
    t,
    ...change,
  };
  const view = render(<ProofCockpit {...props} />);
  return {
    props,
    view,
    rerender: (next: Partial<ProofCockpitProps>) =>
      view.rerender(<ProofCockpit {...props} {...next} />),
  };
}

const verdictText = () => document.querySelector('[data-cockpit-verdict]')?.textContent;
const stepState = (id: string) =>
  document.querySelector(`[data-cockpit-pipeline] [data-step="${id}"]`)?.getAttribute('data-state');

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Proof Analytics cockpit', () => {
  it('draws the pipeline, the goals and the tactics of a real map', () => {
    cockpit();
    expect(verdictText()).toBe(c.verdict.labels['accepted-unconfirmed']);
    expect(stepState('elaboration')).toBe('confirmed');
    expect(stepState('kernel')).toBe('waiting');
    expect(stepState('dependencies')).toBe('waiting');
    expect(screen.getByText(c.pipeline.final)).toBeInTheDocument();
    // One column per tactic, named with what Lean reported around it.
    const chart = screen.getByRole('group', { name: c.goals.chart });
    expect(within(chart).getAllByRole('button')).toHaveLength(3);
    expect(
      within(chart).getByRole('button', {
        name: /constructor, ligne 2 : 1 → 2 — la preuve se divise/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(c.goals.noHistory)).toBeInTheDocument();
    expect(screen.getByText('3 tactiques')).toBeInTheDocument();
    expect(screen.getByText(c.dependencies.notAnalysed)).toBeInTheDocument();
    // No figure without its map, and never a percentage of progress.
    expect(document.querySelector('[data-indicator="validated"]')).toHaveAttribute(
      'data-state',
      'not-analysed',
    );
    expect(document.querySelector('[data-cockpit]')!.textContent).not.toMatch(/\d+\s?%/);
  });

  it('turns green only once the kernel answered, after a new analysis', () => {
    const { rerender } = cockpit({ dependencyPhase: 'running' });
    expect(stepState('kernel')).toBe('running');
    expect(screen.getByText(c.pipeline.live)).toBeInTheDocument();
    expect(document.querySelector('[data-verdict="kernel-validated"]')).toBeNull();
    rerender({ flow: analysed(), dependencyPhase: 'done' });
    expect(verdictText()).toBe(c.verdict.labels['kernel-validated']);
    expect(stepState('kernel')).toBe('confirmed');
    expect(screen.getByText(c.pipeline.settled)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: c.dependencies.chart })).toBeInTheDocument();
    expect(screen.getByText('propext (standard)')).toBeInTheDocument();
  });

  it('says an analysis was interrupted, never that it answered', () => {
    const flow = flowOf(TACTICS);
    const cancelled: AnalysisEvent = {
      id: 'x',
      kind: 'analysis-cancelled',
      origin: 'observed',
      at: '2026-01-01T00:00:03.000Z',
      documentVersion: flow.documentVersion,
      nodeId: null,
      stageId: null,
      detail: null,
    };
    cockpit({ flow, journal: [cancelled] });
    expect(stepState('kernel')).toBe('interrupted');
    expect(stepState('dependencies')).toBe('interrupted');
    expect(screen.getByText(c.timeline.kinds['analysis-cancelled'])).toBeInTheDocument();
  });

  it('shows an error where Lean reported it, and in the chronology', () => {
    cockpit({ flow: flowOf(TACTICS, { error: true }) });
    expect(verdictText()).toBe(c.verdict.labels.failed);
    const entry = document.querySelector('[data-event="error-reported"]')!;
    expect(entry).toHaveAttribute('data-origin', 'reconstructed');
    expect(entry.textContent).toContain('type mismatch');
    expect(screen.getByRole('button', { name: /exact : 2, 1 échouée/ })).toBeInTheDocument();
  });

  it('has nothing to draw before Lean answered, and says why', () => {
    cockpit({ flow: null, isElaborating: true });
    expect(verdictText()).toBe(c.verdict.labels['in-progress']);
    expect(screen.getByText(c.goals.gaps['no-flow'])).toBeInTheDocument();
    expect(screen.getByText(c.tactics.none)).toBeInTheDocument();
    expect(screen.getByText(c.timeline.empty)).toBeInTheDocument();
    cleanup();
    cockpit({ flow: null, headerStages: headerFailureStages([]) });
    expect(verdictText()).toBe(c.verdict.labels['header-failed']);
    expect(stepState('reading')).toBe('failed');
    expect(stepState('kernel')).toBe('not-applicable');
  });

  it('confirms nothing for a text that changed', () => {
    cockpit({ flow: markFlowStale(analysed()) });
    expect(verdictText()).toBe(c.verdict.labels.stale);
    expect(document.querySelector('[data-cockpit-pipeline] [data-state="confirmed"]')).toBeNull();
  });

  it('leads from every chart to the elements behind it', () => {
    const { props } = cockpit({ flow: analysed(), dependencyPhase: 'done' });
    // A stage: its explanation and Lean's messages.
    fireEvent.click(document.querySelector('[data-step="kernel"]')!);
    expect(document.querySelector('[data-cockpit-stage-detail]')!.textContent).toContain(
      t.flow.stages.reasons['kernel-accepted'],
    );
    // A tactic: its goals, then the map or the workbench.
    const column = within(screen.getByRole('group', { name: c.goals.chart })).getAllByRole(
      'button',
    )[1]!;
    fireEvent.keyDown(column, { key: 'Enter' });
    const detail = document.querySelector('[data-cockpit-goal-detail]') as HTMLElement;
    expect(detail.textContent).toContain('exact hp');
    fireEvent.click(within(detail).getByRole('button', { name: c.goals.showInMap }));
    expect(props.onShowNode).toHaveBeenCalledWith(column.getAttribute('data-step-id'));
    fireEvent.click(within(detail).getByRole('button', { name: c.goals.openInWorkbench }));
    expect(props.onOpenWorkbench).toHaveBeenCalledWith(
      expect.objectContaining({ start: { line: 2, character: 2 } }),
    );
    // A dependency of the file: its declaration opens in the cockpit.
    fireEvent.click(document.querySelector('[data-dependency="helper"]')!);
    const dependency = document.querySelector('[data-cockpit-dependency-detail]') as HTMLElement;
    expect(dependency.textContent).toContain(c.dependencies.legendSorry);
    fireEvent.click(within(dependency).getByRole('button', { name: c.dependencies.open }));
    expect(props.onOpenTarget).toHaveBeenCalledWith({
      relativePath: 'A.lean',
      declaration: { name: 'helper', occurrence: 0 },
    });
    // A figure: the list of what it counts.
    fireEvent.click(document.querySelector('[data-indicator="theorems"]')!);
    const items = document.querySelector(
      '[data-cockpit-indicator-items="theorems"]',
    ) as HTMLElement;
    fireEvent.click(within(items).getByRole('button', { name: 'helper' }));
    expect(props.onOpenTarget).toHaveBeenCalledTimes(2);
  });

  it('asks for the maps it needs instead of guessing their figures', () => {
    const fileGraph = graphState();
    const { props } = cockpit({ fileGraph });
    fireEvent.click(screen.getByRole('button', { name: c.summary.loadFile }));
    expect(fileGraph.load).toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: c.pipeline.analyse })[0]!);
    expect(props.onAnalyse).toHaveBeenCalled();
  });

  it('is translated: no French text in English', () => {
    const en = getDictionary('en');
    cockpit({ t: en, locale: 'en' });
    const text = document.querySelector('[data-cockpit]')!.textContent!;
    for (const french of [c.pipeline.title, c.goals.title, c.dependencies.title, c.summary.title]) {
      expect(text).not.toContain(french);
    }
    expect(text).toContain(en.cockpit.pipeline.title);
  });
});

describe('analysis journal', () => {
  it('dates what it sees happen, once per change, per declaration', () => {
    const flow: ValidationFlow = flowOf(TACTICS);
    const { result, rerender } = renderHook(
      (props: Parameters<typeof useAnalysisJournal>[0]) => useAnalysisJournal(props),
      {
        initialProps: {
          key: 'demo',
          syncState: 'syncing',
          dependencyPhase: 'idle',
          flow: null,
          documentVersion: 1,
          storage: null,
        },
      },
    );
    rerender({
      key: 'demo',
      syncState: 'ready',
      dependencyPhase: 'idle',
      flow,
      documentVersion: 1,
      storage: null,
    });
    rerender({
      key: 'demo',
      syncState: 'ready',
      dependencyPhase: 'running',
      flow,
      documentVersion: 1,
      storage: null,
    });
    rerender({
      key: 'demo',
      syncState: 'ready',
      dependencyPhase: 'idle',
      flow,
      documentVersion: 1,
      storage: null,
    });
    rerender({
      key: 'demo',
      syncState: 'ready',
      dependencyPhase: 'idle',
      flow,
      documentVersion: 2,
      storage: null,
    });
    expect(result.current.events.map((event) => event.kind)).toEqual([
      'sync-started',
      'flow-received',
      'analysis-started',
      'analysis-cancelled',
      'text-changed',
    ]);
    expect(
      result.current.events.every((event) => event.origin === 'observed' && event.at !== null),
    ).toBe(true);
    rerender({
      key: 'other',
      syncState: 'ready',
      dependencyPhase: 'idle',
      flow: null,
      documentVersion: 2,
      storage: null,
    });
    expect(result.current.events).toEqual([]);
  });
});
