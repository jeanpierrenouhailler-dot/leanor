import React, { useState } from 'react';
import { BookMarked, ChevronDown, Download, FileCode2, Library, Loader2, X } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button, InfoTip, StatusLabel } from '@lvl/ui';
import type {
  MathlibAlphabetResponse,
  MathlibLetterResponse,
  MathlibTopicResponse,
  MathlibSearchResponse,
  MathlibSourceResponse,
  MathlibPatternResponse,
  MathlibStatusResponse,
} from '../bridgeClient';
import { MathlibAlphabetPanel } from './MathlibAlphabetPanel';
import { MathlibPatternPanel } from './MathlibPatternPanel';
import { MathlibSearchPanel } from './MathlibSearchPanel';
import { mathlibCatalog, type MathlibCatalogEntry } from '@lvl/proof-model';

export interface MathlibLibraryViewProps {
  status: MathlibStatusResponse | null;
  importingId: string | null;
  onInstall: () => void;
  onCancel?: () => void;
  onImport: (entry: MathlibCatalogEntry) => void;
  /** Opens the ready-to-use catalog file of the mathlib-demo project. */
  onOpenCatalog?: () => void;
  /** Search over all the Mathlib sources; the panel is hidden without it. */
  onSearch?: (query: string) => Promise<MathlibSearchResponse>;
  onLoadSource?: (file: string, line: number) => Promise<MathlibSourceResponse | null>;
  /** Imports any declaration by name (a `#check`), checked by Lean. */
  onImportName?: (name: string) => void;
  /** Alphabetical index of the theorems; the panel is hidden without them. */
  onLoadAlphabet?: () => Promise<MathlibAlphabetResponse>;
  onLoadLetter?: (letter: string) => Promise<MathlibLetterResponse>;
  onLoadTopic?: (
    letter: string,
    topic: string | null,
    offset: number,
  ) => Promise<MathlibTopicResponse>;
  /** Mathlib `#find` by the connected Lean session; the panel is hidden without it. */
  onFindPattern?: (pattern: string) => Promise<MathlibPatternResponse>;
  /** A Lean session runs on the mathlib-demo project. */
  patternSessionReady?: boolean;
  t: TranslationDictionary;
  locale: 'fr' | 'en';
}

/**
 * Browsable Mathlib catalog: domains as an accordion, real theorem names with
 * their statements, and a one-click import into the isolated mathlib-demo
 * project where the real Lean engine (with Mathlib) verifies them.
 */
