// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { flowTranslations } from '@lvl/i18n';
import { buildProjectGraph } from '@lvl/proof-model';
import { FlowInspector } from '../../packages/visualizations/src/ValidationFlowMap/FlowInspector';

const t = flowTranslations.fr;

describe('what a map covers', () => {
  afterEach(cleanup);

  it('counts the files shown, unreadable and with an unreadable header', () => {
    const graph = buildProjectGraph({
      leanVersion: '4.14.0',
      capturedAt: '2026-01-01T00:00:00.000Z',
      files: [
        { relativePath: 'A.lean', readable: true, headerError: false, imports: [] },
        { relativePath: 'B.lean', readable: false, headerError: false, imports: [] },
        { relativePath: 'C.lean', readable: true, headerError: true, imports: [] },
      ],
    });
    expect(graph.coverage).toEqual([
      { id: 'files-shown', count: 3, total: 3 },
      { id: 'files-unreadable', count: 1 },
      { id: 'files-header-error', count: 1 },
    ]);
    render(
      <FlowInspector
        flow={graph}
        selection={null}
        onSelect={() => {}}
        onShowInCode={() => {}}
        onOpenWorkbench={() => {}}
        level="intermediate"
        t={t}
      />,
    );
    const list = within(screen.getByTestId('map-coverage'));
    expect(screen.getByText(t.coverageTitle)).toBeInTheDocument();
    expect(
      list.getByText('3 fichier(s) affiché(s) sur 3 trouvés dans le projet'),
    ).toBeInTheDocument();
    expect(list.getByText('1 fichier(s) illisible(s)')).toBeInTheDocument();
  });

  it('leaves out counts of nothing, but keeps "0 out of N"', () => {
    const graph = buildProjectGraph({
      leanVersion: '4.14.0',
      capturedAt: '2026-01-01T00:00:00.000Z',
      files: [{ relativePath: 'A.lean', readable: true, headerError: false, imports: [] }],
    });
    render(
      <FlowInspector
        flow={graph}
        selection={null}
        onSelect={() => {}}
        onShowInCode={() => {}}
        onOpenWorkbench={() => {}}
        level="intermediate"
        t={t}
      />,
    );
    expect(within(screen.getByTestId('map-coverage')).getAllByRole('listitem')).toHaveLength(1);
  });
});
