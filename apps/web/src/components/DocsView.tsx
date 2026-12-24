import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, GraduationCap } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';

/** Shows `code` spans of a glossary definition as code. */
function withCode(text: string): React.ReactNode[] {
  return text.split(/(`[^`]+`)/g).map((part, idx) =>
    part.length > 2 && part.startsWith('`') && part.endsWith('`') ? (
      <code
        key={idx}
        className="rounded bg-slate-100 dark:bg-slate-800 px-1 py-px font-mono text-[0.95em] text-slate-800 dark:text-slate-200"
      >
        {part.slice(1, -1)}
      </code>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    ),
  );
}

export interface DocsViewProps {
  t: TranslationDictionary;
  /** Glossary entry to show (from a link on another page); `at` tells two clicks apart. */
  focus?: { id: string; at: number } | null;
}

/**
 * Documentation hub for readers new to Lean: a searchable glossary and an
 * illustrated encyclopedia built from the demo project's real theorems.
 */
export const DocsView: React.FC<DocsViewProps> = ({ t, focus = null }) => {
  const [tab, setTab] = useState<'glossary' | 'encyclopedia'>('glossary');
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState<string | null>(focus?.id ?? null);

  useEffect(() => {
    if (!focus) return;
    setTab('glossary');
    setQuery('');
    setHighlighted(focus.id);
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(`glossary-${focus.id}`)
        ?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focus]);

  const filteredGlossary = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return t.glossary;
    }
    return t.glossary.filter(
      (entry) => entry.term.toLowerCase().includes(q) || entry.definition.toLowerCase().includes(q),
    );
  }, [t, query]);

  return (
    <main className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <header className="space-y-3" data-tour="docs-header">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.docs.title}
          </h1>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {t.docs.subtitle}
        </p>
      </header>

      <div
        role="tablist"
        aria-label={t.docs.title}
        data-tour="docs-tabs"
        className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'glossary'}
          onClick={() => setTab('glossary')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'glossary'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          {t.docs.glossaryTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'encyclopedia'}
          onClick={() => setTab('encyclopedia')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'encyclopedia'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          {t.docs.encyclopediaTab}
        </button>
      </div>

      {tab === 'glossary' ? (
        <section className="space-y-3" aria-label={t.docs.glossaryTab}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.docs.searchPlaceholder}
            aria-label={t.docs.searchPlaceholder}
            data-tour="docs-search"
            className="w-full max-w-md rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {filteredGlossary.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.docs.searchPlaceholder}</p>
          ) : (
            <dl className="grid grid-cols-1 gap-3">
              {filteredGlossary.map((entry) => (
                <div
                  key={entry.term}
                  id={entry.id ? `glossary-${entry.id}` : undefined}
                  data-highlighted={entry.id && entry.id === highlighted ? 'true' : undefined}
                  className={`scroll-mt-4 rounded-xl border bg-white dark:bg-slate-900 p-4 ${
                    entry.id && entry.id === highlighted
                      ? 'border-blue-500 ring-2 ring-blue-500/40'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <dt className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono">
                    {entry.term}
                  </dt>
                  <dd className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {withCode(entry.definition)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ) : (
        <section className="space-y-5" aria-label={t.docs.encyclopediaTab}>
          {t.encyclopedia.map((section) => (
            <article
              key={section.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                <GraduationCap
                  className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
                {section.title}
              </h2>
              {section.paragraphs.map((paragraph, idx) => (
                <p key={idx} className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {paragraph}
                </p>
              ))}
              {section.code ? (
                <figure className="space-y-1.5">
                  <pre className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed">
                    <code>{section.code}</code>
                  </pre>
                  <figcaption className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {t.docs.codeCaption} — {section.codeCaption}
                  </figcaption>
                </figure>
              ) : null}
            </article>
          ))}
        </section>
      )}
    </main>
  );
};
