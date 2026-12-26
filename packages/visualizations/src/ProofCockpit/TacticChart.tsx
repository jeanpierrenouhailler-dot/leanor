import React, { useId } from 'react';
import type { CockpitDictionary, FlowDictionary } from '@lvl/i18n';
import type { FlowStepEffect, TacticOutcome, TacticStatistics } from '@lvl/proof-model';
import { CARD, fill } from './styles';

export interface TacticChartProps {
  stats: TacticStatistics;
  selectedStepId: string | null;
  onSelectStep: (stepId: string) => void;
  t: { cockpit: CockpitDictionary; flow: FlowDictionary };
}

const OUTCOMES: readonly TacticOutcome[] = [
  'succeeded',
  'failed',
  'admitted',
  'warning',
  'unverified',
];
const OUTCOME_FILL: Record<TacticOutcome, string> = {
  succeeded: 'bg-blue-600 dark:bg-blue-400',
  failed: 'bg-red-600 dark:bg-red-400',
  admitted: 'bg-amber-500 dark:bg-amber-400',
  warning: 'bg-amber-300 dark:bg-amber-600',
  unverified: 'bg-slate-400 dark:bg-slate-500',
};
const EFFECTS: readonly FlowStepEffect[] = ['transforms', 'closes', 'no-change', 'unobserved'];
const MAX_ROWS = 10;

/** How many times each tactic ran, and what Lean said of it. */
export const TacticChart: React.FC<TacticChartProps> = ({
  stats,
  selectedStepId,
  onSelectStep,
  t,
}) => {
  const c = t.cockpit.tactics;
  const titleId = useId();
  const widest = Math.max(1, ...stats.byKeyword.map((group) => group.stepIds.length));
  const rows = stats.byKeyword.slice(0, MAX_ROWS);
  return (
    <section aria-labelledby={titleId} className={`${CARD} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {c.title}
        </h2>
        <span className="text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-300">
          {fill(c.total, { count: stats.total })}
        </span>
      </div>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{c.subtitle}</p>
      {stats.total === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-6 text-center text-sm text-slate-600 dark:text-slate-400">
          {c.none}
        </p>
      ) : (
        <>
          <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {c.byKeyword}
          </h3>
          <ul className="mt-1.5 space-y-1" data-cockpit-tactics>
            {rows.map((group) => {
              const others = group.stepIds.length - group.failed.length - group.admitted.length;
              const isSelected = selectedStepId !== null && group.stepIds.includes(selectedStepId);
              return (
                <li key={group.keyword}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectStep(group.stepIds[0]!)}
                    className={`grid w-full grid-cols-[6.5rem_1fr_2rem] items-center gap-2 rounded-md px-1.5 py-1 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                    aria-label={`${group.keyword} : ${group.stepIds.length}${
                      group.failed.length ? `, ${group.failed.length} ${c.outcomes.failed}` : ''
                    }${group.admitted.length ? `, ${group.admitted.length} ${c.outcomes.admitted}` : ''}`}
                  >
                    <span className="truncate font-mono text-xs text-slate-800 dark:text-slate-200">
                      {group.keyword}
                    </span>
                    <span className="flex h-3.5 overflow-hidden rounded" aria-hidden="true">
                      <span
                        className="flex h-full"
                        style={{ width: `${(group.stepIds.length / widest) * 100}%` }}
                      >
                        {others > 0 ? (
                          <span
                            className="h-full bg-blue-600 dark:bg-blue-400"
                            style={{ flex: others }}
                          />
                        ) : null}
                        {group.admitted.length > 0 ? (
                          <span
                            className="h-full bg-amber-500 dark:bg-amber-400"
                            style={{ flex: group.admitted.length }}
                          />
                        ) : null}
                        {group.failed.length > 0 ? (
                          <span
                            className="h-full bg-red-600 dark:bg-red-400"
                            style={{ flex: group.failed.length }}
                          />
                        ) : null}
                      </span>
                    </span>
                    <span className="text-right text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {group.stepIds.length}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {stats.byKeyword.length > MAX_ROWS ? (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {fill(t.cockpit.summary.more, { count: stats.byKeyword.length - MAX_ROWS })}
            </p>
          ) : null}

          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {c.byOutcome}
          </h3>
          <ul className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
            {OUTCOMES.filter((outcome) => stats.byOutcome[outcome].length > 0).map((outcome) => (
              <li key={outcome}>
                <button
                  type="button"
                  onClick={() => onSelectStep(stats.byOutcome[outcome][0]!)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${OUTCOME_FILL[outcome]}`}
                    aria-hidden="true"
                  />
                  <span className="font-semibold tabular-nums">
                    {stats.byOutcome[outcome].length}
                  </span>
                  {c.outcomes[outcome]}
                </button>
              </li>
            ))}
          </ul>

          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {c.byEffect}
          </h3>
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
            {EFFECTS.filter((effect) => stats.byEffect[effect].length > 0).map((effect) => (
              <li key={effect}>
                <span className="font-semibold tabular-nums">{stats.byEffect[effect].length}</span>{' '}
                {t.flow.effects[effect]}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};
