import React from 'react';
import { AlertTriangle, ArrowRight, BookOpen } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { LeanEnvironment } from '@lvl/proof-model';
import { Button, InfoTip } from '@lvl/ui';

export interface WelcomeScreenProps {
  environment: LeanEnvironment | null;
  checkingEnvironment: boolean;
  onOpenSettings: () => void;
  onOpenWorkbench: () => void;
  onOpenDemoAndWorkbench: () => void;
  onOpenDocs: () => void;
  /** The « Créer un projet » card, shown under the hero. */
  createProject?: React.ReactNode;
  t: TranslationDictionary;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  environment,
  checkingEnvironment,
  onOpenSettings,
  onOpenWorkbench,
  onOpenDemoAndWorkbench,
  onOpenDocs,
  createProject,
  t,
}) => {
  // The detailed diagnosis lives in Settings ("État du système"); the home
  // page only surfaces a notice when something prevents the app from working.
  // While the first check runs, nothing is known: no alarm before the answer.
  const environmentIssue = environment
    ? !environment.elan.installed || !environment.lean.installed || !environment.lake.installed
    : !checkingEnvironment;

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <section
        className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-8"
        data-tour="welcome-hero"
      >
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
            <Button variant="primary" onClick={onOpenDemoAndWorkbench} data-tour="video-open-demo">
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

      {createProject}

      {environmentIssue ? (
        <section
          className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-5 space-y-2"
          role="status"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.welcome.environmentIssueTitle}</span>
          </div>
          <p className="text-xs text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
            {t.welcome.environmentIssueBody}
          </p>
          <Button variant="secondary" size="sm" onClick={onOpenSettings}>
            {t.welcome.environmentIssueAction}
          </Button>
        </section>
      ) : null}
    </main>
  );
};
