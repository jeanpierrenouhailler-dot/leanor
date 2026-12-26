// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../apps/web/src/App';
import { BridgeHttpError, LeanBridgeClient } from '../../apps/web/src/bridgeClient';
import {
  useValidationFlow,
  type FlowTarget,
  type LeanSyncPoint,
} from '../../apps/web/src/useValidationFlow';
import { useFlowDependencies } from '../../apps/web/src/useFlowDependencies';
import { projectMapRevision, useProjectGraph } from '../../apps/web/src/useProjectGraph';
import { DependencyBar } from '../../apps/web/src/components/DependencyBar';
import { MINIMAP_FILLS } from '../../packages/visualizations/src/ValidationFlowMap/FlowMiniMap';
import { flowTranslations, getDictionary } from '@lvl/i18n';
import {
  attachAnalysis,
  buildFileGraph,
  buildProjectGraph,
  buildValidationFlow,
  type DependencyObservation,
  type DocumentDeclaration,
  type Goal,
  type ProjectGraph,
  type ValidationFlow,
} from '@lvl/proof-model';
import {
  matchNodes,
  NO_FILTERS,
  StageBand,
  ValidationFlowMap,
  type DisclosureLevel,
  type FlowFilters,
  type FlowSelection,
} from '@lvl/visualizations';

const t = getDictionary('fr');
const CODE = 'theorem demo (P Q : Prop) : P ∧ Q := by\n  constructor\n  exact hP\n  exact hQ';
const goal = (mvarId: string, target: string): Goal => ({
  id: mvarId,
  mvarId,
  userName: null,
  hypotheses: [
    {
      id: 'h',
      fvarId: null,
      names: ['hP'],
      typeText: 'P',
      valueText: null,
      isInstance: false,
      isHidden: false,
      origin: 'lean-rpc',
    },
  ],
  targetTypeText: target,
  rawPrettyText: target,
  origin: 'lean-rpc',
});
const at = (line: number, from: number, to: number) => ({
  start: { line, character: from },
  end: { line, character: to },
});
const declaration = (name = 'demo', keyword = 'theorem'): DocumentDeclaration => ({
  id: name,
  name,
  kind: 'theorem',
  keyword,
  detail: null,
  range: { start: { line: 0, character: 0 }, end: { line: 3, character: 10 } },
  selectionRange: at(0, 8, 12),
  origin: 'lean-lsp',
});

function makeFlow(
  change: {
    version?: number;
    name?: string;
    elaboration?: 'complete' | 'in-progress';
    uri?: string;
    path?: string;
  } = {},
): ValidationFlow {
  const [root, left, right] = [goal('0', 'P ∧ Q'), goal('1', 'P'), goal('2', 'Q')];
  const tactic = (line: number, text: string, before: Goal[], after: Goal[]) => ({
    keyword: text.split(' ')[0]!,
    range: at(line, 2, 2 + text.length),
    rangeIsExact: true,
    documentation: 'Documentation de Lean',
    before,
    after,
    isSorry: false,
  });
  const done = change.elaboration !== 'in-progress';
  return buildValidationFlow({
    documentUri: change.uri ?? 'file:///A.lean',
    relativePath: change.path ?? 'A.lean',
    documentVersion: change.version ?? 1,
    documentText: CODE,
    declaration: declaration(change.name),
    occurrence: 0,
    signatureText: 'demo (P Q : Prop) : P ∧ Q',
    containsSorryToken: false,
    blocks: done ? [{ range: at(0, 38, 40), initialGoals: [root] }] : [],
    tactics: done
      ? [
          tactic(1, 'constructor', [root], [left, right]),
          tactic(2, 'exact hP', [left, right], [right]),
          tactic(3, 'exact hQ', [right], []),
        ]
      : [],
    goalsAvailable: true,
    truncated: false,
    diagnostics: [],
    elaboration: change.elaboration ?? 'complete',
    capturedAt: '2026-01-01T00:00:00.000Z',
  });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ValidationFlowMap', () => {
  const Harness = ({ flow = makeFlow(), onShowInCode = vi.fn() }) => {
    const [selection, setSelection] = useState<FlowSelection | null>(null);
    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
    return (
      <ValidationFlowMap
        flow={flow}
        selection={selection}
        onSelect={setSelection}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        initialViewport={null}
        onViewportChange={() => {}}
        onShowInCode={onShowInCode}
        onOpenWorkbench={() => {}}
        t={t.flow}
      />
    );
  };
  const node = (name: RegExp) => screen.getByRole('button', { name });
  const details = () => within(screen.getByRole('complementary', { name: t.flow.inspector.title }));

  it('names every node with its kind and status in words', () => {
    render(<Harness />);
    expect(node(/^Théorème : demo\. Validé/)).toBeInTheDocument();
    expect(node(/^But initial : ⊢ P ∧ Q\. Validé/)).toBeInTheDocument();
    expect(node(/^Étape : constructor\. Validé/)).toBeInTheDocument();
    expect(node(/^Verdict de Lean : /)).toBeInTheDocument();
  });

  it('shows code, hypotheses, Lean documentation and provenance of a node', () => {
    const onShowInCode = vi.fn();
    render(<Harness onShowInCode={onShowInCode} />);
    expect(details().getByText(t.flow.inspector.empty)).toBeInTheDocument();

    fireEvent.click(node(/^Étape : constructor/));
    expect(details().getByText('Documentation de Lean', { selector: 'p' })).toBeInTheDocument();
    expect(details().getByText(t.flow.provenance['lean-direct'])).toBeInTheDocument();
    expect(details().getByText('Buts : 1 avant, 2 après')).toBeInTheDocument();
    fireEvent.click(details().getByRole('button', { name: t.flow.inspector.showInCode }));
    expect(onShowInCode).toHaveBeenCalledWith(at(1, 2, 13));

    fireEvent.click(node(/^But initial/));
    expect(details().getByText('À démontrer')).toBeInTheDocument();
    expect(details().getByText(t.flow.inspector.hypotheses)).toBeInTheDocument();
  });

  it('explains the origin of a relation, from the map and from the details', () => {
    const { container } = render(<Harness />);
    const flow = makeFlow();
    const edge = flow.edges.find((e) => e.kind === 'proof' && e.relation === 'produces')!;
    const hit = [...container.querySelectorAll('[data-flow-edge-hit]')].find(
      (e) => e.getAttribute('data-flow-edge-hit') === edge.id,
    )!;
    fireEvent.click(hit);
    expect(details().getByText(t.flow.rules['goal-added-by-step'])).toBeInTheDocument();
    expect(details().getByText(t.flow.provenance['lean-computed'])).toBeInTheDocument();

    fireEvent.click(details().getByRole('button', { name: 'constructor' }));
    fireEvent.click(details().getByRole('button', { name: /est traité par/ }));
    expect(details().getByText(t.flow.rules['goal-removed-by-step'])).toBeInTheDocument();
  });

  it('separates what Lean checked from what it does not expose', () => {
    render(<Harness />);
    fireEvent.click(node(/^Verdict de Lean/));
    expect(details().getAllByText('non observable')).toHaveLength(3);
    expect(details().getAllByText('confirmé')).toHaveLength(4);
  });

  it('is driven by the keyboard', () => {
    render(<Harness />);
    const root = node(/^Théorème/);
    expect(root).toHaveAttribute('tabindex', '0');
    root.focus();
    fireEvent.keyDown(root, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(node(/^But initial/));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(node(/^Étape : constructor/));

    fireEvent.keyDown(document.activeElement!, { key: 'c' });
    expect(screen.queryByRole('button', { name: /^Étape : exact hP/ })).not.toBeInTheDocument();
    expect(node(/^Étape : constructor.*4 masqués/)).toBeInTheDocument();
    fireEvent.click(node(new RegExp(`^${t.flow.canvas.expandAll}`)));
    expect(node(/^Étape : exact hP/)).toBeInTheDocument();

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(details().getByText(t.flow.inspector.empty)).toBeInTheDocument();
  });

  it('zooms, resets and reports the zoom level', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: t.flow.canvas.reset }));
    expect(screen.getByText('100 %')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: t.flow.canvas.zoomIn }));
    expect(screen.getByText('125 %')).toBeInTheDocument();
    fireEvent.keyDown(node(/^Théorème/), { key: '-' });
    expect(screen.getByText('100 %')).toBeInTheDocument();
  });

  it('has the same texts in both languages', () => {
    const paths = (value: object, prefix = ''): string[] =>
      Object.entries(value).flatMap(([key, child]) =>
        typeof child === 'object' ? paths(child as object, `${prefix}${key}.`) : `${prefix}${key}`,
      );
    expect(paths(flowTranslations.en)).toEqual(paths(flowTranslations.fr));
  });
});

