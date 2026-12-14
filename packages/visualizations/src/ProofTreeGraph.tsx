import React, { useMemo } from 'react';
import { ArrowDown, CheckCircle2, CircleDot, GitBranch, HelpCircle } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { ProofGoalBranch, ProofGraph, ProofGraphNode } from '@lvl/proof-model';

export interface ProofTreeGraphProps {
  graph: ProofGraph | null | undefined;
  activeStepIndex: number;
  selectedGoalKey?: string | null;
  onSelectStep: (stepIndex: number) => void;
  onSelectBranch?: (branch: ProofGoalBranch) => void;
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

function computeBranchDepth(branch: ProofGoalBranch, byKey: Map<string, ProofGoalBranch>): number {
  let depth = 0;
  let curr: ProofGoalBranch | undefined = branch;
  const visited = new Set<string>();
  while (curr?.parentGoalKey && !visited.has(curr.goalKey) && depth < 6) {
    visited.add(curr.goalKey);
    const parent = byKey.get(curr.parentGoalKey);
    if (!parent) {
      break;
    }
    depth += 1;
    curr = parent;
  }
  return depth;
}

function formatGoalDisplayLabel(goalKey: string, userName: string | null): string {
  if (userName) {
    return userName;
  }
  if (goalKey.startsWith('case:')) {
    return goalKey.slice(5);
  }
  return goalKey;
}

export const ProofTreeGraph: React.FC<ProofTreeGraphProps> = ({
  graph,
  activeStepIndex,
  selectedGoalKey = null,
  onSelectStep,
  onSelectBranch,
  t,
}) => {
  const branches = useMemo(() => graph?.branches ?? [], [graph?.branches]);
  const branchByKey = useMemo(() => {
    const map = new Map<string, ProofGoalBranch>();
    for (const b of branches) {
      map.set(b.goalKey, b);
    }
    return map;
  }, [branches]);

  if (!graph || graph.nodes.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-xs text-slate-600 dark:text-slate-400">
        {t.visualizer.treeUnavailable}
      </div>
    );
  }

  const showBranchHierarchy =
    branches.length > 1 || branches.some((b) => Boolean(b.mvarId) || Boolean(b.userName));

  return (
    <div
      className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3"
      role="region"
      aria-label={t.visualizer.viewModeTree}
      data-tour="proof-tree"
    >
      {showBranchHierarchy ? (
        <div className="space-y-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <GitBranch
                className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400"
                aria-hidden="true"
              />
              <span>{t.visualizer.mvarBranchesHeading}</span>
            </span>
            <span className="font-mono tabular-nums">{branches.length}</span>
          </div>

          <div className="space-y-1.5">
            {branches.map((branch) => {
              const depth = computeBranchDepth(branch, branchByKey);
              const isSelected =
                selectedGoalKey === branch.goalKey ||
                (selectedGoalKey === null && branch.stepIndices.includes(activeStepIndex));
              const displayLabel = formatGoalDisplayLabel(branch.goalKey, branch.userName);

              return (
                <div
                  key={branch.goalKey}
                  style={{ paddingLeft: `${depth * 14}px` }}
                  className="flex items-stretch gap-1.5"
                >
                  {depth > 0 ? (
                    <span
                      aria-hidden="true"
                      className="w-2.5 border-l border-b border-slate-300 dark:border-slate-700 rounded-bl-md mb-2 shrink-0"
                    />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      if (onSelectBranch) {
                        onSelectBranch(branch);
                      } else {
                        onSelectStep(branch.bornAtStepIndex);
                      }
                    }}
                    className={`flex-1 min-w-0 text-left rounded-md border px-2.5 py-1.5 transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {displayLabel}
                        </span>
                        {branch.mvarId ? (
                          <code className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {t.visualizer.mvarIdLabel}:{branch.mvarId}
                          </code>
                        ) : null}
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[10px] text-slate-600 dark:text-slate-300 shrink-0">
                        {branch.status === 'closed' ? (
                          <CheckCircle2
                            className="w-3 h-3 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <CircleDot
                            className="w-3 h-3 text-blue-600 dark:text-blue-400"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {branch.status === 'closed'
                            ? `${t.visualizer.mvarBranchClosed} (S${(branch.closedAtStepIndex ?? branch.bornAtStepIndex) + 1})`
                            : t.visualizer.mvarBranchOpen}
                        </span>
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 truncate">
                      ⊢ {branch.targetTypeText}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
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

                {(node.spawnedGoalKeys && node.spawnedGoalKeys.length > 0) ||
                (node.closedGoalKeys && node.closedGoalKeys.length > 0) ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    {node.spawnedGoalKeys && node.spawnedGoalKeys.length > 0 ? (
                      <span>
                        {t.visualizer.spawnedLabel}:{' '}
                        {node.spawnedGoalKeys
                          .map((k) => {
                            const b = branchByKey.get(k);
                            return formatGoalDisplayLabel(k, b?.userName ?? null);
                          })
                          .join(', ')}
                      </span>
                    ) : null}
                    {node.closedGoalKeys && node.closedGoalKeys.length > 0 ? (
                      <span>
                        {t.visualizer.closedBranchLabel}:{' '}
                        {node.closedGoalKeys
                          .map((k) => {
                            const b = branchByKey.get(k);
                            return formatGoalDisplayLabel(k, b?.userName ?? null);
                          })
                          .join(', ')}
                      </span>
                    ) : null}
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
    </div>
  );
};
