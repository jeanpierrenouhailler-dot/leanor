// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MathlibPatternPanel,
  PATTERN_POLL_MS,
} from '../../apps/web/src/components/MathlibPatternPanel';
import type { MathlibPatternResponse } from '../../apps/web/src/bridgeClient';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');
const p = t.library.pattern;

const response = (over: Partial<MathlibPatternResponse> = {}): MathlibPatternResponse => ({
  state: 'done',
  pattern: '_ + _ = _ + _',
  elapsedMs: 4000,
  results: [
    { name: 'Nat.add_comm', type: '∀ (n m : ℕ), n + m = m + n' },
    { name: 'add_comm', type: '∀ (a b : G), a + b = b + a' },
  ],
  truncated: false,
  errors: [],
  ...over,
});

const panel = (props: Partial<React.ComponentProps<typeof MathlibPatternPanel>> = {}) =>
  render(
    <MathlibPatternPanel
      mathlibReady
      sessionReady
      importingId={null}
      onFind={vi.fn(async () => response())}
      onImport={vi.fn()}
      t={t}
      locale="fr"
      {...props}
    />,
  );

const input = () => screen.getByRole('textbox', { name: p.title });
const submit = () => screen.getByRole('button', { name: p.submit });
const search = async (pattern: string) => {
  fireEvent.change(input(), { target: { value: pattern } });
  await act(async () => {
    fireEvent.click(submit());
  });
};

describe('MathlibPatternPanel', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('waits for the Mathlib project, then for a connected Lean session', () => {
    const { unmount } = panel({ mathlibReady: false });
    expect(screen.getByText(t.library.search.needMathlib)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    unmount();

    const onFind = vi.fn();
    panel({ sessionReady: false, onFind });
    expect(screen.getByText(p.needSession)).toBeInTheDocument();
    fireEvent.change(input(), { target: { value: '_ = _' } });
    expect(submit()).toBeDisabled();
    expect(onFind).not.toHaveBeenCalled();
  });

  it('says the answers come from Lean and fills an example pattern', () => {
    panel();
    expect(screen.getByRole('note')).toHaveTextContent(p.provenance);
    fireEvent.click(screen.getByRole('button', { name: 'Nat.Prime _ → 2 ≤ _' }));
    expect(input()).toHaveValue('Nat.Prime _ → 2 ≤ _');
  });

  it('follows a running search until Lean answers, then imports a result by name', async () => {
    vi.useFakeTimers();
    const onFind = vi
      .fn<(pattern: string) => Promise<MathlibPatternResponse>>()
      .mockResolvedValueOnce(response({ state: 'running', elapsedMs: 1000, results: [] }))
      .mockResolvedValueOnce(response({ state: 'running', elapsedMs: 63000, results: [] }))
      .mockResolvedValue(response({ elapsedMs: 65000 }));
    const onImport = vi.fn();
    panel({ onFind, onImport });

    await search('  _ + _ = _ + _ ');
    expect(onFind).toHaveBeenLastCalledWith('_ + _ = _ + _');
    expect(screen.getByRole('status')).toHaveTextContent(`${p.running} 1 s`);
    expect(submit()).toBeDisabled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PATTERN_POLL_MS);
    });
    expect(screen.getByRole('status')).toHaveTextContent(`${p.running} 63 s`);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PATTERN_POLL_MS);
    });
    expect(onFind).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('status')).toHaveTextContent(`2 ${p.resultsLabel} · 65 s`);

    const item = screen.getByText('Nat.add_comm').closest('li')!;
    expect(within(item).getByText('∀ (n m : ℕ), n + m = m + n')).toBeInTheDocument();
    fireEvent.click(within(item).getByRole('button', { name: t.library.importButton }));
    expect(onImport).toHaveBeenCalledWith('Nat.add_comm');

    // Finished: no more polling.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PATTERN_POLL_MS * 3);
    });
    expect(onFind).toHaveBeenCalledTimes(3);
  });

  it('shows the limit of 20 results, an empty answer and a single result', async () => {
    const onFind = vi
      .fn<(pattern: string) => Promise<MathlibPatternResponse>>()
      .mockResolvedValueOnce(response({ truncated: true }))
      .mockResolvedValueOnce(response({ results: [] }))
      .mockResolvedValueOnce(response({ results: response().results.slice(0, 1) }));
    panel({ onFind });
    await search('_ = _');
    expect(screen.getByRole('status')).toHaveTextContent(p.truncated);
    await search('_ = _ ∧ False');
    expect(screen.getByRole('status')).toHaveTextContent(p.noResult);
    await search('_ + _ = _');
    expect(screen.getByRole('status')).toHaveTextContent(`1 ${p.resultLabel} ·`);
  });

  it('shows the errors Lean reported and a failed call', async () => {
    const onFind = vi
      .fn<(pattern: string) => Promise<MathlibPatternResponse>>()
      .mockResolvedValueOnce(
        response({ state: 'error', results: [], errors: ['unknown identifier Foo'] }),
      )
      .mockRejectedValueOnce(new Error('network'));
    panel({ onFind });
    await search('Foo _');
    expect(screen.getByRole('status')).toHaveTextContent(p.leanErrors);
    expect(screen.getByRole('alert')).toHaveTextContent('unknown identifier Foo');
    await search('_ = _');
    expect(screen.getByRole('status')).toHaveTextContent(p.error);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