describe('useValidationFlow', () => {
  const sync = (version: number, sessionId = 's1'): LeanSyncPoint => ({
    sessionId,
    relativePath: 'A.lean',
    uri: 'file:///A.lean',
    version,
    content: CODE,
  });
  const target: FlowTarget = { relativePath: 'A.lean', name: 'demo', occurrence: 0 };

  const setup = (getValidationFlow: LeanBridgeClient['getValidationFlow'], first = sync(1)) => {
    vi.useFakeTimers();
    const onDocumentLost = vi.fn();
    const onSessionLost = vi.fn();
    const bridge = { getValidationFlow };
    const hook = renderHook(
      (props: { syncPoint: LeanSyncPoint | null; target: FlowTarget | null }) =>
        useValidationFlow({ bridge, leanActivity: 0, onDocumentLost, onSessionLost, ...props }),
      {
        initialProps: {
          syncPoint: first as LeanSyncPoint | null,
          target: target as FlowTarget | null,
        },
      },
    );
    const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    return { ...hook, wait, onDocumentLost, onSessionLost };
  };

  it('downgrades the map in the very render where the code stops being in sync', async () => {
    const { result, rerender, wait } = setup(vi.fn(async () => makeFlow()));
    await wait(200);
    expect(result.current.phase).toBe('ready');
    expect(result.current.flow!.nodes[0]!.status).toBe('validated');
    rerender({ syncPoint: null, target });
    expect(result.current.flow!.freshness).toBe('stale');
    expect(result.current.flow!.nodes.some((n) => n.status === 'validated')).toBe(false);
  });

  it('aborts an obsolete request and ignores its late answer', async () => {
    const answers: Array<(flow: ValidationFlow) => void> = [];
    const signals: AbortSignal[] = [];
    const { result, rerender, wait } = setup(
      vi.fn((_s, _p, _q, signal) => {
        signals.push(signal!);
        return new Promise<ValidationFlow>((resolve) => answers.push(resolve));
      }),
    );
    await wait(200);
    rerender({ syncPoint: sync(2), target });
    expect(signals[0]!.aborted).toBe(true);
    await wait(200);
    answers[0]!(makeFlow({ version: 1 }));
    await wait(0);
    expect(result.current.flow).toBeNull();
    answers[1]!(makeFlow({ version: 2 }));
    await wait(0);
    expect(result.current.flow!.documentVersion).toBe(2);
    expect(result.current.phase).toBe('ready');
  });

  it('never trusts a flow from a previous session with the same version', async () => {
    const request = vi.fn(async () => makeFlow());
    const { result, rerender, wait } = setup(request);
    await wait(200);
    request.mockImplementation(() => new Promise(() => {}));
    rerender({ syncPoint: sync(1, 's2'), target });
    expect(result.current.flow!.freshness).toBe('stale');
    expect(result.current.phase).not.toBe('ready');
  });

  it('polls while Lean is working, then settles', async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new BridgeHttpError('pending', 409, 'ELABORATION_PENDING'))
      .mockResolvedValueOnce(makeFlow({ elaboration: 'in-progress' }))
      .mockResolvedValue(makeFlow());
    const { result, wait } = setup(request);
    await wait(200);
    expect(result.current.phase).toBe('elaborating');
    await wait(600);
    expect(result.current.flow!.nodes[0]!.status).toBe('in-progress');
    await wait(1000);
    expect(result.current.phase).toBe('ready');
    await wait(20_000);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['FILE_NOT_FOUND', 404, 'file-missing'],
    ['DECLARATION_NOT_FOUND', 404, 'declaration-missing'],
    ['INTERNAL_ERROR', 500, 'error'],
  ])('keeps the last map but no status after %s', async (code, status, phase) => {
    const request = vi.fn(async () => makeFlow());
    const { result, wait } = setup(request);
    await wait(200);
    request.mockRejectedValue(new BridgeHttpError('failure', status, code));
    act(() => result.current.refresh());
    await wait(200);
    expect(result.current.phase).toBe(phase);
    expect(result.current.flow!.freshness).toBe('stale');
  });

  it('asks for a new synchronization or session when the bridge lost them', async () => {
    const lostDocument = setup(
      vi.fn().mockRejectedValue(new BridgeHttpError('x', 409, 'DOCUMENT_NOT_OPEN')),
    );
    await lostDocument.wait(200);
    expect(lostDocument.onDocumentLost).toHaveBeenCalledTimes(1);
    const lostSession = setup(
      vi.fn().mockRejectedValue(new BridgeHttpError('x', 404, 'SESSION_NOT_FOUND')),
    );
    await lostSession.wait(200);
    expect(lostSession.onSessionLost).toHaveBeenCalledTimes(1);
  });

  it('never shows the map of another theorem', async () => {
    const { result, rerender, wait } = setup(vi.fn(async () => makeFlow()));
    await wait(200);
    rerender({ syncPoint: sync(1), target: { ...target, name: 'other' } });
    expect(result.current.flow).toBeNull();
  });
});