export const MathlibLibraryView: React.FC<MathlibLibraryViewProps> = ({
  status,
  importingId,
  onInstall,
  onCancel,
  onImport,
  onOpenCatalog,
  onSearch,
  onLoadSource,
  onImportName,
  onFindPattern,
  patternSessionReady,
  onLoadAlphabet,
  onLoadLetter,
  onLoadTopic,
  t,
  locale,
}) => {
  // A topic of the index asks the search panel to look for its name.
  const [searchRequest, setSearchRequest] = useState<{ query: string; at: number } | null>(null);
  const [openDomains, setOpenDomains] = useState<string[]>([mathlibCatalog[0]?.id ?? '']);
  const toggleDomain = (id: string) => {
    setOpenDomains((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  };

  const ready = status?.state === 'ready';
  const busy = status?.busy ?? false;
  const incompatibleToolchain = status?.state === 'incompatible_toolchain';
  const total = mathlibCatalog.reduce((acc, domain) => acc + domain.entries.length, 0);

  return (
    <main className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <header className="space-y-3">
        <div className="flex items-center gap-2">
          <Library className="w-5 h-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.library.title}
          </h1>
          <InfoTip text={t.tooltips.libOverview} side="bottom" />
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {t.library.subtitle}
        </p>
      </header>

      <section
        aria-label={t.library.statusTitle}
        data-tour="library-status"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <BookMarked className="w-4 h-4 text-slate-400" aria-hidden="true" />
            {t.library.statusTitle}
          </span>
          <InfoTip text={t.tooltips.libStatus} side="bottom" />
          {status ? (
            <StatusLabel
              tone={
                ready
                  ? 'success'
                  : busy
                    ? 'pending'
                    : status.state === 'error'
                      ? 'error'
                      : 'warning'
              }
              label={
                ready
                  ? t.library.stateReady
                  : busy
                    ? t.library.stateBusy
                    : incompatibleToolchain
                      ? t.library.stateIncompatibleToolchain
                      : status.state === 'error'
                        ? t.library.stateError
                        : t.library.stateNotCreated
              }
            />
          ) : (
            <StatusLabel tone="warning" label={t.library.stateUnknown} />
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {!ready && !busy && status?.projectPath ? (
              <Button variant="primary" size="sm" onClick={onInstall}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.library.installButton}</span>
              </Button>
            ) : null}
            {busy ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  {status?.step ?? t.library.stateBusy}
                </span>
                {onCancel ? (
                  <Button variant="secondary" size="sm" onClick={onCancel}>
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.library.cancelButton}</span>
                  </Button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
        {incompatibleToolchain ? (
          <p className="text-xs text-amber-700 dark:text-amber-300" role="status">
            {t.library.incompatibleToolchainHint}
            {status?.hostLeanVersion && status?.toolchain
              ? ` (${status.hostLeanVersion} ≠ ${status.toolchain})`
              : ''}
          </p>
        ) : null}
        {status?.lastError ? (
          <p className="text-xs text-red-700 dark:text-red-400" role="alert">
            {t.library.errorPrefix} : {status.lastError}
          </p>
        ) : null}
        {busy ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {t.library.installHint}
          </p>
        ) : null}
        {status?.projectPath ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            <span className="inline-flex items-center gap-1">
              {t.library.pathLabel} : {status.projectPath}
              <InfoTip text={t.tooltips.libPath} />
            </span>
            {status.toolchain ? (
              <span className="inline-flex items-center gap-1">
                {t.library.toolchainLabel} : {status.toolchain}
                <InfoTip text={t.tooltips.libToolchain} />
              </span>
            ) : null}
          </div>
        ) : null}
        {!ready && !incompatibleToolchain ? (
          <p className="text-xs text-amber-700 dark:text-amber-400">{t.library.needMathlib}</p>
        ) : null}
      </section>

      <div className="space-y-1">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {mathlibCatalog.length} {t.library.domainsLabel} · {total} {t.library.theoremsLabel}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t.library.catalogProvenanceNote}
        </p>
      </div>

      {ready && status?.catalogFile && onOpenCatalog ? (
        <section
          data-tour="library-examples"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/40 px-4 py-3"
        >
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {t.library.catalogFileNote}{' '}
            <code className="font-mono text-xs">{status.catalogFile}</code>
          </p>
          <span className="inline-flex items-center gap-1">
            <Button variant="primary" size="sm" onClick={onOpenCatalog}>
              <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.library.openCatalogButton}</span>
            </Button>
            <InfoTip text={t.tooltips.libOpenCatalog} />
          </span>
        </section>
      ) : null}

      {onSearch && onLoadSource && onImportName ? (
        <MathlibSearchPanel
          ready={ready}
          importingId={importingId}
          onSearch={onSearch}
          onLoadSource={onLoadSource}
          onImport={onImportName}
          requestedQuery={searchRequest}
          t={t}
          locale={locale}
        />
      ) : null}

      {onLoadAlphabet && onLoadLetter && onLoadTopic && onLoadSource && onImportName ? (
        <MathlibAlphabetPanel
          ready={ready}
          importingId={importingId}
          onLoadAlphabet={onLoadAlphabet}
          onLoadLetter={onLoadLetter}
          onLoadTopic={onLoadTopic}
          onLoadSource={onLoadSource}
          onImport={onImportName}
          onSearchTopic={
            onSearch ? (topic) => setSearchRequest({ query: topic, at: Date.now() }) : undefined
          }
          t={t}
          locale={locale}
        />
      ) : null}

      {onFindPattern && onImportName ? (
        <MathlibPatternPanel
          mathlibReady={ready}
          sessionReady={patternSessionReady ?? false}
          importingId={importingId}
          onFind={onFindPattern}
          onImport={onImportName}
          t={t}
          locale={locale}
        />
      ) : null}

      <section className="space-y-2.5" data-tour="library-catalog">
        {mathlibCatalog.map((domain) => {
          const open = openDomains.includes(domain.id);
          return (
            <div
              key={domain.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleDomain(domain.id)}
                aria-expanded={open}
                title={t.tooltips.libAccordion}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {domain.label[locale]}
                </span>
                <span className="inline-flex items-center gap-2 text-xs text-slate-400">
                  {domain.entries.length}
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </span>
              </button>
              {open ? (
                <ul className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {domain.entries.map((entry) => (
                    <li key={entry.id} className="px-4 py-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-300">
                          {entry.id}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!ready || importingId !== null}
                            onClick={() => onImport(entry)}
                            title={t.tooltips.libImport}
                          >
                            {importingId === entry.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{t.library.importButton}</span>
                          </Button>
                        </span>
                      </div>
                      <pre className="overflow-x-auto rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] font-mono text-slate-700 dark:text-slate-200 leading-relaxed">
                        <code>{entry.statement}</code>
                      </pre>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {entry.description[locale]}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          );
        })}
      </section>
    </main>
  );
};
