// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MathlibAlphabetPanel } from '../../apps/web/src/components/MathlibAlphabetPanel';
import { MathlibLibraryView } from '../../apps/web/src/components/MathlibLibraryView';
import type {
  MathlibAlphabetResponse,
  MathlibLetterResponse,
  MathlibTopicResponse,
} from '../../apps/web/src/bridgeClient';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');
const a = t.library.alphabet;

const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'].map((letter) => ({
  letter,
  topics: letter === 'P' ? 2 : letter === 'M' ? 1 : 0,
  theorems: letter === 'P' ? 4 : letter === 'M' ? 1 : 0,
}));

const alphabet: MathlibAlphabetResponse = {
  state: 'ready',
  progress: null,
  theorems: 5,
  letters,
};

const letterP: MathlibLetterResponse = {
  state: 'ready',
  letter: 'P',
  topics: [
    { topic: 'Polynomial', theorems: 1, namespaces: ['Polynomial'] },
    { topic: 'Prime', theorems: 3, namespaces: ['Int.Prime', 'Nat.Prime', 'Prime'] },
  ],
};

const theorem = (name: string, line: number) => ({
  name,
  kind: 'theorem',
  file: 'Mathlib/Data/Nat/Prime/Basic.lean',
  line,
  signature: `theorem ${name} : True`,
  doc: null,
});

const primes = [
  theorem('Int.Prime.dvd_mul', 10),
  theorem('Nat.Prime.two_le', 20),
  theorem('Prime.dvd_or_dvd', 30),
];

/** Pages of two theorems, as the bridge serves them. */
const onLoadTopic = vi.fn(
  async (letter: string, topic: string | null, offset: number): Promise<MathlibTopicResponse> => ({
    state: 'ready',
    letter,
    topic,
    total: primes.length,
    offset,
    results: primes.slice(offset, offset + 2),
  }),
);

const panel = (props: Partial<React.ComponentProps<typeof MathlibAlphabetPanel>> = {}) =>
  render(
    <MathlibAlphabetPanel
      ready
      importingId={null}
      onLoadAlphabet={vi.fn(async () => alphabet)}
      onLoadLetter={vi.fn(async () => letterP)}
      onLoadTopic={onLoadTopic}
      onLoadSource={vi.fn(async () => null)}
      onImport={vi.fn()}
      t={t}
      locale="fr"
      {...props}
    />,
  );

const letterButton = (letter: string) =>
  screen.getByRole('button', { name: new RegExp(`^${letter} — `) });