describe('LeanBridgeClient after a bridge restart', () => {
  it('bootstraps a new token once when the old one is refused', async () => {
    let issued = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/bootstrap')) {
        issued += 1;
        return Response.json({
          token: `token-${issued}`,
          expiresAt: new Date(Date.now() + 600_000).toISOString(),
        });
      }
      const { Authorization } = init!.headers as Record<string, string>;
      return Authorization === 'Bearer token-2'
        ? Response.json({ logs: [] })
        : Response.json({ error: 'UNAUTHORIZED', message: 'no' }, { status: 401 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const client = new LeanBridgeClient('/api/bridge');
    await expect(client.getLogs()).resolves.toEqual([]);
    expect(issued).toBe(2);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).endsWith('/bootstrap')
          ? Response.json({ token: 'bad', expiresAt: new Date(Date.now() + 600_000) })
          : Response.json({ error: 'UNAUTHORIZED', message: 'no' }, { status: 401 }),
      ),
    );
    await expect(new LeanBridgeClient('/x').getLogs()).rejects.toMatchObject({ statusCode: 401 });
  });
});

const CAPTURED = '2026-01-01T00:00:00.000Z';
const projectGraph = (): ProjectGraph =>
  buildProjectGraph({
    leanVersion: '4',
    capturedAt: CAPTURED,
    files: [
      {
        relativePath: 'A.lean',
        readable: true,
        headerError: false,
        imports: [{ module: 'B', relativePath: 'B.lean', found: true }],
      },
      { relativePath: 'B.lean', readable: true, headerError: false, imports: [] },
    ],
  });
const fileGraph = (path: string, documentVersion: number): ProjectGraph => {
  const name = path === 'A.lean' ? 'demo' : 'second';
  const none = { local: [], imported: [] };
  return buildFileGraph({
    relativePath: path,
    documentVersion,
    documentText: CODE,
    declarations: [declaration(name)],
    diagnostics: [],
    observation: {
      leanVersion: '4',
      capturedAt: CAPTURED,
      constants: [
        {
          name,
          kind: 'theorem',
          position: { line: 0, character: 8 },
          range: at(0, 0, 10),
          statement: none,
          proof: none,
          axioms: [],
          kernel: { verdict: 'accepted' },
        },
      ],
      imported: [],
    },
  });
};

