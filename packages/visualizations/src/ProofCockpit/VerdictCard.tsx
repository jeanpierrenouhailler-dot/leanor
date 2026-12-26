import React from 'react';
import { Map as MapIcon } from 'lucide-react';
import type { CockpitDictionary, FlowDictionary } from '@lvl/i18n';
import type { VerdictSummary } from '@lvl/proof-model';
import { VERDICT_TONES, fill } from './styles';

export interface VerdictCardProps {
  summary: VerdictSummary;
  /** Name of the declaration the verdict is about. */
  name: string | null;
  onShowNode?: (nodeId: string) => void;
  t: { cockpit: CockpitDictionary; flow: FlowDictionary };
}

/** The verdict first, in a few words, with what it rests on. */
export const VerdictCard: React.FC<VerdictCardProps> = ({ summary, name, onShowNode, t }) => {
  const v = t.cockpit.verdict;
  const tone = VERDICT_TONES[summary.verdict];
  const Icon = tone.icon;
  return (
    <section
      aria-label={v.title}
      data-verdict={summary.verdict}
      className={`rounded-xl border-2 p-4 sm:p-5 shadow-sm ${tone.surface}`}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
        {v.title}
      </p>
      {name ? (
        <p
          className="mt-0.5 truncate font-mono text-sm text-slate-800 dark:text-slate-200"
          title={name}
        >
          {name}
        </p>
      ) : null}
      <div className={`mt-3 flex items-center gap-3 ${tone.text}`}>
        <Icon
          className={`w-11 h-11 shrink-0 ${summary.verdict === 'in-progress' ? 'motion-safe:animate-spin' : ''}`}
          aria-hidden="true"
        />
        <p className="text-2xl font-bold leading-tight" data-cockpit-verdict>
          {v.labels[summary.verdict]}
        </p>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
        {v.help[summary.verdict]}
      </p>
      {summary.statusReason ? (
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {t.flow.reasons[summary.statusReason]}
        </p>
      ) : null}
      <ul className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {summary.errorCount !== null ? (
          <li
            className={`rounded-full border px-2 py-0.5 font-medium ${
              summary.errorCount > 0
                ? 'border-red-300 dark:border-red-800 text-red-800 dark:text-red-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            {fill(v.errors, { count: summary.errorCount })}
          </li>
        ) : null}
        {summary.warningCount !== null ? (
          <li
            className={`rounded-full border px-2 py-0.5 font-medium ${
              summary.warningCount > 0
                ? 'border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            {fill(v.warnings, { count: summary.warningCount })}
          </li>
        ) : null}
      </ul>
      <div className="mt-3 text-xs">
        <p className="font-semibold text-slate-700 dark:text-slate-300">
          {summary.axioms ? v.axioms : v.axiomsUnknown}
        </p>
        {summary.axioms ? (
          summary.axioms.length === 0 ? (
            <p className="text-slate-600 dark:text-slate-400">{t.cockpit.dependencies.noAxioms}</p>
          ) : (
            <ul className="mt-1 flex flex-wrap gap-1">
              {summary.axioms.map((axiom) => (
                <li
                  key={axiom.name}
                  className={`rounded border px-1.5 py-0.5 font-mono ${
                    axiom.standard
                      ? 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      : 'border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-300'
                  }`}
                >
                  {axiom.name}
                  {axiom.standard ? '' : ` (${v.nonStandard})`}
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
      {summary.validationNodeId && onShowNode ? (
        <button
          type="button"
          onClick={() => onShowNode(summary.validationNodeId!)}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
          {v.showInMap}
        </button>
      ) : null}
    </section>
  );
};
