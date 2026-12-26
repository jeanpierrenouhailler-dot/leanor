import React from 'react';
import { X } from 'lucide-react';
import type {
  Explanation,
  ProofSnapshot,
  SubexprPopupInfo,
  TaggedTextNode,
} from '@lvl/proof-model';
import { NO_GOAL_AT_CURSOR } from '@lvl/proof-model';
import type { TranslationDictionary } from '@lvl/i18n';
import { InteractiveMathTree, MathExpression } from '@lvl/math-renderer';
import { Button, StaticExampleNotice, StatusLabel } from '@lvl/ui';

export type DisclosureLevel = 'discovery' | 'intermediate' | 'expert';

export interface ProofStatePanelProps {
  snapshot: ProofSnapshot | null;
  leanConnected: boolean;
  staticExplanation?: Explanation | null;
  onInspectSubexpr?: (node: TaggedTextNode, exprText: string) => void;
  inspectedSubexpr?: SubexprPopupInfo | null;
  isInspectingSubexpr?: boolean;
  subexprUnavailable?: boolean;
  subexprStale?: boolean;
  onClearSubexpr?: () => void;
  disclosureLevel?: DisclosureLevel;
  t: TranslationDictionary;
}

export interface SubexprInspectorCardProps {
  inspectedSubexpr?: SubexprPopupInfo | null;
  isInspectingSubexpr?: boolean;
  subexprUnavailable?: boolean;
  subexprStale?: boolean;
  onClearSubexpr?: () => void;
  disclosureLevel?: DisclosureLevel;
  t: TranslationDictionary;
}

export const SubexprInspectorCard: React.FC<SubexprInspectorCardProps> = ({
  inspectedSubexpr,
  isInspectingSubexpr = false,
  subexprUnavailable = false,
  subexprStale = false,
  onClearSubexpr,
  disclosureLevel = 'intermediate',
  t,
}) => {
  if (!isInspectingSubexpr && !inspectedSubexpr && !subexprUnavailable) {
    return null;
  }

  return (
    <div
      className="rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/50 dark:bg-blue-950/25 p-3 space-y-2 text-xs"
      role="region"
      aria-label={t.proof.inspectingSubexpr}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-blue-900 dark:text-blue-200">
          {t.proof.inspectingSubexpr}
        </span>
        <div className="flex items-center gap-2">
          {inspectedSubexpr ? (
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {t.proof.originValues[inspectedSubexpr.origin]}
            </span>
          ) : null}
          {onClearSubexpr ? (
            <Button variant="ghost" size="sm" onClick={onClearSubexpr} aria-label={t.actions.close}>
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      {subexprStale ? (
        <div
          role="status"
          className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200"
        >
          {t.proof.subexprStale}
        </div>
      ) : null}

      {isInspectingSubexpr ? (
        <p className="text-slate-600 dark:text-slate-400">{t.verification.checking}</p>
      ) : inspectedSubexpr ? (
        <div className="space-y-1.5">
          {inspectedSubexpr.exprText ? (
            <div>
              <MathExpression expression={inspectedSubexpr.exprText} className="font-semibold" />
            </div>
          ) : null}
          {inspectedSubexpr.typeText ? (
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                {t.proof.subexprTypeLabel}:
              </span>
              <MathExpression expression={inspectedSubexpr.typeText} />
            </div>
          ) : null}
          {disclosureLevel !== 'discovery' && inspectedSubexpr.explicitExprText ? (
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                {t.proof.subexprExplicitLabel}:
              </span>
              <MathExpression expression={inspectedSubexpr.explicitExprText} />
            </div>
          ) : null}
          {inspectedSubexpr.docString ? (
            <div className="pt-1 border-t border-blue-200/70 dark:border-blue-900/50 text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                {t.proof.subexprDocLabel}
              </span>
              {inspectedSubexpr.docString}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-slate-600 dark:text-slate-400">{t.proof.subexprUnavailable}</p>
      )}
    </div>
  );
};

export const ProofStateView: React.FC<ProofStatePanelProps> = ({
  snapshot,
  leanConnected,
  staticExplanation,
  onInspectSubexpr,
  inspectedSubexpr,
  isInspectingSubexpr = false,
  subexprUnavailable = false,
  subexprStale = false,
  onClearSubexpr,
  disclosureLevel = 'intermediate',
  t,
}) => {
  if (!leanConnected || !snapshot || snapshot.availability === 'unavailable') {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4">
          <StatusLabel tone="neutral" label={t.proof.unknownOrUnavailable} />
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {snapshot?.errorMessage === NO_GOAL_AT_CURSOR
              ? t.proof.noGoalAtCursor
              : (snapshot?.errorMessage ?? t.proof.unknownDescription)}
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

  const hasInteractiveTrees = snapshot.goals.some(
    (g) => Boolean(g.targetTypeNodes) || g.hypotheses.some((h) => Boolean(h.typeNodes)),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 pb-2 border-b border-slate-200 dark:border-slate-800">
        <StatusLabel tone="success" label={t.proof.authorityBannerLean} />
        <span className="font-mono tabular-nums">
          {t.proof.originLabel}: {t.proof.originValues[snapshot.origin]} · L
          {snapshot.position.line + 1}
          {disclosureLevel === 'discovery' ? '' : `:${snapshot.position.character + 1}`}
        </span>
      </div>

      {hasInteractiveTrees && onInspectSubexpr ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t.proof.clickToInspectHint}
        </p>
      ) : null}

      <SubexprInspectorCard
        inspectedSubexpr={inspectedSubexpr}
        isInspectingSubexpr={isInspectingSubexpr}
        subexprUnavailable={subexprUnavailable}
        subexprStale={subexprStale}
        onClearSubexpr={onClearSubexpr}
        disclosureLevel={disclosureLevel}
        t={t}
      />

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
            {disclosureLevel !== 'discovery' ? (
              <span>{t.proof.originValues[goal.origin]}</span>
            ) : null}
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
                    <InteractiveMathTree
                      nodes={hyp.typeNodes}
                      fallbackText={hyp.typeText}
                      onSelectNode={onInspectSubexpr}
                    />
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
              <InteractiveMathTree
                nodes={goal.targetTypeNodes}
                fallbackText={goal.targetTypeText}
                onSelectNode={onInspectSubexpr}
              />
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
