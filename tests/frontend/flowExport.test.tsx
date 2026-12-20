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

  it('compares with an earlier version, and leads to the changed element', async () => {
    const { fireEvent, render, screen, within } = await import('@testing-library/react');
    const { VersionComparison } = await import('@lvl/visualizations');
    const { vi } = await import('vitest');
    const before = flowOf(['constructor', 'exact hP', 'exact hQ']);
    const after = flowOf(['constructor', 'exact hQ', 'exact hQ'], { version: 2, error: true });
    const select = vi.fn();
    const { rerender } = render(
      <VersionComparison versions={[before]} current={after} onSelectNode={select} t={t} />,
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
    rerender(<VersionComparison versions={[before]} current={null} onSelectNode={select} t={t} />);
    expect(screen.getByText(t.compare.waiting)).toBeInTheDocument();
    rerender(<VersionComparison versions={[]} current={after} onSelectNode={select} t={t} />);
    expect(screen.queryByRole('region', { name: t.compare.title })).toBeNull();
  });
});
