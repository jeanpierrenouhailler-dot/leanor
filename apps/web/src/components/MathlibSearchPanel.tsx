import React, { useEffect, useRef, useState } from 'react';
import { Download, FileCode2, Loader2, Search } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button, InfoTip } from '@lvl/ui';
import type {
  MathlibDeclarationResult,
  MathlibSearchResponse,
  MathlibSourceResponse,
} from '../bridgeClient';

export interface MathlibSearchPanelProps {
  /** Mathlib project prepared: the search reads its sources. */
  ready: boolean;
  importingId: string | null;
  onSearch: (query: string) => Promise<MathlibSearchResponse>;
  onLoadSource: (file: string, line: number) => Promise<MathlibSourceResponse | null>;
  onImport: (name: string) => void;
  t: TranslationDictionary;
  locale: 'fr' | 'en';
}

const DEBOUNCE_MS = 300;
const INDEXING_POLL_MS = 800;

const sourceKey = (r: MathlibDeclarationResult) => `${r.file}:${r.line}`;

/** Mathlib docstrings are Markdown: drop the emphasis and code marks for display. */
const plainDoc = (doc: string) => doc.replace(/\*\*|__|`/g, '');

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
  t,
  locale,
}) => {
  const format = (n: number) => n.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US');
  const s = t.library.search;
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<MathlibSearchResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [sources, setSources] = useState<Record<string, MathlibSourceResponse | 'loading' | null>>(
    {},
  );
  const seq = useRef(0);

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

  const toggleSource = async (result: MathlibDeclarationResult) => {
    const key = sourceKey(result);
    if (key in sources) {
      setSources(({ [key]: _removed, ...rest }) => rest);
      return;
    }
    setSources((prev) => ({ ...prev, [key]: 'loading' }));
    const source = await onLoadSource(result.file, result.line);
    setSources((prev) => (key in prev ? { ...prev, [key]: source } : prev));
  };

  const results = response?.state === 'ready' ? response.results : [];

  return (
    <section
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
                const key = sourceKey(result);
                const source = sources[key];
                return (
                  <li key={key} className="py-3 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-300 break-all">
                        {result.name}
                      </span>
                      <span className="rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {s.kinds[result.kind] ?? result.kind}
                      </span>
                      <span className="ml-auto inline-flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-expanded={key in sources}
                          onClick={() => void toggleSource(result)}
                        >
                          <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{key in sources ? s.hideSource : s.showSource}</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={importingId !== null}
                          onClick={() => onImport(result.name)}
                          title={t.tooltips.libSearchImport}
                        >
                          {importingId === result.name ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{t.library.importButton}</span>
                        </Button>
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                      {result.file}:{result.line}
                    </p>
                    <pre className="overflow-x-auto rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] font-mono text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                      <code>{result.signature}</code>
                    </pre>
                    {result.doc ? (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {plainDoc(result.doc)}
                      </p>
                    ) : null}
                    {source === 'loading' ? (
                      <p className="text-[11px] text-slate-500">{s.sourceLoading}</p>
                    ) : source === null ? (
                      <p className="text-[11px] text-red-700 dark:text-red-300">{s.sourceError}</p>
                    ) : source ? (
                      <div className="space-y-1">
                        <pre
                          aria-label={`${s.showSource} — ${result.name}`}
                          className="overflow-x-auto rounded-lg bg-slate-900 text-slate-100 px-3 py-2 text-[11px] font-mono leading-relaxed"
                        >
                          <code>{source.lines.join('\n')}</code>
                        </pre>
                        {source.truncated ? (
                          <p className="text-[11px] text-slate-500">{s.sourceTruncated}</p>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
};