describe('Explorer page', () => {
  class FakeSocket extends EventTarget {
    public static readonly OPEN = 1;
    public static readonly CONNECTING = 0;
    public static last: FakeSocket | null = null;
    public readyState = 1;
    public constructor(public readonly url: string) {
      super();
      FakeSocket.last = this;
      queueMicrotask(() => this.dispatchEvent(new Event('open')));
    }
    public close() {
      this.readyState = 3;
    }
  }

  const FILES = ['A.lean', 'B.lean'];
  let healthy = true;
  let headerFailed = false;
  let requests: Array<{ path: string; body: Record<string, unknown> }> = [];
  const documents = new Map<string, { version: number; content: string }>();

  const documentOf = (path: string) => ({
    uri: `file:///${path}`,
    relativePath: path,
    languageId: 'lean4',
    version: documents.get(path)?.version ?? 1,
    content: documents.get(path)?.content ?? CODE,
    isDirty: false,
    isStaticExample: false,
    origin: 'lean-lsp',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  const answer = (path: string, body: Record<string, unknown>): unknown => {
    const file = String(body.relativePath ?? '');
    const verification = {
      status: 'checking',
      documentUri: `file:///${file}`,
      documentVersion: Number(body.version ?? documents.get(file)?.version ?? 1),
      origin: 'lean-lsp',
    };
    switch (path) {
      case '/bootstrap':
        return { token: 'tok', expiresAt: new Date(Date.now() + 600_000).toISOString() };
      case '/environment':
        return {
          environment: {
            osPlatform: 'linux',
            osRelease: '6',
            elan: { installed: true, path: '/e', version: '4' },
            lean: { installed: true, path: '/l', version: 'Lean 4' },
            lake: { installed: true, path: '/k', version: '5' },
            readyForFormalVerification: true,
            checkedAt: '2026-01-01T00:00:00.000Z',
            origin: 'lean-cli',
            notes: [],
          },
        };
      case '/projects':
        return {
          projects: [
            {
              id: 'p',
              name: 'phase0-demo',
              rootPath: '/p',
              files: FILES.map((relativePath) => ({
                relativePath,
                name: relativePath,
                extension: '.lean',
                sizeBytes: 1,
              })),
              toolchain: 'x',
              lakefileType: 'toml',
              trustStatus: 'trusted-demo',
              isIsolatedDemo: true,
              origin: 'app-derived',
            },
          ],
        };
      case '/projects/file':
        return { document: documentOf(file) };
      case '/sessions/start':
        return {
          session: {
            id: 's1',
            projectId: 'p',
            projectPath: '/p',
            state: 'ready',
            origin: 'lean-lsp',
          },
        };
      case '/documents/open':
        documents.set(file, { version: 1, content: String(body.contentOverride ?? CODE) });
        return { document: documentOf(file), diagnostics: [], verification };
      case '/documents/update':
        documents.set(file, { version: Number(body.version), content: String(body.content) });
        return { document: documentOf(file), diagnostics: [], verification };
      case '/document-symbols':
        if (headerFailed) {
          return { declarations: [], headerFailed: true };
        }
        return { declarations: [declaration(file === 'A.lean' ? 'demo' : 'second')] };
      case '/proof-state':
        return {
          snapshot: { id: 's', goals: [], availability: 'unavailable', origin: 'unavailable' },
          verification,
        };
      case '/proof-flow':
        return {
          flow: makeFlow({
            version: Number(body.version),
            name: String(body.declarationName),
            uri: `file:///${file}`,
            path: file,
          }),
        };
      case '/proof-flow/project':
        return { graph: projectGraph() };
      case '/proof-flow/file':
        return { graph: fileGraph(file, Number(body.version)) };
      case '/ai/status':
        return { configured: false, model: null, models: [] };
      default:
        return { logs: [] };
    }
  };

  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('lvl.onboarding.seen', '1');
    healthy = true;
    headerFailed = false;
    requests = [];
    documents.clear();
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = String(input).replace('/api/bridge', '');
        if (!healthy) {
          throw new TypeError('fetch failed');
        }
        const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        requests.push({ path, body });
        if (path === '/documents/open') {
          // Lean takes a moment: long enough for an automatic sync to interfere.
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
        return Response.json(answer(path, body));
      }),
    );
  });

  /** Event pushed by the bridge on the stream of the page. */
  const push = (event: string, payload: unknown) =>
    act(() => {
      FakeSocket.last!.dispatchEvent(
        new MessageEvent('message', { data: JSON.stringify({ event, payload }) }),
      );
    });
  const A_URI = 'file:///A.lean';
  const emptyBatch = { sessionId: 's1', uri: A_URI, diagnostics: [], version: 1 };
  const verdict = (status: 'verified_by_lean' | 'failed_in_lean') => ({
    sessionId: 's1',
    verification: {
      id: 'v',
      documentUri: A_URI,
      documentVersion: 1,
      status,
      authority: 'lean-4',
      errorCount: status === 'failed_in_lean' ? 1 : 0,
      warningCount: 0,
      infoCount: 0,
      checkedAt: '2026-01-01T00:00:00.000Z',
      summary: '',
      origin: 'lean-lsp',
    },
  });

  const openMap = async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: t.nav.explorer })[0]!);
    fireEvent.click(
      within(screen.getByRole('main')).getByRole('button', { name: t.actions.openDemoProject }),
    );
    await screen.findByText(t.flow.noSession);
    const connect = within(screen.getByRole('main')).getByRole('button', {
      name: t.actions.connectLean,
    });
    await waitFor(() => expect(connect).toBeEnabled());
    fireEvent.click(connect);
    return screen.findByRole('button', { name: /^Théorème : demo\. Validé/ }, { timeout: 4000 });
  };
  const editor = () => screen.getByRole('textbox', { name: /^Code source/ });
  const updates = () => requests.filter((r) => r.path === '/documents/update');

  it('shows no map without Lean, then the first theorem once connected', async () => {
    await openMap();
    expect(screen.getByText(t.flow.sync.ready)).toBeInTheDocument();
    expect(requests.find((r) => r.path === '/documents/open')!.body.contentOverride).toBe(CODE);
  });

  const goToLevel = (index: number) =>
    fireEvent.click(
      within(screen.getByRole('navigation', { name: t.flow.levels.label })).getAllByRole('button')[
        index
      ]!,
    );

  it('goes from the project to a file, then to one of its declarations', async () => {
    await openMap();
    expect(requests.some((r) => r.path === '/proof-flow/project')).toBe(false);
    goToLevel(0);
    const file = await screen.findByRole(
      'button',
      { name: /^Fichier : B\.lean\. Non vérifié/ },
      { timeout: 4000 },
    );
    expect(screen.queryByRole('textbox', { name: /^Code source/ })).not.toBeInTheDocument();
    fireEvent.click(file);
    fireEvent.click(screen.getByRole('button', { name: t.flow.inspector.openFile }));

    // The file opens through the bridge: on a loaded machine it takes more than 1 s.
    const analyse = await screen.findByRole(
      'button',
      { name: t.flow.fileMap.load },
      { timeout: 4000 },
    );
    expect(requests.some((r) => r.path === '/proof-flow/file')).toBe(false);
    await waitFor(() => expect(analyse).toBeEnabled(), { timeout: 4000 });
    fireEvent.click(analyse);
    fireEvent.click(
      await screen.findByRole('button', { name: /^Théorème : second\. Validé/ }, { timeout: 4000 }),
    );
    fireEvent.click(screen.getByRole('button', { name: t.flow.inspector.openDeclaration }));
    await screen.findByText(t.flow.dependencies.title, {}, { timeout: 4000 });
    await screen.findByRole('button', { name: /^Théorème : second\. Validé/ }, { timeout: 4000 });
    expect(requests.filter((r) => r.path === '/proof-flow').at(-1)!.body).toMatchObject({
      relativePath: 'B.lean',
      declarationName: 'second',
    });
  });

  it('offers the cockpit, remembers it, and leads back to the detailed map', async () => {
    await openMap();
    fireEvent.click(screen.getByRole('button', { name: t.cockpit.views.cockpit }));
    await screen.findByText(t.cockpit.pipeline.title);
    expect(window.localStorage.getItem('lvl.explorer.presentation')).toBe('cockpit');
    expect(document.querySelector('[data-cockpit-verdict]')!.textContent).toBe(
      t.cockpit.verdict.labels['accepted-unconfirmed'],
    );
    // The cockpit reads the project map on its own, and the file map only on request.
    await waitFor(() => expect(requests.some((r) => r.path === '/proof-flow/project')).toBe(true));
    expect(requests.some((r) => r.path === '/proof-flow/file')).toBe(false);
    const chart = screen.getByRole('group', { name: t.cockpit.goals.chart });
    fireEvent.click(within(chart).getAllByRole('button')[0]!);
    fireEvent.click(screen.getByRole('button', { name: t.cockpit.goals.showInMap }));
    expect(screen.getByRole('button', { name: t.cockpit.views.maps })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      await screen.findByRole('button', { name: /^Étape : constructor/, pressed: true }),
    ).toBeInTheDocument();
  });

  it('withdraws the statuses of a file map on an edit, until it is analysed again', async () => {
    await openMap();
    goToLevel(1);
    fireEvent.click(
      await screen.findByRole('button', { name: t.flow.fileMap.load }, { timeout: 4000 }),
    );
    await screen.findByRole('button', { name: /^Théorème : demo\. Validé/ }, { timeout: 4000 });
    fireEvent.change(editor(), { target: { value: `${CODE}\n-- 1` } });
    expect(screen.queryByRole('button', { name: /\. Validé/ })).not.toBeInTheDocument();
    expect(screen.getByText(t.flow.staleBanner)).toBeInTheDocument();
    const again = await screen.findByRole('button', { name: t.flow.fileMap.reload });
    await waitFor(() => expect(again).toBeEnabled(), { timeout: 4000 });
    expect(screen.queryByRole('button', { name: /\. Validé/ })).not.toBeInTheDocument();
    fireEvent.click(again);
    await screen.findByRole('button', { name: /^Théorème : demo\. Validé/ });
    expect(requests.filter((r) => r.path === '/proof-flow/file').at(-1)!.body.version).toBe(2);
  });

  it('invalidates at once on an edit and sends only the last text', async () => {
    await openMap();
    fireEvent.change(editor(), { target: { value: `${CODE}\n-- 1` } });
    expect(screen.queryByRole('button', { name: /\. Validé/ })).not.toBeInTheDocument();
    expect(screen.getByText(t.flow.staleBanner)).toBeInTheDocument();
    fireEvent.change(editor(), { target: { value: `${CODE}\n-- 2` } });
    await screen.findByRole('button', { name: /^Théorème : demo\. Validé/ }, { timeout: 4000 });
    expect(updates().map((r) => r.body.content)).toEqual([`${CODE}\n-- 2`]);
  });

  it('changes file without being pulled back to the previous one', async () => {
    await openMap();
    fireEvent.change(screen.getByRole('combobox', { name: t.flow.file }), {
      target: { value: 'B.lean' },
    });
    await screen.findByRole('button', { name: /^Théorème : second\. Validé/ }, { timeout: 4000 });
    await new Promise((resolve) => setTimeout(resolve, 200));
    const opened = requests
      .filter((r) => r.path === '/documents/open')
      .map((r) => r.body.relativePath);
    expect(opened).toEqual(['A.lean', 'B.lean']);
  });

  it('keeps the selection when leaving the page and coming back', async () => {
    await openMap();
    fireEvent.click(screen.getByRole('button', { name: /^Étape : constructor/ }));
    fireEvent.click(screen.getAllByRole('button', { name: t.nav.documentation })[0]!);
    fireEvent.click(screen.getAllByRole('button', { name: t.nav.explorer })[0]!);
    const step = await screen.findByRole('button', { name: /^Étape : constructor/ });
    expect(step).toHaveAttribute('aria-pressed', 'true');
  });

  it('reports the loss of the bridge, then offers to reconnect with the text kept', async () => {
    await openMap();
    fireEvent.change(editor(), { target: { value: `${CODE}\n-- kept` } });
    await screen.findByRole('button', { name: /^Théorème : demo\. Validé/ }, { timeout: 4000 });
    healthy = false;
    act(() => {
      FakeSocket.last!.dispatchEvent(new Event('close'));
    });
    expect(await screen.findByText(t.flow.bridgeLost)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /\. Validé/ })).not.toBeInTheDocument();
    expect(requests.filter((r) => r.path === '/sessions/start')).toHaveLength(1);

    healthy = true;
    await waitFor(() => expect(screen.queryByText(t.flow.bridgeLost)).not.toBeInTheDocument(), {
      timeout: 5000,
    });
    // Lean is never restarted without the user.
    expect(requests.filter((r) => r.path === '/sessions/start')).toHaveLength(1);
    expect(editor()).toHaveValue(`${CODE}\n-- kept`);
  });

  it('announces "verified" in the workspace only on the final verdict', async () => {
    await openMap();
    fireEvent.click(screen.getAllByRole('button', { name: t.nav.workbench })[0]!);
    const badge = () => document.querySelector('[data-tour="verification-badge"]');

    push('diagnostics', emptyBatch);
    expect(badge()).toHaveTextContent(t.verification.checking);
    push('verification', { ...verdict('verified_by_lean'), sessionId: 'other' });
    expect(badge()).toHaveTextContent(t.verification.checking);
    push('verification', verdict('verified_by_lean'));
    expect(badge()).toHaveTextContent(t.verification.verified_by_lean);

    push('diagnostics', emptyBatch);
    expect(badge()).toHaveTextContent(t.verification.checking);
    push('verification', verdict('failed_in_lean'));
    expect(badge()).toHaveTextContent(t.verification.failed_in_lean);
  });

  it('keeps a verdict that overtakes the answer carrying the document', async () => {
    const opening = openMap();
    await waitFor(() => expect(requests.some((r) => r.path === '/documents/open')).toBe(true));
    push('verification', verdict('verified_by_lean'));
    await opening;
    fireEvent.click(screen.getAllByRole('button', { name: t.nav.workbench })[0]!);
    expect(document.querySelector('[data-tour="verification-badge"]')).toHaveTextContent(
      t.verification.verified_by_lean,
    );
  });

  it('identifies the page to the bridge, and learns that its session ended meanwhile', async () => {
    await openMap();
    const { clientId } = requests.find((r) => r.path === '/sessions/start')!.body;
    expect(clientId).toMatch(/^[0-9a-f]{32}$/);
    const first = FakeSocket.last!;
    expect(new URL(first.url).searchParams.get('client')).toBe(clientId);
    act(() => {
      first.dispatchEvent(new Event('close'));
    });
    await waitFor(() => expect(FakeSocket.last).not.toBe(first));
    push('activeSessions', { sessionIds: ['s1'] });
    expect(screen.queryByText(t.flow.noSession)).not.toBeInTheDocument();
    push('activeSessions', { sessionIds: [] });
    expect(await screen.findByText(t.flow.noSession)).toBeInTheDocument();
  });

  it('explains that Lean stopped at the header of the file, then recovers', async () => {
    await openMap();
    headerFailed = true;
    fireEvent.change(editor(), { target: { value: `import Nope\n${CODE}` } });
    await waitFor(() => expect(updates()).toHaveLength(1), { timeout: 4000 });
    const failure = {
      id: 'd',
      documentUri: A_URI,
      documentVersion: 2,
      range: at(0, 0, 6),
      severity: 'error',
      message: "unknown module prefix 'Nope'",
      source: 'Lean 4',
      origin: 'lean-lsp',
      code: null,
      receivedAt: CAPTURED,
    };
    push('diagnostics', { ...emptyBatch, version: 2, diagnostics: [failure] });
    const reading = await screen.findByRole(
      'button',
      { name: /Lecture et imports\s*échouée/ },
      { timeout: 4000 },
    );
    expect(screen.getAllByText(t.flow.sync['header-failed']).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('region', { name: t.flow.stages.title })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Noyau\s*non applicable/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /\. Validé/ })).toBeNull();
    fireEvent.click(reading);
    expect(screen.getByText("unknown module prefix 'Nope'")).toBeInTheDocument();

    headerFailed = false;
    fireEvent.change(editor(), { target: { value: CODE } });
    await screen.findByRole('button', { name: /^Théorème : demo\. Validé/ }, { timeout: 4000 });
    expect(screen.queryByText(t.flow.sync['header-failed'])).toBeNull();
  });

  it('needs no AI: the map never calls it', async () => {
    await openMap();
    expect(requests.some((r) => r.path === '/ai/explain')).toBe(false);
  });
});

