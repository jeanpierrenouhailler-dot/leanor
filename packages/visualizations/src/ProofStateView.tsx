import React from 'react';
import type { ProofSnapshot, Explanation } from '@lvl/proof-model';
import type { TranslationDictionary } from '@lvl/i18n';
import { MathExpression } from '@lvl/math-renderer';
import { StaticExampleNotice, StatusLabel } from '@lvl/ui';

export interface ProofStatePanelProps {
  snapshot: ProofSnapshot | null;
  leanConnected: boolean;
  staticExplanation?: Explanation | null;
  t: TranslationDictionary;
}

export const ProofStateView: React.FC<ProofStatePanelProps> = ({
  snapshot,
  leanConnected,
  staticExplanation,
  t,
}) => {
  if (!leanConnected || !snapshot || snapshot.availability === 'unavailable') {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4">
          <StatusLabel tone="neutral" label={t.proof.unknownOrUnavailable} />
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {snapshot?.errorMessage ?? t.proof.unknownDescription}
          </p>
        </div>

        {staticExplanation ? (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <StaticExampleNotice
              title={t.proof.staticIllustrationTitle}
              body={t.proof.staticIllustrationNote}
            />
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{t.proof.originValues[staticExplanation.origin]}</span>
                <span>{staticExplanation.title}</span>
              </div>
              <p className="mt-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {staticExplanation.body}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 pb-2 border-b border-slate-200 dark:border-slate-800">
        <StatusLabel tone="success" label={t.proof.authorityBannerLean} />
        <span className="font-mono tabular-nums">
          {t.proof.originLabel}: {t.proof.originValues[snapshot.origin]} · L
          {snapshot.position.line + 1}:{snapshot.position.character + 1}
        </span>
      </div>

      {snapshot.goals.length === 0 && !snapshot.termGoalText ? (
        <p className="text-xs text-slate-600 dark:text-slate-400">{t.proof.noGoalsRemaining}</p>
      ) : null}

      {snapshot.goals.map((goal, idx) => (
        <div
          key={goal.id}
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {t.proof.goalsHeading} #{idx + 1}
              {goal.userName ? ` · ${goal.userName}` : ''}
            </span>
            <span>{t.proof.originValues[goal.origin]}</span>
          </div>

          {goal.hypotheses.length > 0 ? (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.proof.hypothesesHeading}
              </div>
              <div className="space-y-1 pl-2 border-l border-slate-200 dark:border-slate-700">
                {goal.hypotheses.map((hyp) => (
                  <div key={hyp.id} className="text-xs flex flex-wrap items-baseline gap-1.5">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {hyp.names.join(' ')}
                    </span>
                    <span className="text-slate-400">:</span>
                    <MathExpression expression={hyp.typeText} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.proof.targetHeading}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-blue-600 dark:text-blue-400 font-semibold">⊢</span>
              <MathExpression expression={goal.targetTypeText} />
            </div>
          </div>
        </div>
      ))}

      {snapshot.termGoalText ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.proof.termGoalHeading}
          </div>
          <MathExpression expression={snapshot.termGoalText} />
        </div>
      ) : null}
    </div>
  );
};
