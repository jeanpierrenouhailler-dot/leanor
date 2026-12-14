import React from 'react';
import { ArrowDown, CheckCircle2, CircleDot, GitBranch, HelpCircle } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { ProofGraph, ProofGraphNode } from '@lvl/proof-model';

export interface ProofTreeGraphProps {
  graph: ProofGraph | null | undefined;
  activeStepIndex: number;
  onSelectStep: (stepIndex: number) => void;
  t: TranslationDictionary;
}

function getStatusIcon(status: ProofGraphNode['status']) {
  switch (status) {
    case 'closed':
      return (
        <CheckCircle2
          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
          aria-hidden="true"
        />
      );
    case 'branched':
      return (
        <GitBranch
          className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0"
          aria-hidden="true"
        />
      );
    case 'open':
      return (
        <CircleDot
          className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0"
          aria-hidden="true"
        />
      );
    default:
      return <HelpCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
  }
}

export const ProofTreeGraph: React.FC<ProofTreeGraphProps> = ({
  graph,
  activeStepIndex,
  onSelectStep,
  t,
}) => {
  if (!graph || graph.nodes.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-xs text-slate-600 dark:text-slate-400">
        {t.visualizer.treeUnavailable}
      </div>
    );
  }

  return (
    <div
      className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3"
      role="region"
      aria-label={t.visualizer.viewModeTree}
    >
      {graph.nodes.map((node, idx) => {
        const isActive = node.stepIndex === activeStepIndex;
        const hasNext = idx < graph.nodes.length - 1;
        const statusLabel =
          node.status === 'closed'
            ? t.visualizer.closedGoalLabel
            : node.status === 'branched'
              ? `${t.visualizer.branchSplitLabel} · ${node.goalsCount ?? 0} ${t.visualizer.openGoalsCount}`
              : node.goalsCount === null
                ? '—'
                : `${node.goalsCount} ${t.visualizer.openGoalsCount}`;

        const branchCount =
          node.goalsCount && node.goalsCount > 1 ? Math.min(node.goalsCount, 3) : 1;

        return (
          <div key={node.id} className="space-y-1.5">
            <button
              type="button"
              onClick={() => onSelectStep(node.stepIndex)}
              aria-current={isActive ? 'step' : undefined}
              className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors cursor-pointer space-y-1.5 ${
                isActive
                  ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/50 text-slate-900 dark:text-slate-100'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono tabular-nums text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                    {String(node.stepIndex + 1).padStart(2, '0')}
                  </span>
                  <code className="font-mono text-xs font-medium truncate">{node.label}</code>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                  {getStatusIcon(node.status)}
                  <span>{statusLabel}</span>
                </span>
              </div>

              {node.primaryTargetText ? (
                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 truncate">
                  ⊢ {node.primaryTargetText}
                </div>
              ) : null}

              {node.addedHypotheses.length > 0 || node.removedHypotheses.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono pt-0.5">
                  {node.addedHypotheses.map((hyp) => (
                    <span key={`add-${hyp}`} className="text-emerald-700 dark:text-emerald-400">
                      + {hyp}
                    </span>
                  ))}
                  {node.removedHypotheses.map((hyp) => (
                    <span key={`rem-${hyp}`} className="text-amber-700 dark:text-amber-400">
                      - {hyp}
                    </span>
                  ))}
                </div>
              ) : null}
            </button>

            {hasNext ? (
              <div className="flex items-center justify-center py-0.5">
                {branchCount > 1 ? (
                  <svg
                    width="120"
                    height="22"
                    viewBox="0 0 120 22"
                    className="text-blue-500/70 dark:text-blue-400/70"
                    aria-hidden="true"
                  >
                    <path
                      d="M60 0 L60 8 M60 8 L24 20 M60 8 L96 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    <circle cx="24" cy="20" r="2.5" fill="currentColor" />
                    <circle cx="96" cy="20" r="2.5" fill="currentColor" />
                  </svg>
                ) : (
                  <ArrowDown
                    className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                )}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