const COMMAND = { marksUnknownNames: true, parse: [], elaboration: [] };
const withDependencies = (
  flow: ValidationFlow,
  axioms: string[] = [],
  change: Partial<DependencyObservation> = {},
) =>
  attachAnalysis(
    flow,
    {
      command: COMMAND,
      observation: {
        leanVersion: '4.0.0',
        name: 'demo',
        kind: 'theorem',
        hasValue: true,
        incomplete: false,
        kernel: { verdict: 'accepted' },
        axioms,
        dependencyCount: 1,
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
            signature: 'And.intro {a b : Prop} : a → b → a ∧ b',
          },
        ],
        capturedAt: '2026-01-01T00:00:01.000Z',
        ...change,
      },
    },
    CODE,
  );

describe('useFlowDependencies', () => {
  const point = (version: number): LeanSyncPoint => ({
    sessionId: 's',
    relativePath: 'A.lean',
    uri: 'file:///A.lean',
    version,
    content: CODE,
  });
  const target: FlowTarget = { relativePath: 'A.lean', name: 'demo', occurrence: 0 };

  it('runs only on request and completes the displayed version', async () => {
    const analyse = vi.fn(async () => withDependencies(makeFlow()));
    const bridge = { getValidationFlowWithDependencies: analyse };
    const props = { bridge, syncPoint: point(1), target, flow: makeFlow() };
    const { result } = renderHook(() => useFlowDependencies(props));
    expect(analyse).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('idle');
    act(() => result.current.analyse());
    expect(result.current.phase).toBe('running');
    await waitFor(() => expect(result.current.phase).toBe('done'));
    expect(result.current.flow!.dependencies).toMatchObject({ total: 1 });
  });

  it('aborts on an edit and ignores the late answer', async () => {
    let answer: (flow: ValidationFlow) => void = () => {};
    let signal: AbortSignal | undefined;
    const bridge = {
      getValidationFlowWithDependencies: vi.fn((_s, _p, _q, given?: AbortSignal) => {
        signal = given;
        return new Promise<ValidationFlow>((resolve) => (answer = resolve));
      }),
    };
    const { result, rerender } = renderHook((props) => useFlowDependencies(props), {
      initialProps: { bridge, syncPoint: point(1), target, flow: makeFlow() },
    });
    act(() => result.current.analyse());
    const next = makeFlow({ version: 2 });
    rerender({ bridge, syncPoint: point(2), target, flow: next });
    expect(signal!.aborted).toBe(true);
    await act(async () => answer(withDependencies(makeFlow())));
    expect(result.current.phase).toBe('idle');
    expect(result.current.flow).toBe(next);
  });

  it('reports a refusal and keeps the map of the Lean server', async () => {
    const bridge = {
      getValidationFlowWithDependencies: vi.fn(async () => {
        throw new BridgeHttpError('no', 422, 'DEPENDENCIES_MISMATCH');
      }),
    };
    const props = { bridge, syncPoint: point(1), target, flow: makeFlow() };
    const { result } = renderHook(() => useFlowDependencies(props));
    act(() => result.current.analyse());
    await waitFor(() => expect(result.current.phase).toBe('error'));
    expect(result.current.errorCode).toBe('DEPENDENCIES_MISMATCH');
    expect(result.current.flow).toBe(props.flow);
  });
});

