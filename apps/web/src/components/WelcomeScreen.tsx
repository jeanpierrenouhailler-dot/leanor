import React from 'react';
import { ArrowRight, BookOpen, RefreshCw, ShieldCheck, Terminal } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { LeanEnvironment } from '@lvl/proof-model';
import { Button, InfoTip, StatusLabel } from '@lvl/ui';

export interface WelcomeScreenProps {
  environment: LeanEnvironment | null;
  checkingEnvironment: boolean;
  onRefreshEnvironment: () => void;
  onOpenWorkbench: () => void;
  onOpenDemoAndWorkbench: () => void;
  onOpenDocs: () => void;
  t: TranslationDictionary;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  environment,
  checkingEnvironment,
  onRefreshEnvironment,
  onOpenWorkbench,
  onOpenDemoAndWorkbench,
  onOpenDocs,
  t,
}) => {
  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <section className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-8">
        <p className="text-xs font-medium text-blue-700 dark:text-blue-400">{t.phaseLabel}</p>
        <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 max-w-3xl text-balance">
          {t.welcome.headline}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
          {t.welcome.subtitle}
        </p>
        <button
          type="button"
          onClick={onOpenDocs}
          data-tour="nav-docs"
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-300 underline decoration-blue-300 dark:decoration-blue-700 underline-offset-4 decoration-dotted cursor-pointer hover:text-blue-900 dark:hover:text-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded"
        >
          <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.welcome.docsLink}</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 pt-2" data-tour="open-demo">
          <span className="inline-flex items-center gap-1.5">
            <Button variant="primary" onClick={onOpenDemoAndWorkbench}>
              <span>{t.actions.openDemoProject}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <InfoTip text={t.tooltips.welcomeOpenDemo} side="bottom" />
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Button variant="secondary" onClick={onOpenWorkbench}>
              <span>{t.welcome.startButton}</span>
            </Button>
            <InfoTip text={t.tooltips.welcomeStart} side="bottom" />
          </span>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.welcome.environmentSummaryTitle}
              </h2>
              <span className="inline-flex items-center gap-2">
                <InfoTip text={t.tooltips.welcomeEnv} side="bottom" />
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={checkingEnvironment}
                  onClick={onRefreshEnvironment}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${checkingEnvironment ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{t.actions.recheckEnvironment}</span>
                </Button>
              </span>
            </div>

            {environment ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                {(['elan', 'lean', 'lake'] as const).map((tool) => {
                  const status = environment[tool];
                  return (
                    <div
                      key={tool}
                      className="py-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="flex items-center gap-2 font-mono font-medium text-slate-800 dark:text-slate-200">
                        <Terminal className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span>{tool}</span>
                        <InfoTip
                          text={
                            tool === 'elan'
                              ? t.tooltips.welcomeElan
                              : tool === 'lean'
                                ? t.tooltips.welcomeLean
                                : t.tooltips.welcomeLake
                          }
                        />
                      </div>
                      <StatusLabel
                        tone={status.installed ? 'success' : 'warning'}
                        label={status.installed ? (status.version ?? 'installed') : 'not found'}
                      />
                    </div>
                  );
                })}
                <div className="py-3 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <span>OS</span>
                  <span className="font-mono tabular-nums">
                    {environment.osPlatform} · {environment.osRelease}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {checkingEnvironment ? t.connectionStates.starting : t.connectionStates.unavailable}
              </p>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <ShieldCheck
                className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0"
                aria-hidden="true"
              />
              <span>{t.welcome.authorityRuleTitle}</span>
              <InfoTip text={t.tooltips.welcomeAuthority} className="ml-auto" />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.welcome.authorityRuleBody}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.welcome.capabilitiesTitle}
            <InfoTip text={t.tooltips.welcomeCapabilities} className="ml-auto" />
          </h2>
          <ul className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            {t.welcome.capabilityItems.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
              >
                <span className="font-mono tabular-nums text-xs font-semibold text-blue-600 dark:text-blue-400 mt-1 shrink-0">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
};
