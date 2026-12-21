// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import { buildProjectGraph, type ValidationFlow } from '@lvl/proof-model';
import { flowOf } from '../fixtures/flows';
import {
  buildScene,
  exportFileName,
  layoutFlow,
  layoutGraph,
  mapToJson,
  pngScale,
  sceneToSvg,
} from '@lvl/visualizations';

const t = getDictionary('fr').flow;

const project = buildProjectGraph({
  leanVersion: '4',
  capturedAt: '2026-01-01T00:00:00.000Z',
  files: [
    {
      relativePath: 'A <&> "x".lean',
      readable: true,
      headerError: false,
      imports: [{ module: 'B', relativePath: 'B.lean', found: true }],
    },
    { relativePath: 'B.lean', readable: true, headerError: false, imports: [] },
  ],
});

describe('exports of a map', () => {
  it('draws a standalone SVG where texts of Lean cannot become markup', () => {
    const svg = sceneToSvg(buildScene(project, layoutGraph(project), t));
    const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml');
    expect(parsed.querySelector('parsererror')).toBeNull();
    expect(parsed.documentElement.tagName).toBe('svg');
    expect(svg).toContain('A &lt;&amp;&gt; &quot;x&quot;.lean');
    expect(svg).not.toContain('<&>');
    expect(svg).not.toMatch(/<script|href=|xlink|<image|https?:\/\/(?!www\.w3\.org)/);
    expect(svg).toContain(t.export.notAProof);
  });

  it('says that statuses are withdrawn on a stale map', () => {
    const stale = { ...project, freshness: 'stale' as const };
    expect(sceneToSvg(buildScene(stale, layoutGraph(stale), t))).toContain(t.export.stale);
  });

  it('keeps folded branches folded, and says how much they hide', () => {
    const flow = flowOf(['constructor', 'exact hP', 'exact hQ']);
    const step = flow.nodes.find((n) => n.label === 'constructor')!;
    const whole = sceneToSvg(buildScene(flow, layoutFlow(flow, new Set()), t));
    const folded = sceneToSvg(buildScene(flow, layoutFlow(flow, new Set([step.id])), t));
    expect(whole).toContain('exact hQ');
    expect(folded).not.toContain('exact hQ');
    expect(folded).toMatch(/\+ \d+ masqués/);
  });

  it('writes JSON without the address of the folder, and keeps the rest', () => {
    const flow = {
      documentUri: 'file:///home/someone/secret/A.lean',
      relativePath: 'A.lean',
      diagnostics: [{ documentUri: 'file:///home/someone/secret/A.lean', message: 'x' }],
    } as unknown as ValidationFlow;
    const text = mapToJson(flow, '2026-01-01T00:00:00.000Z');
    expect(text).not.toContain('/home/someone');
    expect(JSON.parse(text)).toEqual({
      format: 'lean-visual-lab/validation-map',
      formatVersion: 1,
      exportedAt: '2026-01-01T00:00:00.000Z',
      map: { relativePath: 'A.lean', diagnostics: [{ message: 'x' }] },
    });
  });

  it('attaches the explanations of the AI apart from the map', () => {
    const flow = flowOf(['constructor', 'exact hP', 'exact hQ']);
    const node = flow.nodes.find((n) => n.label === 'exact hP')!;
    const explanations = [
      {
        nodeId: node.id,
        text: `First <b>line</b>\n${'word '.repeat(200)}`,
        model: 'vendor/model',
        forEarlierVersion: true,
      },
      { nodeId: 'gone', text: 'NOT EXPORTED', model: null, forEarlierVersion: false },
    ];
    const layout = layoutFlow(flow, new Set());
    const plain = buildScene(flow, layout, t);
    const scene = buildScene(flow, layout, t, explanations);
    // The map itself is drawn exactly as without them.
    expect(scene.shapes.slice(0, plain.shapes.length)).toEqual(
      plain.shapes.map((shape) =>
        shape === plain.shapes[0] ? { ...shape, height: scene.height } : shape,
      ),
    );
    const svg = sceneToSvg(scene);
    expect(svg).toContain(t.export.aiTitle);
    expect(svg).toContain(t.export.aiEarlier);
    expect(svg).toContain('First &lt;b&gt;line&lt;/b&gt;');
    expect(svg).not.toContain('NOT EXPORTED');
    for (const shape of scene.shapes) {
      expect('y' in shape ? shape.y : 0).toBeLessThanOrEqual(scene.height);
    }
    const json = JSON.parse(mapToJson(flow, 'now', explanations.slice(0, 1)));
    expect(JSON.stringify(json.map)).not.toContain('First');
    expect(json.aiExplanations).toEqual([
      { ...explanations[0], origin: 'ai-proposal', verifiedByLean: false },
    ]);
    expect(mapToJson(flow, 'now')).not.toContain('aiExplanations');
  });

  it('names files safely and bounds the size of a PNG', () => {
    const now = new Date(2026, 0, 2, 3, 4, 5);
    expect(exportFileName('Phase0Demo.and_intro', 'png', now)).toBe(
      'Phase0Demo.and_intro-20260102-030405.png',
    );
    expect(exportFileName('../../etc/passwd', 'svg', now)).toBe('etc-passwd-20260102-030405.svg');
    expect(exportFileName('∀ x, x = x', 'json', now)).toBe('x-x-x-20260102-030405.json');
    expect(pngScale({ width: 1000, height: 800 })).toBe(2);
    const huge = { width: 20_000, height: 30_000 };
    expect(pngScale(huge) * huge.height).toBeLessThanOrEqual(8000);
    expect(pngScale(huge) ** 2 * huge.width * huge.height).toBeLessThanOrEqual(40_000_001);
  });
});