describe('useProjectGraph', () => {
  const pending = () => {
    const calls: Array<{ signal: AbortSignal; answer: (graph: ProjectGraph) => void }> = [];
    const request = (signal: AbortSignal) =>
      new Promise<ProjectGraph>((answer) => calls.push({ signal, answer }));
    return { calls, request };
  };
  const base = { subject: 's', revision: 1 as unknown, isDisplayed: true, onSessionLost: vi.fn() };

  it('loads alone when asked to, again at each display, and cancels on leaving', async () => {
    const { calls, request } = pending();
    const { result, rerender } = renderHook((props) => useProjectGraph(props), {
      initialProps: { ...base, auto: true, request },
    });
    expect(result.current.phase).toBe('running');
    rerender({ ...base, auto: true, request, isDisplayed: false });
    expect(calls[0]!.signal.aborted).toBe(true);
    await act(async () => calls[0]!.answer(projectGraph()));
    expect(result.current.graph).toBeNull();
    rerender({ ...base, auto: true, request });
    expect(calls).toHaveLength(2);
    await act(async () => calls[1]!.answer(projectGraph()));
    expect(result.current).toMatchObject({ phase: 'done', graph: { freshness: 'current' } });
  });

  it('marks the map stale for another revision and drops it for another subject', async () => {
    const { calls, request } = pending();
    const props = { ...base, auto: false, request };
    const { result, rerender } = renderHook((given) => useProjectGraph(given), {
      initialProps: props,
    });
    expect(result.current.phase).toBe('idle');
    act(() => result.current.load());
    await act(async () => calls[0]!.answer(fileGraph('A.lean', 1)));
    expect(result.current.phase).toBe('done');
    rerender({ ...props, revision: null });
    expect(result.current).toMatchObject({ phase: 'unavailable', graph: { freshness: 'stale' } });
    rerender({ ...props, revision: 2 });
    expect(result.current).toMatchObject({ phase: 'idle', graph: { freshness: 'stale' } });
    rerender({ ...props, subject: 'other', revision: 2 });
    expect(result.current.graph).toBeNull();
  });

  it('gives the project map a new revision after a sync or a save, not otherwise', () => {
    const files = [{ relativePath: 'A.lean', sizeBytes: 12 }];
    const at = projectMapRevision('s', { relativePath: 'A.lean', version: 2 }, files);
    expect(projectMapRevision('s', { relativePath: 'A.lean', version: 2 }, [...files])).toBe(at);
    // Lean got another text of a file: its imports may differ.
    expect(projectMapRevision('s', { relativePath: 'A.lean', version: 3 }, files)).not.toBe(at);
    // Saved (another size), added or removed file.
    expect(
      projectMapRevision('s', { relativePath: 'A.lean', version: 2 }, [
        { relativePath: 'A.lean', sizeBytes: 40 },
      ]),
    ).not.toBe(at);
    expect(
      projectMapRevision('s', { relativePath: 'A.lean', version: 2 }, [
        ...files,
        { relativePath: 'B.lean', sizeBytes: 1 },
      ]),
    ).not.toBe(at);
    expect(projectMapRevision(null, null, files)).toBeNull();
  });

  it('reports a refusal and the end of the session', async () => {
    const onSessionLost = vi.fn();
    const request = async () => {
      throw new BridgeHttpError('gone', 404, 'SESSION_NOT_FOUND');
    };
    const props = { ...base, auto: true, request, onSessionLost };
    const { result } = renderHook(() => useProjectGraph(props));
    await waitFor(() => expect(result.current.phase).toBe('error'));
    expect(result.current.errorCode).toBe('SESSION_NOT_FOUND');
    expect(onSessionLost).toHaveBeenCalledOnce();
  });
});

describe('dependencies on the map', () => {
  const Map = ({ flow }: { flow: ValidationFlow }) => {
    const [selection, setSelection] = useState<FlowSelection | null>(null);
    return (
      <ValidationFlowMap
        flow={flow}
        selection={selection}
        onSelect={setSelection}
        collapsed={new Set()}
        onCollapsedChange={vi.fn()}
        initialViewport={null}
        onViewportChange={vi.fn()}
        onShowInCode={vi.fn()}
        onOpenWorkbench={vi.fn()}
        t={t.flow}
      />
    );
  };

  it('names the use, the module and the origin of a constant', () => {
    render(<Map flow={withDependencies(makeFlow())} />);
    fireEvent.click(screen.getByRole('button', { name: /^Constructeur : And\.intro/ }));
    const details = screen.getByRole('complementary');
    expect(details).toHaveTextContent('Dans la preuve');
    expect(details).toHaveTextContent('Init.Prelude');
    expect(details).toHaveTextContent(t.flow.rules['constant-in-term']);
  });

  it('lists the axioms in the verdict and announces a hidden sorry', () => {
    const flow = withDependencies(makeFlow(), ['sorryAx', 'propext']);
    render(<Map flow={flow} />);
    fireEvent.click(screen.getByRole('button', { name: /^Verdict de Lean/ }));
    expect(screen.getByRole('complementary')).toHaveTextContent('propext (standard)');
    render(
      <DependencyBar
        flow={flow}
        phase="done"
        errorCode={null}
        onAnalyse={vi.fn()}
        onCancel={vi.fn()}
        t={t.flow}
      />,
    );
    expect(screen.getByText(t.flow.dependencies.sorry, { exact: false })).toBeInTheDocument();
    expect(screen.queryByText(t.flow.dependencies.clean)).toBeNull();
  });
});

