import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { InfoTip } from '@lvl/ui';
import type { MathlibSearchResponse, MathlibSourceResponse } from '../bridgeClient';
import { MathlibDeclarationItem } from './MathlibDeclarationItem';

export interface MathlibSearchPanelProps {
  /** Mathlib project prepared: the search reads its sources. */
  ready: boolean;
  importingId: string | null;
  onSearch: (query: string) => Promise<MathlibSearchResponse>;
  onLoadSource: (file: string, line: number) => Promise<MathlibSourceResponse | null>;
  onImport: (name: string) => void;
  /** A query asked from elsewhere (the alphabetical index): typed in and shown. */
  requestedQuery?: { query: string; at: number } | null;
  t: TranslationDictionary;
  locale: 'fr' | 'en';
}

const DEBOUNCE_MS = 300;
const INDEXING_POLL_MS = 800;

const sourceKey = (r: MathlibSearchResponse['results'][number]) => `${r.file}:${r.line}`;

/**
 * Search over every declaration of the Mathlib sources of mathlib-demo. The
 * results are source text: Lean only confirms a name once it is imported.
 */
export const MathlibSearchPanel: React.FC<MathlibSearchPanelProps> = ({
  ready,
  importingId,
  onSearch,
  onLoadSource,
  onImport,
  requestedQuery,
  t,
  locale,
}) => {
  const format = (n: number) => n.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US');
  const s = t.library.search;
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<MathlibSearchResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!requestedQuery) return;
    setQuery(requestedQuery.query.slice(0, 200));
    sectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [requestedQuery]);

  // Debounced search; while the index is being built, ask again until ready.
  useEffect(() => {
    if (!ready || query.trim() === '') {
      setResponse(null);
      setFailed(false);
      return;
    }
    const id = ++seq.current;
    let timer: number | undefined;
    const run = async () => {
      try {
        const res = await onSearch(query);
        if (id !== seq.current) return;
        setResponse(res);
        setFailed(false);
        if (res.state === 'indexing') {
          timer = window.setTimeout(() => void run(), INDEXING_POLL_MS);
        }
      } catch {
        if (id === seq.current) setFailed(true);
      }
    };
    timer = window.setTimeout(() => void run(), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, ready, onSearch]);

  const results = response?.state === 'ready' ? response.results : [];

  return (
    <section
      ref={sectionRef}
      data-tour="library-search"
      aria-label={s.title}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
    >
      <div className="flex items-center gap-1.5">
        <Search className="w-4 h-4 text-slate-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{s.title}</h2>
        <InfoTip text={t.tooltips.libSearch} side="bottom" />
      </div>

      {!ready ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">{s.needMathlib}</p>
      ) : (
        <>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value.slice(0, 200))}
            placeholder={s.placeholder}
            aria-label={s.title}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{s.hint}</p>
          <p
            role="note"
            className="text-[11px] leading-relaxed rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-amber-900 dark:text-amber-200"
          >
            {s.provenance}
          </p>

          <div
            role="status"
            aria-live="polite"
            className="text-xs text-slate-600 dark:text-slate-300"
          >
            {failed ? (
              <span className="text-red-700 dark:text-red-300">{s.error}</span>
            ) : response?.state === 'indexing' ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                {s.indexing}
                {response.progress
                  ? ` ${format(response.progress.done)} / ${format(response.progress.total)} ${s.filesLabel}`
                  : null}
              </span>
            ) : response?.state === 'unavailable' ? (
              s.unavailable
            ) : response?.state === 'error' ? (
              <span className="text-red-700 dark:text-red-300">{s.error}</span>
            ) : response?.state === 'ready' ? (
              response.total === 0 ? (
                s.noResult
              ) : (
                <>
                  {format(response.total)} {response.total === 1 ? s.resultLabel : s.resultsLabel}
                  {response.total > response.results.length
                    ? ` (${response.results.length} ${s.shownLabel}) — ${s.refine}`
                    : null}
                  <span className="text-slate-400">
                    {' '}
                    · {format(response.indexed)} {s.indexedLabel}
                  </span>
                </>
              )
            ) : null}
          </div>

          {results.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
              {results.map((result) => {
                return (
                  <MathlibDeclarationItem
                    key={sourceKey(result)}
                    result={result}
                    importingId={importingId}
                    onLoadSource={onLoadSource}
                    onImport={onImport}
                    t={t}
                  />
                );
              })}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
};
