import React from 'react';
import type { TranslationDictionary } from '@lvl/i18n';

export const FeasibilityView: React.FC<{ t: TranslationDictionary }> = ({ t }) => {
  return (
    <main className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-xs font-medium text-blue-700 dark:text-blue-400">{t.phaseLabel}</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 text-balance">
          {t.architecture.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {t.architecture.subtitle}
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {t.architecture.spikeSummaryTitle}
        </h2>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {t.architecture.spikeSummaryBody}
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.architecture.accessibleDataTitle}
          </h2>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono">
            <li>· textDocument/publishDiagnostics</li>
            <li>· $/lean/plainGoal (goals[], rendered)</li>
            <li>· $/lean/plainTermGoal (goal, range)</li>
            <li>· $/lean/rpc/connect + Lean.Widget.getInteractiveGoals</li>
            <li>· Lean.Widget.getWidgets (UserWidgets / ProofWidgets4)</li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.architecture.unavailableDataTitle}
          </h2>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <li>· Standard LSP alone does not emit tactic goals or local hypothesis trees.</li>
            <li>
              · Interactive subexpression hover/popups require resolving Lean RPC InfoTree
              references.
            </li>
            <li>· ProofWidgets4 components rely on VS Code / InfoView React RPC shims.</li>
            <li>
              · Complete proof-step dependency DAGs require Phase 1 InfoTree / MetaM inspection.
            </li>
          </ul>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-6 space-y-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {t.architecture.recommendationTitle}
        </h2>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {t.architecture.recommendationBody}
        </p>
      </section>
    </main>
  );
};
