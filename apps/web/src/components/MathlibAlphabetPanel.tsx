import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownAZ, ChevronDown, Loader2, Search } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button, InfoTip } from '@lvl/ui';
import type {
  MathlibAlphabetResponse,
  MathlibLetterResponse,
  MathlibSourceResponse,
  MathlibTopicResponse,
} from '../bridgeClient';
import { MathlibDeclarationItem } from './MathlibDeclarationItem';

export interface MathlibAlphabetPanelProps {
  /** Mathlib project prepared: the index reads its sources. */
  ready: boolean;
  importingId: string | null;
  onLoadAlphabet: () => Promise<MathlibAlphabetResponse>;
  onLoadLetter: (letter: string) => Promise<MathlibLetterResponse>;
  onLoadTopic: (
    letter: string,
    topic: string | null,
    offset: number,
  ) => Promise<MathlibTopicResponse>;
  onLoadSource: (file: string, line: number) => Promise<MathlibSourceResponse | null>;
  onImport: (name: string) => void;
  /** Runs the full-text search for a topic name; the button is hidden without it. */
  onSearchTopic?: (topic: string) => void;
  t: TranslationDictionary;
  locale: 'fr' | 'en';
}

const INDEXING_POLL_MS = 800;

const topicId = (letter: string, topic: string | null) => `${letter}:${topic ?? ''}`;

interface TopicPage {
  total: number;
  results: MathlibTopicResponse['results'];
  loading: boolean;
  failed: boolean;
}

/**
 * Every theorem of the Mathlib sources, filed by letter then by topic (the
 * namespace that directly contains it): only the alphabet shows at first, a
 * letter opens its topics, a topic opens its theorems, page by page.
 */