describe('export menu and comparison panel', () => {
  it('prepares a file on request only, and says what it holds', async () => {
    const { fireEvent, render, screen } = await import('@testing-library/react');
    const { ValidationFlowMap } = await import('@lvl/visualizations');
    const { vi } = await import('vitest');
    const created: Blob[] = [];
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: (blob: Blob) => (created.push(blob), 'blob:x'),
      revokeObjectURL: () => {},
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const flow = flowOf(['constructor', 'exact hP', 'exact hQ']);
    render(
      <ValidationFlowMap
        flow={flow}
        selection={null}
        onSelect={() => {}}
        collapsed={new Set()}
        onCollapsedChange={() => {}}
        initialViewport={null}
        onViewportChange={() => {}}
        onShowInCode={() => {}}
        onOpenWorkbench={() => {}}
        t={t}
      />,
    );
    expect(created).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: t.export.title }));
    expect(screen.getByText(t.export.privacy)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^json/i }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(created[0]!.type).toBe('application/json');
    expect(await created[0]!.text()).not.toContain('/home/someone');
    expect(screen.getByText(/^Fichier préparé : demo-\d{8}-\d{6}\.json$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^svg/i }));
    expect(created[1]!.type).toBe('image/svg+xml');
    fireEvent.keyDown(screen.getByRole('button', { name: /^svg/i }), { key: 'Escape' });
    expect(screen.queryByText(t.export.privacy)).toBeNull();
    vi.unstubAllGlobals();
    click.mockRestore();
  });

  it('leaves the explanations of the AI out when asked to', async () => {
    const { fireEvent, render, within } = await import('@testing-library/react');
    const { FlowExport } =
      await import('../../packages/visualizations/src/ValidationFlowMap/FlowExport');
    const { vi } = await import('vitest');
    const created: Blob[] = [];
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: (blob: Blob) => (created.push(blob), 'blob:x'),
      revokeObjectURL: () => {},
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const flow = flowOf(['trivial']);
    const { container } = render(
      <FlowExport
        flow={flow}
        layout={layoutFlow(flow, new Set())}
        explanations={[
          { nodeId: flow.nodes[0]!.id, text: 'AI TEXT', model: null, forEarlierVersion: false },
        ]}
        t={t}
      />,
    );
    const screen = within(container);
    fireEvent.click(screen.getByRole('button', { name: t.export.title }));
    fireEvent.click(screen.getByRole('button', { name: /^json/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: /explications de l’IA \(1\)/ }));
    fireEvent.click(screen.getByRole('button', { name: /^json/i }));
    expect(await created[0]!.text()).toContain('AI TEXT');
    expect(await created[1]!.text()).not.toContain('AI TEXT');
    vi.unstubAllGlobals();
    click.mockRestore();
  });

  it('compares with an earlier version, and leads to the changed element', async () => {
    const { fireEvent, render, screen, within } = await import('@testing-library/react');
    const { VersionComparison } = await import('@lvl/visualizations');
    const { vi } = await import('vitest');
    const before = flowOf(['constructor', 'exact hP', 'exact hQ']);
    const after = flowOf(['constructor', 'exact hQ', 'exact hQ'], { version: 2, error: true });
    const select = vi.fn();
    const kept = { isKept: true, onForget: vi.fn() };
    const { rerender } = render(
      <VersionComparison
        versions={[before]}
        current={after}
        onSelectNode={select}
        {...kept}
        t={t}
      />,
    );
    const toggle = screen.getByRole('button', { name: new RegExp(t.compare.title) });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    const panel = within(screen.getByRole('region', { name: t.compare.title }));
    expect(panel.getByText(t.compare.intro)).toBeInTheDocument();
    expect(panel.getByText(t.compare.statementSame)).toBeInTheDocument();
    expect(panel.getAllByText(/Retiré :/).length).toBeGreaterThan(0);
    expect(panel.getAllByText(t.compare.notAnalysed)).toHaveLength(2);
    fireEvent.click(panel.getAllByRole('button', { name: /Ajouté : exact hQ/ })[0]!);
    expect(after.nodes.find((n) => n.id === select.mock.calls[0]![0])!.label).toBe('exact hQ');
    expect(panel.getByText(t.compare.kept)).toBeInTheDocument();
    fireEvent.click(panel.getByRole('button', { name: t.compare.forgetAll }));
    fireEvent.click(panel.getByRole('button', { name: t.compare.forget }));
    expect(kept.onForget.mock.calls).toEqual([[true], [false]]);
    rerender(
      <VersionComparison
        versions={[before]}
        current={null}
        onSelectNode={select}
        {...kept}
        t={t}
      />,
    );
    expect(screen.getByText(t.compare.waiting)).toBeInTheDocument();
    rerender(
      <VersionComparison versions={[]} current={after} onSelectNode={select} {...kept} t={t} />,
    );
    expect(screen.queryByRole('region', { name: t.compare.title })).toBeNull();
  });
});