describe('stages of the validation', () => {
  const s = t.flow.stages;
  const buttons = () => screen.getAllByRole('button', { expanded: false });
  const bar = (flow: ValidationFlow) => (
    <DependencyBar
      flow={flow}
      phase="done"
      errorCode={null}
      onAnalyse={vi.fn()}
      onCancel={vi.fn()}
      t={t.flow}
    />
  );

  it('names the seven stages and their outcome in words, and that the order is simplified', () => {
    render(<StageBand stages={makeFlow().stages} t={t.flow} />);
    expect(buttons().map((button) => button.textContent)).toEqual([
      'Lecture et importsconfirmée',
      'Analyse syntaxiqueconfirmée',
      'Résolution des nomsconfirmée',
      'Élaborationconfirmée',
      'Termenon observable',
      'Noyaunon observable',
      'Diagnosticsconfirmée',
    ]);
    expect(screen.getByText(s.order)).toHaveTextContent('Ordre simplifié');
  });

  it('explains a stage, with its provenance and its teaching note apart', () => {
    render(<StageBand stages={makeFlow().stages} t={t.flow} />);
    const kernel = screen.getByRole('button', { name: /Noyau/ });
    fireEvent.click(kernel);
    expect(kernel).toHaveAttribute('aria-expanded', 'true');
    const detail = document.getElementById(kernel.getAttribute('aria-controls')!)!;
    expect(detail).toHaveTextContent(s.reasons['needs-analysis']);
    expect(detail).toHaveTextContent(t.flow.provenance.unavailable);
    expect(detail).toHaveTextContent(`${t.flow.statuses.pedagogical} · ${s.help.kernel}`);
    fireEvent.click(kernel);
    expect(kernel).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText(s.open)).toBeInTheDocument();
  });

  it('shows the messages of Lean and leads to their place', () => {
    const position = { line: 2, character: 8 };
    const parse = [{ position, text: "unexpected token 'theorem'", unknownName: false }];
    const flow = attachAnalysis(
      makeFlow(),
      { command: { ...COMMAND, parse }, observation: null },
      CODE,
    );
    const show = vi.fn();
    const { rerender } = render(<StageBand stages={flow.stages} onShowInCode={show} t={t.flow} />);
    fireEvent.click(screen.getByRole('button', { name: /Analyse syntaxique\s*échouée/ }));
    expect(screen.getByText("unexpected token 'theorem'")).toBeInTheDocument();
    expect(screen.getByText(/ligne 3/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: t.flow.inspector.showInCode }));
    expect(show).toHaveBeenCalledWith(position);
    rerender(<StageBand stages={flow.stages} t={t.flow} />);
    expect(screen.queryByRole('button', { name: t.flow.inspector.showInCode })).toBeNull();
  });

  it('announces a refusal of the kernel, never as a clean result', () => {
    const kernel = { verdict: 'refused' as const, constant: 'fake', text: '(kernel) mismatch' };
    const flow = withDependencies(makeFlow(), [], { kernel });
    render(
      <>
        {bar(flow)}
        <StageBand stages={flow.stages} t={t.flow} />
      </>,
    );
    expect(
      screen.getByText(t.flow.dependencies.refused.replace('{name}', 'fake')),
    ).toBeInTheDocument();
    expect(screen.queryByText(t.flow.dependencies.clean)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Noyau\s*échouée/ }));
    expect(screen.getByText(/Le noyau refuse « fake »/)).toBeInTheDocument();
    expect(screen.getByText('(kernel) mismatch')).toBeInTheDocument();
  });

  it('says that the dependencies of an anonymous declaration stay unknown', () => {
    render(bar(attachAnalysis(makeFlow(), { command: COMMAND, observation: null }, CODE)));
    expect(screen.getByText(t.flow.dependencies.noConstant)).toBeInTheDocument();
    expect(screen.queryByText(t.flow.dependencies.clean)).toBeNull();
  });

  it('is translated: no text of one language in the other', () => {
    const english = getDictionary('en').flow;
    render(<StageBand stages={makeFlow().stages} t={english} />);
    expect(buttons()[5]).toHaveTextContent('Kernelnot observable');
    for (const id of Object.keys(s.reasons) as (keyof typeof s.reasons)[]) {
      expect(english.stages.reasons[id], id).not.toBe(s.reasons[id]);
    }
  });
});

