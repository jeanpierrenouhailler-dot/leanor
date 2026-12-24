// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MathlibSearchPanel } from '../../apps/web/src/components/MathlibSearchPanel';
import type { MathlibSearchResponse } from '../../apps/web/src/bridgeClient';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');
const s = t.library.search;

const result = {
  name: 'Nat.exists_infinite_primes',
  kind: 'theorem',
  file: 'Mathlib/Data/Nat/Prime/Infinite.lean',
  line: 38,
  signature: 'theorem exists_infinite_primes (n : ℕ) : ∃ p, n ≤ p ∧ Prime p',
  doc: 'Euclid’s theorem on the **infinitude of primes**.',
};

const ready = (over: Partial<MathlibSearchResponse> = {}): MathlibSearchResponse => ({
  state: 'ready',
  progress: null,
  indexed: 241599,
  total: 1,
  results: [result],
  ...over,
});

const panel = (props: Partial<React.ComponentProps<typeof MathlibSearchPanel>> = {}) =>
  render(
    <MathlibSearchPanel
      ready
      importingId={null}
      onSearch={vi.fn(async () => ready())}
      onLoadSource={vi.fn(async () => null)}
      onImport={vi.fn()}
      t={t}
      locale="fr"
      {...props}
    />,
  );

const type = (text: string) =>
  fireEvent.change(screen.getByRole('searchbox', { name: s.title }), { target: { value: text } });

describe('MathlibSearchPanel', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('waits for the Mathlib project before searching', () => {
    const onSearch = vi.fn();
    panel({ ready: false, onSearch });
    expect(screen.getByText(s.needMathlib)).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('says where the results come from and that only Lean confirms them', () => {
    panel();
    expect(screen.getByRole('note')).toHaveTextContent(s.provenance);
  });

  it('shows the reading progress, then the results once the index is ready', async () => {
    const onSearch = vi
      .fn<(q: string) => Promise<MathlibSearchResponse>>()
      .mockResolvedValueOnce({
        state: 'indexing',
        progress: { done: 1200, total: 8781 },
        indexed: 0,
        total: 0,
        results: [],
      })
      .mockResolvedValue(ready());
    panel({ onSearch });
    type('infinite primes');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(s.indexing));
    expect(screen.getByRole('status')).toHaveTextContent(/1\s200 \/ 8\s781 fichiers/);
    await waitFor(() => expect(screen.getByText(result.name)).toBeInTheDocument(), {
      timeout: 3000,
    });
    expect(onSearch).toHaveBeenLastCalledWith('infinite primes');
    expect(screen.getByText(`${result.file}:${result.line}`)).toBeInTheDocument();
    expect(screen.getByText(result.signature)).toBeInTheDocument();
    expect(screen.getByText('Euclid’s theorem on the infinitude of primes.')).toBeInTheDocument();
    expect(screen.getByText('théorème')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/1 résultat ·/);
  });

  it('only searches the last text typed', async () => {
    const onSearch = vi.fn(async () => ready());
    panel({ onSearch });
    type('in');
    type('infin');
    type('infinite');
    await waitFor(() => expect(onSearch).toHaveBeenCalledTimes(1));
    expect(onSearch).toHaveBeenCalledWith('infinite');
  });

  it('asks to narrow a search with too many results, and reports an empty one', async () => {
    const onSearch = vi
      .fn<(q: string) => Promise<MathlibSearchResponse>>()
      .mockResolvedValueOnce(ready({ total: 124 }))
      .mockResolvedValueOnce(ready({ total: 0, results: [] }));
    panel({ onSearch });
    type('mul');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(s.refine));
    type('zzzz');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(s.noResult));
  });

  it('shows and hides the source, and imports the declaration by name', async () => {
    const onLoadSource = vi.fn(async () => ({
      file: result.file,
      line: result.line,
      lines: ['theorem exists_infinite_primes (n : ℕ) : ∃ p, n ≤ p ∧ Prime p :=', '  by sorry'],
      truncated: false,
    }));
    const onImport = vi.fn();
    panel({ onLoadSource, onImport });
    type('infinite');
    const item = (await screen.findByText(result.name)).closest('li')!;

    fireEvent.click(within(item).getByRole('button', { name: /Voir la source/ }));
    await waitFor(() => expect(within(item).getByText(/by sorry/)).toBeInTheDocument());
    expect(onLoadSource).toHaveBeenCalledWith(result.file, result.line);
    fireEvent.click(within(item).getByRole('button', { name: /Masquer la source/ }));
    expect(within(item).queryByText(/by sorry/)).not.toBeInTheDocument();

    fireEvent.click(within(item).getByRole('button', { name: /Rapatrier dans l'éditeur/ }));
    expect(onImport).toHaveBeenCalledWith(result.name);
  });

  it('reports a failed search', async () => {
    panel({ onSearch: vi.fn(async () => Promise.reject(new Error('down'))) });
    type('prime');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(s.error));
  });
});