export const MathlibAlphabetPanel: React.FC<MathlibAlphabetPanelProps> = ({
  ready,
  importingId,
  onLoadAlphabet,
  onLoadLetter,
  onLoadTopic,
  onLoadSource,
  onImport,
  onSearchTopic,
  t,
  locale,
}) => {
  const a = t.library.alphabet;
  const format = (n: number) => n.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US');
  const [alphabet, setAlphabet] = useState<MathlibAlphabetResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [openLetter, setOpenLetter] = useState<string | null>(null);
  const [letters, setLetters] = useState<Record<string, MathlibLetterResponse | 'loading' | null>>(
    {},
  );
  const [filter, setFilter] = useState('');
  const [openTopics, setOpenTopics] = useState<string[]>([]);
  const [pages, setPages] = useState<Record<string, TopicPage>>({});

  // The letters; while the sources are being read, ask again until ready.
  useEffect(() => {
    if (!ready) {
      setAlphabet(null);
      return;
    }
    let cancelled = false;
    let timer: number | undefined;
    const run = async () => {
      try {
        const res = await onLoadAlphabet();
        if (cancelled) return;
        setAlphabet(res);
        setFailed(false);
        if (res.state === 'indexing') {
          timer = window.setTimeout(() => void run(), INDEXING_POLL_MS);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    void run();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ready, onLoadAlphabet]);

  const toggleLetter = async (letter: string) => {
    if (openLetter === letter) {
      setOpenLetter(null);
      return;
    }
    setOpenLetter(letter);
    setFilter('');
    if (letters[letter] && letters[letter] !== null) return;
    setLetters((prev) => ({ ...prev, [letter]: 'loading' }));
    try {
      const res = await onLoadLetter(letter);
      setLetters((prev) => ({ ...prev, [letter]: res }));
    } catch {
      setLetters((prev) => ({ ...prev, [letter]: null }));
    }
  };

  const loadPage = async (letter: string, topic: string | null) => {
    const id = topicId(letter, topic);
    const current = pages[id];
    const offset = current?.results.length ?? 0;
    setPages((prev) => ({
      ...prev,
      [id]: {
        total: prev[id]?.total ?? 0,
        results: prev[id]?.results ?? [],
        loading: true,
        failed: false,
      },
    }));
    try {
      const res = await onLoadTopic(letter, topic, offset);
      setPages((prev) => {
        const before = prev[id]?.results ?? [];
        return {
          ...prev,
          [id]: {
            total: res.total,
            results: [...before.slice(0, res.offset), ...res.results],
            loading: false,
            failed: false,
          },
        };
      });
    } catch {
      setPages((prev) => ({
        ...prev,
        [id]: {
          total: prev[id]?.total ?? 0,
          results: prev[id]?.results ?? [],
          loading: false,
          failed: true,
        },
      }));
    }
  };

  const toggleTopic = (letter: string, topic: string | null) => {
    const id = topicId(letter, topic);
    if (openTopics.includes(id)) {
      setOpenTopics((prev) => prev.filter((x) => x !== id));
      return;
    }
    setOpenTopics((prev) => [...prev, id]);
    if (!pages[id] || (pages[id].failed && pages[id].results.length === 0)) {
      void loadPage(letter, topic);
    }
  };

  const letterData = openLetter ? letters[openLetter] : undefined;
  const visibleTopics = useMemo(() => {
    if (!letterData || letterData === 'loading') return [];
    const q = filter.trim().toLowerCase();
    if (q === '') return letterData.topics;
    return letterData.topics.filter((topic) =>
      [topic.topic ?? a.rootTopic, ...topic.namespaces].some((text) =>
        text.toLowerCase().includes(q),
      ),
    );
  }, [letterData, filter, a.rootTopic]);

  const readyAlphabet = alphabet?.state === 'ready' ? alphabet : null;

  return (
    <section
      data-tour="library-alphabet"
      aria-label={a.title}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
    >
      <div className="flex items-center gap-1.5">
        <ArrowDownAZ className="w-4 h-4 text-slate-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{a.title}</h2>
        <InfoTip text={t.tooltips.libAlphabet} side="bottom" />
      </div>

      {!ready ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">{a.needMathlib}</p>
      ) : (
        <>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{a.intro}</p>

          <div
            role="status"
            aria-live="polite"
            className="text-xs text-slate-600 dark:text-slate-300"
          >
            {failed || alphabet?.state === 'error' ? (
              <span className="text-red-700 dark:text-red-300">{t.library.search.error}</span>
            ) : alphabet?.state === 'indexing' ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                {t.library.search.indexing}
                {alphabet.progress
                  ? ` ${format(alphabet.progress.done)} / ${format(alphabet.progress.total)} ${t.library.search.filesLabel}`
                  : null}
              </span>
            ) : alphabet?.state === 'unavailable' ? (
              t.library.search.unavailable
            ) : readyAlphabet ? (
              `${format(readyAlphabet.theorems)} ${a.theoremsLabel}`
            ) : null}
          </div>

          {readyAlphabet ? (
            <div className="flex flex-wrap gap-1" role="group" aria-label={a.lettersLabel}>
              {readyAlphabet.letters.map((entry) => {
                const open = openLetter === entry.letter;
                return (
                  <button
                    key={entry.letter}
                    type="button"
                    disabled={entry.theorems === 0}
                    aria-expanded={open}
                    aria-controls="mathlib-alphabet-letter"
                    aria-label={`${entry.letter === '#' ? a.otherLetter : entry.letter} — ${format(entry.topics)} ${entry.topics === 1 ? a.topicLabel : a.topicsLabel}, ${format(entry.theorems)} ${entry.theorems === 1 ? a.theoremLabel : a.theoremsLabel}`}
                    title={`${format(entry.topics)} ${entry.topics === 1 ? a.topicLabel : a.topicsLabel} · ${format(entry.theorems)} ${entry.theorems === 1 ? a.theoremLabel : a.theoremsLabel}`}
                    onClick={() => void toggleLetter(entry.letter)}
                    className={`w-9 h-9 rounded-lg font-mono text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-30 ${
                      open
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-100 dark:hover:bg-blue-900/50'
                    }`}
                  >
                    {entry.letter}
                  </button>
                );
              })}
            </div>
          ) : null}

          {openLetter && readyAlphabet ? (
            <div
              id="mathlib-alphabet-letter"
              className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3"
            >
              {letterData === 'loading' ? (
                <p className="text-xs text-slate-500">{a.loading}</p>
              ) : letterData === null ? (
                <p className="text-xs text-red-700 dark:text-red-300">{a.error}</p>
              ) : letterData ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {openLetter === '#' ? a.otherLetter : openLetter}
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {format(letterData.topics.length)}{' '}
                      {letterData.topics.length === 1 ? a.topicLabel : a.topicsLabel}
                    </span>
                    <input
                      type="search"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value.slice(0, 100))}
                      placeholder={a.filterPlaceholder}
                      aria-label={a.filterPlaceholder}
                      className="ml-auto w-full sm:w-64 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  {visibleTopics.length === 0 ? (
                    <p className="text-xs text-slate-500">{a.noTopic}</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {visibleTopics.map((topic) => {
                        const id = topicId(openLetter, topic.topic);
                        const open = openTopics.includes(id);
                        const page = pages[id];
                        const label = topic.topic ?? a.rootTopic;
                        return (
                          <li
                            key={id}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden"
                          >
                            <button
                              type="button"
                              aria-expanded={open}
                              title={t.tooltips.libAlphabetTopic}
                              onClick={() => toggleTopic(openLetter, topic.topic)}
                              className="w-full flex items-center gap-3 px-3 py-2 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                            >
                              <span
                                className={`text-sm font-semibold text-slate-900 dark:text-slate-100 ${topic.topic === null ? 'italic' : 'font-mono'}`}
                              >
                                {label}
                              </span>
                              <span className="ml-auto inline-flex items-center gap-2 text-xs text-slate-400">
                                {format(topic.theorems)}
                                <ChevronDown
                                  className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
                                  aria-hidden="true"
                                />
                              </span>
                            </button>
                            {open ? (
                              <div className="border-t border-slate-200 dark:border-slate-800 px-3 py-2 space-y-2">
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                  {topic.topic === null ? (
                                    a.rootHint
                                  ) : (
                                    <>
                                      {a.namespacesLabel}{' '}
                                      {topic.namespaces.map((ns, i) => (
                                        <React.Fragment key={ns}>
                                          {i > 0 ? ', ' : null}
                                          <code className="font-mono">{ns}</code>
                                        </React.Fragment>
                                      ))}
                                    </>
                                  )}
                                </p>
                                {topic.topic !== null && onSearchTopic ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => onSearchTopic(topic.topic ?? '')}
                                    title={t.tooltips.libAlphabetSearch}
                                  >
                                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{a.searchTopic.replace('{topic}', topic.topic)}</span>
                                  </Button>
                                ) : null}
                                {page && page.results.length > 0 ? (
                                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {page.results.map((result) => (
                                      <MathlibDeclarationItem
                                        key={`${result.file}:${result.line}`}
                                        result={result}
                                        importingId={importingId}
                                        onLoadSource={onLoadSource}
                                        onImport={onImport}
                                        t={t}
                                      />
                                    ))}
                                  </ul>
                                ) : null}
                                {page?.loading ? (
                                  <p className="text-xs text-slate-500">{a.loading}</p>
                                ) : page?.failed ? (
                                  <p className="text-xs text-red-700 dark:text-red-300">
                                    {a.error}
                                  </p>
                                ) : null}
                                {page && !page.loading && page.results.length < page.total ? (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                      {a.shownOf
                                        .replace('{shown}', format(page.results.length))
                                        .replace('{total}', format(page.total))}
                                    </span>
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => void loadPage(openLetter, topic.topic)}
                                    >
                                      {a.showMore}
                                    </Button>
                                  </div>
                                ) : null}
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
};