describe('search, filters, overview and levels of detail', () => {
  const s = t.flow.search;
  const Map = ({
    flow = makeFlow(),
    folded = [] as string[],
    level = 'intermediate' as DisclosureLevel,
  }) => {
    const [selection, setSelection] = useState<FlowSelection | null>(null);
    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set(folded));
    return (
      <ValidationFlowMap
        flow={flow}
        selection={selection}
        onSelect={setSelection}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        initialViewport={null}
        onViewportChange={() => {}}
        onShowInCode={() => {}}
        onOpenWorkbench={() => {}}
        level={level}
        t={t.flow}
      />
    );
  };
  const field = () => screen.getByRole('textbox', { name: s.label });
  const type = (value: string) => fireEvent.change(field(), { target: { value } });
  const nodes = () => [...document.querySelectorAll<HTMLElement>('[data-flow-node]')];
  const dimmed = () => nodes().filter((n) => n.getAttribute('aria-label')!.includes(s.dimmed));
  const selected = () => document.querySelector('[data-flow-node][aria-pressed=true]');

  it('dims the other elements, removes none, and goes through the results', () => {
    render(<Map />);
    const total = nodes().length;
    expect(dimmed()).toHaveLength(0);
    type('EXACT');
    expect(nodes()).toHaveLength(total);
    expect(dimmed()).toHaveLength(total - 2);
    expect(screen.getByText('Résultats : 2')).toBeInTheDocument();
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(selected()).toHaveAccessibleName(/^Étape : exact hP/);
    expect(screen.getByText('Résultat 1 sur 2')).toBeInTheDocument();
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(selected()).toHaveAccessibleName(/^Étape : exact hQ/);
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(selected()).toHaveAccessibleName(/^Étape : exact hP/);
    fireEvent.click(screen.getByRole('button', { name: s.previous }));
    expect(selected()).toHaveAccessibleName(/^Étape : exact hQ/);
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(dimmed()).toHaveLength(0);
    expect(nodes()).toHaveLength(total);
  });

  it('finds an element in a folded branch and unfolds only what hides it', () => {
    const step = makeFlow().nodes.find((n) => n.label.startsWith('constructor'))!;
    render(<Map folded={[step.id]} />);
    expect(screen.queryByRole('button', { name: /^Étape : exact hQ/ })).toBeNull();
    type('exact hQ');
    expect(screen.getByText('Résultats : 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: s.next }));
    expect(selected()).toHaveAccessibleName(/^Étape : exact hQ/);
  });

  it('filters by family and status, says so once closed, and clears', () => {
    render(<Map />);
    const open = screen.getByRole('button', { name: s.filters });
    fireEvent.click(open);
    fireEvent.click(
      within(screen.getByRole('group', { name: s.family })).getByRole('button', {
        name: s.families.goal,
      }),
    );
    expect(nodes().length - dimmed().length).toBe(3);
    fireEvent.click(open);
    expect(screen.getByRole('button', { name: 'Filtres (1)' })).toBeInTheDocument();
    type('introuvable');
    expect(screen.getByText(s.none)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: s.next })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: s.clear }));
    expect(dimmed()).toHaveLength(0);
  });

  it('keeps showing a filter whose value left the map', () => {
    const { rerender } = render(<Map flow={withDependencies(makeFlow())} />);
    fireEvent.click(screen.getByRole('button', { name: s.filters }));
    fireEvent.click(screen.getByRole('button', { name: s.families.dependency }));
    rerender(<Map flow={makeFlow({ version: 2 })} />);
    expect(screen.getByText(s.none)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: s.families.dependency })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('is reached with "/" and does not steal the keys typed in the field', () => {
    render(<Map />);
    fireEvent.keyDown(nodes()[0]!, { key: '/' });
    expect(document.activeElement).toBe(field());
    const count = nodes().length;
    fireEvent.keyDown(field(), { key: 'c' });
    expect(nodes()).toHaveLength(count);
  });

  it('matches words, accents and symbols as a reader expects', () => {
    const all = makeFlow().nodes;
    const find = (change: Partial<FlowFilters>) =>
      matchNodes(all, { ...NO_FILTERS, ...change }, t.flow).map((n) => n.kind);
    expect(find({ query: 'theoreme' })).toEqual(['theorem']);
    expect(find({ query: 'hp : p', families: new Set(['goal']) }).length).toBe(3);
    expect(find({ query: 'exact hp' })).toEqual(['step']);
    expect(find({ query: 'hp exact' })).toEqual(['step']);
    expect(find({ query: '   ' })).toHaveLength(all.length);
    const unequal = all.map((n) => ({ ...n, label: 'a ≠ b' }));
    const one = [{ ...unequal.find((n) => n.kind === 'step')!, code: null }];
    expect(matchNodes(one, { ...NO_FILTERS, query: '≠' }, t.flow)).toHaveLength(1);
    expect(matchNodes(one, { ...NO_FILTERS, query: '=' }, t.flow)).toHaveLength(0);
  });

  it('shows the overview only when part of the map is out of sight', () => {
    render(<Map />);
    const map = () => document.querySelector('[data-flow-minimap]');
    const zoomIn = screen.getByRole('button', { name: t.flow.canvas.zoomIn });
    for (let i = 0; i < 4; i += 1) fireEvent.click(zoomIn);
    const before = nodes()[0]!.parentElement!.parentElement!.style.transform;
    fireEvent.pointerDown(map()!.querySelector('svg')!, { clientX: 5, clientY: 100, pointerId: 1 });
    expect(nodes()[0]!.parentElement!.parentElement!.style.transform).not.toBe(before);
    const toggle = screen.getByRole('button', { name: t.flow.canvas.miniMap });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle);
    expect(map()).toBeNull();
  });

  it('can be used with the keyboard and says what is in sight', () => {
    render(<Map />);
    const zoomIn = screen.getByRole('button', { name: t.flow.canvas.zoomIn });
    for (let i = 0; i < 4; i += 1) fireEvent.click(zoomIn);
    const overview = screen.getByRole('group', { name: t.flow.canvas.miniMap });
    expect(overview).toHaveAttribute('tabindex', '0');
    expect(overview).toHaveAccessibleDescription(t.flow.canvas.miniMapKeys);
    const position = () =>
      overview.querySelector('[data-flow-minimap-position]')!.textContent ?? '';
    // Quiet until focused: the map's own moves are not read out.
    expect(position()).toBe('');
    fireEvent.focus(overview);
    expect(position()).toMatch(/^Partie visible : \d+ élément\(s\) sur \d+, de \d+ à \d+ %/);

    const transform = () => nodes()[0]!.parentElement!.parentElement!.style.transform;
    const before = transform();
    fireEvent.keyDown(overview, { key: 'ArrowRight' });
    expect(transform()).not.toBe(before);
    const once = transform();
    fireEvent.keyDown(overview, { key: 'ArrowRight', shiftKey: true });
    expect(transform()).not.toBe(once);
    fireEvent.blur(overview);
    expect(position()).toBe('');
  });

  it('draws every mark of the overview with enough contrast', () => {
    // Below 3:1 on white or on slate-900 (WCAG 1.4.11), measured for the palette.
    const tooPale =
      /(^|\s)(fill-amber-500|fill-slate-300|fill-slate-400|dark:fill-slate-600|dark:fill-slate-500)(\s|$)/;
    for (const classes of Object.values(MINIMAP_FILLS)) {
      expect(classes).not.toMatch(tooPale);
    }
    // Not applicable differs from unverified by its shape: drawn hollow.
    expect(MINIMAP_FILLS['not-applicable']).toContain('fill-transparent');
  });

  it('folds technical details for beginners and adds raw data for experts', () => {
    const { rerender } = render(<Map level="discovery" />);
    fireEvent.click(screen.getByRole('button', { name: /^But initial/ }));
    const panel = () => screen.getByRole('complementary', { name: t.flow.inspector.title });
    const folded = screen.getByText(t.flow.inspector.technicalDetails).closest('details')!;
    expect(folded.open).toBe(false);
    expect(folded).toHaveTextContent(t.flow.inspector.confidence);
    // Never hidden, whatever the level: status, provenance and teaching note.
    const open = () => panel().textContent!.replace(folded.textContent!, '');
    expect(open()).toContain(t.flow.statuses.validated);
    expect(open()).toContain(t.flow.provenance['lean-direct']);
    expect(open()).toContain(t.flow.inspector.reading);

    rerender(<Map level="intermediate" />);
    expect(panel()).not.toHaveTextContent(t.flow.inspector.technicalDetails);
    expect(panel()).not.toHaveTextContent('mvarId');
    rerender(<Map level="expert" />);
    expect(panel()).toHaveTextContent(t.flow.inspector.rawData);
    expect(panel()).toHaveTextContent('mvarId 0');
    expect(panel()).toHaveTextContent('rule reported-by-lean');
  });
});
