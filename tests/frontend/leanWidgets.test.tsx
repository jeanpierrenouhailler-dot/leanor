// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import type { LeanWidgetView } from '@lvl/proof-model';
import { LeanWidgetsCard } from '../../apps/web/src/components/LeanWidgetsCard';
import { useLeanWidgets } from '../../apps/web/src/useLeanWidgets';

const t = getDictionary('fr');
const view = (change: Partial<LeanWidgetView> = {}): LeanWidgetView => ({
  name: 'ProofWidgets.HtmlDisplay',
  source: 'message',
  range: null,
  content: { kind: 'text', text: '<img src=x>' },
  alternative: null,
  omissions: [],
  ...change,
});

describe('card of the Lean widgets', () => {
  it('draws texts as texts, and says what is missing', () => {
    const { container, rerender } = render(<LeanWidgetsCard widgets={[]} t={t} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<LeanWidgetsCard widgets={[view({ omissions: ['interaction'] })]} t={t} />);
    expect(screen.getByText('<img src=x>')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(t.widgets.omissions.interaction)).toBeInTheDocument();
    rerender(
      <LeanWidgetsCard
        widgets={[view({ content: null, alternative: 'text of Lean', omissions: ['component'] })]}
        t={t}
      />,
    );
    expect(screen.getByText(t.widgets.needsCode)).toBeInTheDocument();
    expect(screen.getByText('text of Lean')).toBeInTheDocument();
  });
});

describe('widgets at the cursor', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('never shows the answer for another position or version', async () => {
    const answers: ((widgets: LeanWidgetView[]) => void)[] = [];
    const signals: AbortSignal[] = [];
    const request = vi.fn((_subject: unknown, _position: unknown, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise<LeanWidgetView[]>((resolve) => answers.push(resolve));
    });
    const subject = (version: number) => ({ sessionId: 's', relativePath: 'A.lean', version });
    const { result, rerender } = renderHook(
      ({ line, version }: { line: number; version: number | null }) =>
        useLeanWidgets(version ? subject(version) : null, { line, character: 0 }, request),
      { initialProps: { line: 1, version: 1 as number | null } },
    );
    await act(() => vi.advanceTimersByTimeAsync(400));
    rerender({ line: 2, version: 1 });
    expect(signals[0]!.aborted).toBe(true);
    await act(async () => answers[0]!([view()]));
    expect(result.current).toEqual([]);
    await act(() => vi.advanceTimersByTimeAsync(400));
    await act(async () => answers[1]!([view()]));
    expect(result.current).toHaveLength(1);
    rerender({ line: 2, version: null });
    expect(result.current).toEqual([]);
    rerender({ line: 2, version: 2 });
    expect(result.current).toEqual([]);
    expect(request).toHaveBeenCalledTimes(2);
  });
});