describe('explanation of an element by the AI', () => {
  it('is a proposal apart from Lean, says what it sends, and tells an outdated text', async () => {
    const { fireEvent, render, screen } = await import('@testing-library/react');
    const { FlowAiExplanation } = await import('../../apps/web/src/components/FlowAiExplanation');
    const { vi } = await import('vitest');
    const flow = flowOf(['constructor', 'exact hP', 'exact hQ']);
    const step = flow.nodes.find((node) => node.label === 'exact hP')!;
    const onExplain = vi.fn();
    const props = {
      node: step,
      canExplain: true,
      configured: true,
      model: 'vendor/model:free',
      stored: null,
      isBusy: false,
      errorCode: null,
      onExplain,
      t,
    };
    const { rerender } = render(<FlowAiExplanation {...props} />);
    expect(screen.getByText(t.provenance['ai-proposal'])).toBeInTheDocument();
    expect(screen.getByText(/Envoyé à OpenRouter/)).toHaveTextContent('vendor/model:free');
    fireEvent.click(screen.getByRole('button', { name: t.ai.explain }));
    expect(onExplain).toHaveBeenCalledTimes(1);

    const stored = {
      explanation: {
        id: 'e',
        targetId: step.id,
        language: 'fr' as const,
        title: 'demo',
        body: 'Cette tactique ferme le but P.',
        origin: 'ai-proposal' as const,
        isFormalProof: false as const,
      },
      documentVersion: step.documentVersion,
      code: step.code,
      model: 'vendor/model:free',
    };
    rerender(<FlowAiExplanation {...props} stored={stored as never} />);
    expect(screen.getByText('Cette tactique ferme le but P.')).toBeInTheDocument();
    expect(screen.getByText(/non vérifiée par Lean/)).toBeInTheDocument();
    expect(screen.queryByText(t.ai.outdated)).toBeNull();
    expect(screen.getByRole('button', { name: t.ai.again })).toBeInTheDocument();
    rerender(<FlowAiExplanation {...props} stored={{ ...stored, code: 'exact hQ' } as never} />);
    expect(screen.getByText(t.ai.outdated)).toBeInTheDocument();

    rerender(<FlowAiExplanation {...props} errorCode="AI_RATE_LIMITED" />);
    expect(screen.getByRole('alert')).toHaveTextContent(t.ai.errors.AI_RATE_LIMITED);
    rerender(<FlowAiExplanation {...props} canExplain={false} />);
    expect(screen.queryByRole('button', { name: t.ai.explain })).toBeNull();
    expect(screen.getByText(t.ai.unavailable)).toBeInTheDocument();
    rerender(<FlowAiExplanation {...props} configured={false} />);
    expect(screen.getByText(t.ai.notConfigured)).toBeInTheDocument();
  });

  it('is offered in the details of an element of the map, never on a relation', async () => {
    const { fireEvent, render, screen } = await import('@testing-library/react');
    const { ValidationFlowMap } = await import('@lvl/visualizations');
    const flow = flowOf(['constructor', 'exact hP', 'exact hQ']);
    const step = flow.nodes.find((node) => node.label === 'exact hP')!;
    const edge = flow.edges[0]!;
    const base = {
      flow,
      onSelect: () => {},
      collapsed: new Set<string>(),
      onCollapsedChange: () => {},
      initialViewport: null,
      onViewportChange: () => {},
      onShowInCode: () => {},
      onOpenWorkbench: () => {},
      nodeExtra: (node: { id: string }) => <p>extra for {node.id}</p>,
      t,
    };
    const { rerender } = render(
      <ValidationFlowMap {...base} selection={{ type: 'node', id: step.id }} />,
    );
    expect(screen.getByText(`extra for ${step.id}`)).toBeInTheDocument();
    rerender(<ValidationFlowMap {...base} selection={{ type: 'edge', id: edge.id }} />);
    expect(screen.queryByText(/extra for/)).toBeNull();
    void fireEvent;
  });
});
