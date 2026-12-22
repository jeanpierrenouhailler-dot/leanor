// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../apps/web/src/App';
import { WorkspaceTrustModal } from '../../apps/web/src/components/WorkspaceTrustModal';
import { getDictionary } from '@lvl/i18n';
import { ProofFlowVisualizer, ProofStateView } from '@lvl/visualizations';
import type { Project, ProofSnapshot } from '@lvl/proof-model';

describe('Lean Visual Lab Web Frontend', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('displays not_installed state honestly when backend reports Lean missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ status: 'ok', phase: 1 }), { status: 200 });
        }
        if (url.endsWith('/bootstrap')) {
          return new Response(
            JSON.stringify({
              token: 'tok-12345678901234567890123456789012',
              expiresAt: new Date(Date.now() + 60000).toISOString(),
            }),
            { status: 200 },
          );
        }
        if (url.endsWith('/environment')) {
          return new Response(
            JSON.stringify({
              environment: {
                osPlatform: 'linux',
                osRelease: '6.0',
                elan: { installed: false, path: null, version: null },
                lean: { installed: false, path: null, version: null },
                lake: { installed: false, path: null, version: null },
                readyForFormalVerification: false,
                checkedAt: new Date().toISOString(),
                origin: 'app-derived',
                notes: ['lean not installed'],
              },
            }),
            { status: 200 },
          );
        }
        if (url.endsWith('/logs')) {
          return new Response(JSON.stringify({ logs: [] }), { status: 200 });
        }
        return new Response(JSON.stringify({ projects: [] }), { status: 200 });
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText('Service Lean non installé').length).toBeGreaterThan(0);
    });
  });

  it('displays explicit ready standby state when bridge is healthy and Lean is installed without active session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ status: 'ok', phase: 1 }), { status: 200 });
        }
        if (url.endsWith('/bootstrap')) {
          return new Response(
            JSON.stringify({
              token: 'tok-12345678901234567890123456789012',
              expiresAt: new Date(Date.now() + 60000).toISOString(),
            }),
            { status: 200 },
          );
        }
        if (url.endsWith('/environment')) {
          return new Response(
            JSON.stringify({
              environment: {
                osPlatform: 'linux',
                osRelease: '6.12',
                elan: { installed: true, path: '/usr/bin/elan', version: '4.5.0' },
                lean: { installed: true, path: '/usr/bin/lean', version: 'Lean (version 4.36.0)' },
                lake: { installed: true, path: '/usr/bin/lake', version: '5.0.0' },
                readyForFormalVerification: true,
                checkedAt: new Date().toISOString(),
                origin: 'lean-cli',
                notes: [],
              },
            }),
            { status: 200 },
          );
        }
        if (url.endsWith('/logs')) {
          return new Response(JSON.stringify({ logs: [] }), { status: 200 });
        }
        return new Response(JSON.stringify({ projects: [] }), { status: 200 });
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText('Prêt · Aucune session active').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Service indisponible')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getAllByText('Ready · No active session').length).toBeGreaterThan(0);
  });

  it('switches between FR and EN and toggles dark mode cleanly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ status: 'unavailable' }), { status: 503 })),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText('Service indisponible').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getAllByText('Service unavailable').length).toBeGreaterThan(0);

    const themeBtn = screen.getByRole('button', { name: /Dark mode/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('hides the guided workflow by default and lets the settings show or hide it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ status: 'unavailable' }), { status: 503 })),
    );
    const t = getDictionary('fr');

    const { unmount } = render(<App />);
    await waitFor(() => {
      expect(screen.getAllByText('Service indisponible').length).toBeGreaterThan(0);
    });
    expect(screen.queryByRole('complementary', { name: t.workflow.title })).toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: t.nav.settings })[0]);
    fireEvent.click(screen.getByRole('button', { name: t.settings.guidedWorkflowShown }));
    expect(screen.getByRole('complementary', { name: t.workflow.title })).toBeInTheDocument();
    expect(window.localStorage.getItem('lvl.guidedWorkflow.visible')).toBe('1');

    // The choice survives a reload of the interface.
    unmount();
    render(<App />);
    expect(screen.getByRole('complementary', { name: t.workflow.title })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: t.nav.settings })[0]);
    fireEvent.click(screen.getByRole('button', { name: t.settings.guidedWorkflowHidden }));
    expect(screen.queryByRole('complementary', { name: t.workflow.title })).toBeNull();
    expect(window.localStorage.getItem('lvl.guidedWorkflow.visible')).toBe('0');
  });

  it('renders ProofStateView with Unknown/Unavailable offline and structured goals when Lean connected', () => {
    const t = getDictionary('fr');
    const { rerender } = render(
      <ProofStateView snapshot={null} leanConnected={false} staticExplanation={null} t={t} />,
    );
    expect(screen.getByText('Inconnu / Non disponible')).toBeInTheDocument();

    const realSnapshot: ProofSnapshot = {
      id: 'snap-1',
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 1,
      position: { line: 10, character: 2 },
      availability: 'available',
      goals: [
        {
          id: 'g0',
          mvarId: 'm0',
          userName: null,
          hypotheses: [
            {
              id: 'h0',
              fvarId: 'f0',
              names: ['P', 'Q'],
              typeText: 'Prop',
              valueText: null,
              isInstance: false,
              isHidden: false,
              origin: 'lean-rpc',
            },
          ],
          targetTypeText: 'P → Q → P',
          rawPrettyText: 'P Q : Prop\n⊢ P → Q → P',
          origin: 'lean-rpc',
        },
      ],
      termGoalText: null,
      rawPlainGoal: null,
      errorMessage: null,
      origin: 'lean-rpc',
      capturedAt: new Date().toISOString(),
    };

    rerender(
      <ProofStateView
        snapshot={realSnapshot}
        leanConnected={true}
        staticExplanation={null}
        t={t}
      />,
    );
    expect(
      screen.getByText('Source formelle : réponse directe du serveur Lean 4'),
    ).toBeInTheDocument();
    expect(screen.getByText('P Q')).toBeInTheDocument();
  });

  it('steps through ProofFlowVisualizer static showcase offline with explicit non-formal notice', () => {
    const t = getDictionary('fr');
    render(<ProofFlowVisualizer timeline={null} leanConnected={false} locale="fr" t={t} />);

    expect(screen.getByText('Chronologie de preuve non disponible')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Explorer l’exemple statique (implication_demo)' }),
    );

    expect(
      screen.getByText('Exemple statique — Parcours pédagogique interactif'),
    ).toBeInTheDocument();
    expect(screen.getByText('Étape 1/4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByText('Étape 2/4')).toBeInTheDocument();
    expect(screen.getByText('intro hP')).toBeInTheDocument();
    expect(screen.getByText(/Hypothèses ajoutées/i)).toBeInTheDocument();

    // Switch to ProofTreeGraph view and branching conj_branching_demo showcase
    fireEvent.click(screen.getByRole('tab', { name: 'Arbre de preuve' }));
    expect(screen.getByRole('region', { name: 'Arbre de preuve' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'conj_branching_demo' }));
    expect(screen.getByText('constructor')).toBeInTheDocument();
    expect(screen.getByText(/Branchement/i)).toBeInTheDocument();
  });

  it('triggers subexpression inspection from InteractiveMathTree and renders SubexprInspectorCard', () => {
    const t = getDictionary('fr');
    const onInspect = vi.fn();
    const snapshotWithTree: ProofSnapshot = {
      id: 'snap-tree',
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 1,
      position: { line: 10, character: 2 },
      availability: 'available',
      goals: [
        {
          id: 'g0',
          mvarId: 'm0',
          userName: null,
          hypotheses: [],
          targetTypeText: 'Nat',
          targetTypeNodes: {
            kind: 'tag',
            subexprPos: '/0',
            rpcInfo: { p: 77 },
            children: [{ kind: 'text', text: 'Nat' }],
          },
          rawPrettyText: '⊢ Nat',
          origin: 'lean-rpc',
        },
      ],
      termGoalText: null,
      rawPlainGoal: null,
      errorMessage: null,
      origin: 'lean-rpc',
      capturedAt: new Date().toISOString(),
    };

    render(
      <ProofStateView
        snapshot={snapshotWithTree}
        leanConnected={true}
        onInspectSubexpr={onInspect}
        inspectedSubexpr={{
          exprText: 'Nat',
          typeText: 'Type',
          explicitExprText: 'Nat',
          docString: 'Natural numbers',
          origin: 'lean-rpc',
        }}
        t={t}
      />,
    );

    const inspectBtn = screen.getByRole('button', { name: 'Nat' });
    fireEvent.click(inspectBtn);
    expect(onInspect).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('region', { name: 'Inspection de sous-expression' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Natural numbers')).toBeInTheDocument();
  });

  it('renders WorkspaceTrustModal for untrusted projects and requires explicit approval action', () => {
    const t = getDictionary('fr');
    const onApprove = vi.fn();
    const onCancel = vi.fn();
    const untrustedProject: Project = {
      id: 'proj-ext',
      name: 'external-lean-repo',
      rootPath: '/tmp/external-lean-repo',
      isIsolatedDemo: false,
      readOnly: true,
      trustStatus: 'untrusted',
      leanToolchain: 'leanprover/lean4:v4.14.0',
      lakefileKind: 'lean',
      hasMathlib: true,
      mathlibVersion: 'v4.14.0',
      files: [],
      status: 'open',
      origin: 'app-derived',
      inspectedAt: new Date().toISOString(),
    };

    render(
      <WorkspaceTrustModal
        project={untrustedProject}
        open={true}
        onApprove={onApprove}
        onCancel={onCancel}
        t={t}
      />,
    );

    expect(screen.getByText('/tmp/external-lean-repo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approuver et autoriser Lean' }));
    expect(onApprove).toHaveBeenCalledTimes(1);
  });

  it('shows starting state before /health resolves instead of premature unavailable warning', async () => {
    let resolveHealth!: (value: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveHealth = resolve;
          }),
      ),
    );

    render(<App />);
    expect(screen.getAllByText('Démarrage du service…').length).toBeGreaterThan(0);
    expect(screen.queryByText('Service indisponible')).not.toBeInTheDocument();

    resolveHealth(new Response(JSON.stringify({ status: 'unavailable' }), { status: 503 }));
    await waitFor(() => {
      expect(screen.getAllByText('Service indisponible').length).toBeGreaterThan(0);
    });
  });

  it('displays mvarId subgoal branches and resolved Lean dependencies in ProofFlowVisualizer', () => {
    const t = getDictionary('fr');
    const now = new Date().toISOString();
    const timelineWithDepsAndBranches = {
      id: 'tl-phase3',
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 1,
      theoremName: 'Phase0Demo.zero_add_demo',
      availability: 'available' as const,
      origin: 'lean-rpc' as const,
      capturedAt: now,
      dependencies: [
        {
          id: 'dep-0',
          name: 'Nat.zero_add',
          kind: 'theorem' as const,
          moduleName: 'Init.Data.Nat.Basic',
          range: { start: { line: 40, character: 0 }, end: { line: 40, character: 12 } },
          availability: 'available' as const,
          origin: 'lean-lsp' as const,
        },
      ],
      steps: [
        {
          step: {
            id: 's0',
            index: 0,
            range: { start: { line: 17, character: 2 }, end: { line: 17, character: 19 } },
            tacticSource: 'constructor',
            goalsBeforeCount: 1,
            goalsAfterCount: 2,
            availability: 'available' as const,
            origin: 'lean-rpc' as const,
          },
          snapshot: {
            id: 'snap-0',
            documentUri: 'file:///demo/Basic.lean',
            documentVersion: 1,
            position: { line: 17, character: 19 },
            availability: 'available' as const,
            goals: [
              {
                id: 'g-l',
                mvarId: 'mvar-101',
                userName: 'left',
                hypotheses: [],
                targetTypeText: 'P',
                rawPrettyText: '⊢ P',
                origin: 'lean-rpc' as const,
              },
              {
                id: 'g-r',
                mvarId: 'mvar-102',
                userName: 'right',
                hypotheses: [],
                targetTypeText: 'Q',
                rawPrettyText: '⊢ Q',
                origin: 'lean-rpc' as const,
              },
            ],
            termGoalText: null,
            rawPlainGoal: null,
            errorMessage: null,
            origin: 'lean-rpc' as const,
            capturedAt: now,
          },
          diff: { addedHypotheses: [], removedHypotheses: [], goalsBefore: 1, goalsAfter: 2 },
        },
      ],
      graph: {
        nodes: [
          {
            id: 'graph-node-s0',
            stepIndex: 0,
            label: 'constructor',
            line: 17,
            goalsCount: 2,
            primaryTargetText: 'P',
            status: 'branched' as const,
            addedHypotheses: [],
            removedHypotheses: [],
            spawnedGoalKeys: ['mvar-101', 'mvar-102'],
            origin: 'lean-rpc' as const,
          },
        ],
        edges: [],
        branches: [
          {
            goalKey: 'mvar-101',
            mvarId: 'mvar-101',
            userName: 'left',
            parentGoalKey: null,
            targetTypeText: 'P',
            bornAtStepIndex: 0,
            closedAtStepIndex: null,
            stepIndices: [0],
            status: 'open' as const,
          },
          {
            goalKey: 'mvar-102',
            mvarId: 'mvar-102',
            userName: 'right',
            parentGoalKey: null,
            targetTypeText: 'Q',
            bornAtStepIndex: 0,
            closedAtStepIndex: null,
            stepIndices: [0],
            status: 'open' as const,
          },
        ],
        maxBranchWidth: 2,
        origin: 'lean-rpc' as const,
      },
    };

    render(
      <ProofFlowVisualizer
        timeline={timelineWithDepsAndBranches}
        leanConnected={true}
        locale="fr"
        t={t}
      />,
    );

    expect(screen.getByText('Dépendances Lean résolues')).toBeInTheDocument();
    expect(screen.getByText('Nat.zero_add')).toBeInTheDocument();
    expect(screen.getByText(/Init\.Data\.Nat\.Basic/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Arbre de preuve' }));
    expect(screen.getByText('Branches de sous-buts (mvarId / case)')).toBeInTheDocument();
    expect(screen.getByText('mvarId:mvar-102')).toBeInTheDocument();

    // Clicking the right branch switches the flow goal card to `⊢ Q`
    fireEvent.click(screen.getByRole('button', { name: /mvarId:mvar-102/i }));
    expect(screen.getAllByText('Q').length).toBeGreaterThan(0);
  });

  it('collectTimelinePositions excludes doc comments, block comments, and := by headers', async () => {
    const { collectTimelinePositions } = await import('../../apps/web/src/App');
    const source = [
      '/-- Doc comment -/',
      'theorem sample (P Q : Prop) :',
      '    P → Q → P := by',
      '  /- multi-line',
      '     comment -/',
      '  intro hP',
      '  intro hQ',
      '  exact hP',
    ].join('\n');

    const positions = collectTimelinePositions(
      source,
      { line: 0, character: 0 },
      { start: { line: 0, character: 0 }, end: { line: 7, character: 10 } },
    );

    expect(positions).toEqual([
      { line: 5, character: 10 },
      { line: 6, character: 10 },
      { line: 7, character: 10 },
    ]);
  });

  it('summarizeFileProgress tracks active line ranges and ignores fatal kind=2 stops', async () => {
    const { summarizeFileProgress } = await import('../../apps/web/src/App');

    expect(summarizeFileProgress([], 30)).toEqual({
      isProcessing: false,
      info: null,
      signature: '',
    });

    expect(
      summarizeFileProgress(
        [{ range: { start: { line: 4, character: 0 }, end: { line: 8, character: 0 } }, kind: 2 }],
        30,
      ),
    ).toEqual({
      isProcessing: false,
      info: null,
      signature: '',
    });

    const active = summarizeFileProgress(
      [
        { range: { start: { line: 11, character: 0 }, end: { line: 20, character: 0 } }, kind: 1 },
        { range: { start: { line: 2, character: 0 }, end: { line: 3, character: 0 } }, kind: 2 },
      ],
      40,
    );
    expect(active.isProcessing).toBe(true);
    expect(active.info).toEqual({ currentLine: 12, totalLines: 40, activeRanges: 1 });
    expect(active.signature).toBe('11:0-20:0:1');
  });
});