describe('MathlibAlphabetPanel', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('waits for the Mathlib project', () => {
    const onLoadAlphabet = vi.fn();
    panel({ ready: false, onLoadAlphabet });
    expect(screen.getByText(a.needMathlib)).toBeInTheDocument();
    expect(onLoadAlphabet).not.toHaveBeenCalled();
  });

  it('shows only the alphabet at first, empty letters disabled', async () => {
    panel();
    await waitFor(() => expect(letterButton('P')).toBeInTheDocument());
    const group = screen.getByRole('group', { name: a.lettersLabel });
    expect(within(group).getAllByRole('button')).toHaveLength(27);
    expect(letterButton('P')).toBeEnabled();
    expect(letterButton('P')).toHaveAttribute('aria-expanded', 'false');
    expect(letterButton('Q')).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(`5 ${a.theoremsLabel}`);
    expect(screen.queryByText('Prime')).not.toBeInTheDocument();
  });

  it('keeps asking while the sources are being read', async () => {
    const onLoadAlphabet = vi
      .fn()
      .mockResolvedValueOnce({
        state: 'indexing',
        progress: { done: 10, total: 100 },
        theorems: 0,
        letters: [],
      })
      .mockResolvedValue(alphabet);
    panel({ onLoadAlphabet });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('10 / 100'));
    await waitFor(() => expect(letterButton('P')).toBeInTheDocument(), { timeout: 2000 });
    expect(onLoadAlphabet).toHaveBeenCalledTimes(2);
  });

  it('opens a letter, then a topic, then the next page of theorems', async () => {
    const onLoadLetter = vi.fn(async () => letterP);
    panel({ onLoadLetter });
    await waitFor(() => expect(letterButton('P')).toBeInTheDocument());

    fireEvent.click(letterButton('P'));
    expect(letterButton('P')).toHaveAttribute('aria-expanded', 'true');
    expect(onLoadLetter).toHaveBeenCalledWith('P');
    const prime = await screen.findByRole('button', { name: /^Prime/ });
    expect(screen.getByRole('button', { name: /^Polynomial/ })).toBeInTheDocument();

    fireEvent.click(prime);
    expect(prime).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('Int.Prime.dvd_mul')).toBeInTheDocument();
    expect(screen.getByText('Nat.Prime.two_le')).toBeInTheDocument();
    expect(screen.queryByText('Prime.dvd_or_dvd')).not.toBeInTheDocument();
    expect(screen.getByText('Nat.Prime', { selector: 'code' })).toBeInTheDocument();
    expect(screen.getByText('2 sur 3 affichés')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: a.showMore }));
    expect(await screen.findByText('Prime.dvd_or_dvd')).toBeInTheDocument();
    expect(onLoadTopic).toHaveBeenLastCalledWith('P', 'Prime', 2);
    expect(screen.queryByRole('button', { name: a.showMore })).not.toBeInTheDocument();

    // Closing then reopening the letter reuses what was loaded.
    fireEvent.click(letterButton('P'));
    expect(screen.queryByText('Int.Prime.dvd_mul')).not.toBeInTheDocument();
    fireEvent.click(letterButton('P'));
    expect(await screen.findByText('Int.Prime.dvd_mul')).toBeInTheDocument();
    expect(onLoadLetter).toHaveBeenCalledTimes(1);
    expect(onLoadTopic).toHaveBeenCalledTimes(2);
  });

  it('filters the topics of a letter, namespaces included', async () => {
    panel();
    await waitFor(() => expect(letterButton('P')).toBeInTheDocument());
    fireEvent.click(letterButton('P'));
    await screen.findByRole('button', { name: /^Prime/ });
    const filter = screen.getByRole('searchbox', { name: a.filterPlaceholder });
    fireEvent.change(filter, { target: { value: 'nat.prime' } });
    expect(screen.getByRole('button', { name: /^Prime/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Polynomial/ })).not.toBeInTheDocument();
    fireEvent.change(filter, { target: { value: 'zzz' } });
    expect(screen.getByText(a.noTopic)).toBeInTheDocument();
  });

  it('imports a theorem and searches a topic in all of Mathlib', async () => {
    const onImport = vi.fn();
    const onSearchTopic = vi.fn();
    panel({ onImport, onSearchTopic });
    await waitFor(() => expect(letterButton('P')).toBeInTheDocument());
    fireEvent.click(letterButton('P'));
    fireEvent.click(await screen.findByRole('button', { name: /^Prime/ }));
    await screen.findByText('Int.Prime.dvd_mul');
    fireEvent.click(screen.getAllByRole('button', { name: t.library.importButton })[0]);
    expect(onImport).toHaveBeenCalledWith('Int.Prime.dvd_mul');
    fireEvent.click(
      screen.getByRole('button', { name: a.searchTopic.replace('{topic}', 'Prime') }),
    );
    expect(onSearchTopic).toHaveBeenCalledWith('Prime');
  });

  it('names the root group and the other characters', async () => {
    const onLoadLetter = vi.fn(async () => ({
      state: 'ready' as const,
      letter: 'M',
      topics: [{ topic: null, theorems: 1, namespaces: [] }],
    }));
    panel({ onLoadLetter });
    await waitFor(() => expect(letterButton('M')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: new RegExp(`^${a.otherLetter} — `) })).toBeDisabled();
    fireEvent.click(letterButton('M'));
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${a.rootTopic}`) }));
    expect(await screen.findByText(a.rootHint)).toBeInTheDocument();
    expect(onLoadTopic).toHaveBeenCalledWith('M', null, 0);
    expect(screen.queryByRole('button', { name: /Chercher « / })).not.toBeInTheDocument();
  });

  it('says when a letter cannot be read', async () => {
    panel({ onLoadLetter: vi.fn().mockRejectedValue(new Error('down')) });
    await waitFor(() => expect(letterButton('P')).toBeInTheDocument());
    fireEvent.click(letterButton('P'));
    expect(await screen.findByText(a.error)).toBeInTheDocument();
  });
});

describe('MathlibLibraryView with the alphabetical index', () => {
  afterEach(cleanup);

  it('sends a topic to the full-text search', async () => {
    const onSearch = vi.fn(async (query: string) => ({
      state: 'ready' as const,
      progress: null,
      indexed: 5,
      total: 0,
      results: [],
      query,
    }));
    render(
      <MathlibLibraryView
        status={
          {
            state: 'ready',
            busy: false,
            projectPath: '/tmp/mathlib-demo',
            toolchain: 'leanprover/lean4:v4.37.0-rc2',
            hasMathlibDep: true,
            lastError: null,
            step: null,
          } as unknown as React.ComponentProps<typeof MathlibLibraryView>['status']
        }
        importingId={null}
        onInstall={vi.fn()}
        onImport={vi.fn()}
        onSearch={onSearch}
        onLoadSource={vi.fn(async () => null)}
        onImportName={vi.fn()}
        onLoadAlphabet={vi.fn(async () => alphabet)}
        onLoadLetter={vi.fn(async () => letterP)}
        onLoadTopic={onLoadTopic}
        t={t}
        locale="fr"
      />,
    );
    await waitFor(() => expect(letterButton('P')).toBeInTheDocument());
    fireEvent.click(letterButton('P'));
    fireEvent.click(await screen.findByRole('button', { name: /^Prime/ }));
    fireEvent.click(
      await screen.findByRole('button', { name: a.searchTopic.replace('{topic}', 'Prime') }),
    );
    expect(screen.getByRole('searchbox', { name: t.library.search.title })).toHaveValue('Prime');
    await waitFor(() => expect(onSearch).toHaveBeenCalledWith('Prime'));
  });
});
