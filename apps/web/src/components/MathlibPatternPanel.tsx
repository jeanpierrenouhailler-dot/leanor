import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Shapes } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button, InfoTip } from '@lvl/ui';
import type { MathlibPatternResponse } from '../bridgeClient';

export interface MathlibPatternPanelProps {
  /** Mathlib project prepared on this computer. */
  mathlibReady: boolean;
  /** A Lean session runs on a project that imports Mathlib. */
  sessionReady: boolean;
  importingId: string | null;
  onFind: (pattern: string) => Promise<MathlibPatternResponse>;
  onImport: (name: string) => void;
  t: TranslationDictionary;
  locale: 'fr' | 'en';
}

export const PATTERN_POLL_MS = 2000;
const MAX_PATTERN = 300;
const EXAMPLES = ['_ + _ = _ + _', 'Nat.Prime _ → 2 ≤ _', '?a * ?b = ?b * ?a'];

/**
 * Search by statement shape with Mathlib's `#find`, run by the connected Lean
 * session: the answers come from Lean itself, not from the source text.
 */
export const MathlibPatternPanel: React.FC<MathlibPatternPanelProps> = ({
  mathlibReady,
  sessionReady,
  importingId,
  onFind,
  onImport,
  t,
  locale,
}) => {
  const p = t.library.pattern;
  const [pattern, setPattern] = useState('');
  const [response, setResponse] = useState<MathlibPatternResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      seq.current += 1;
      window.clearTimeout(timer.current);
    },
    [],
  );

  const run = async (query: string, id: number) => {
    try {
      const res = await onFind(query);
      if (id !== seq.current) return;
      setResponse(res);
      setFailed(false);
      if (res.state === 'running') {
        timer.current = window.setTimeout(() => void run(query, id), PATTERN_POLL_MS);
      }
    } catch {
      if (id === seq.current) setFailed(true);
    }
  };

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    const query = pattern.trim();
    if (!query || !sessionReady) return;
    window.clearTimeout(timer.current);
    const id = ++seq.current;
    setResponse(null);
    setFailed(false);
    void run(query, id);
  };

  const seconds = (ms: number) =>
    Math.round(ms / 1000).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US');
  const running = response?.state === 'running';

  return (
    <section
      data-tour="library-pattern"
      aria-label={p.title}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
    >
      <div className="flex items-center gap-1.5">
        <Shapes className="w-4 h-4 text-slate-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{p.title}</h2>
        <InfoTip text={t.tooltips.libPattern} side="bottom" />
      </div>

      {!mathlibReady ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.library.search.needMathlib}</p>
      ) : (
        <>
          <form onSubmit={submit} className="flex gap-2">
            <input
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value.slice(0, MAX_PATTERN))}
              placeholder={p.placeholder}
              aria-label={p.title}
              spellCheck={false}
              className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!sessionReady || pattern.trim() === '' || running}
            >
              {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : null}
              {p.submit}
            </Button>
          </form>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>{p.examplesLabel}</span>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setPattern(example)}
                className="rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {example}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{p.hint}</p>
          <p
            role="note"
            className="text-[11px] leading-relaxed rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-emerald-900 dark:text-emerald-200"
          >
            {p.provenance}
          </p>

          {!sessionReady ? (
            <p className="text-xs text-slate-600 dark:text-slate-300">{p.needSession}</p>
          ) : null}

          <div role="status" className="text-xs text-slate-600 dark:text-slate-300">
            {failed ? (
              p.error
            ) : running ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                {p.running} {seconds(response.elapsedMs)} s — {p.firstRunNote}
              </span>
            ) : response?.state === 'done' ? (
              response.results.length === 0 ? (
                p.noResult
              ) : (
                <>
                  {response.results.length}{' '}
                  {response.results.length === 1 ? p.resultLabel : p.resultsLabel} ·{' '}
                  {seconds(response.elapsedMs)} s{response.truncated ? ` — ${p.truncated}` : ''}
                </>
              )
            ) : response?.state === 'error' ? (
              p.leanErrors
            ) : null}
          </div>

          {response?.state === 'error' && response.errors.length > 0 ? (
            <pre
              role="alert"
              className="whitespace-pre-wrap rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 font-mono text-[11px] text-red-800 dark:text-red-200"
            >
              {response.errors.join('\n\n')}
            </pre>
          ) : null}

          {response?.state === 'done' && response.results.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {response.results.map((result) => (
                <li key={result.name} className="py-2.5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-300 break-all">
                      {result.name}
                    </span>
                    <span className="ml-auto">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onImport(result.name)}
                        disabled={importingId !== null}
                        title={t.tooltips.libSearchImport}
                      >
                        {importingId === result.name ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {t.library.importButton}
                      </Button>
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap break-words rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {result.type}
                  </pre>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
};
