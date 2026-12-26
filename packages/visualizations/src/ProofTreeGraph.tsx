import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  GitBranch,
  HelpCircle,
  Minimize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { fill, type TranslationDictionary } from '@lvl/i18n';
import type { ProofGoalBranch, ProofGraph, ProofGraphNode } from '@lvl/proof-model';
import type { DisclosureLevel } from './ProofStateView';

export interface ProofTreeGraphProps {
  graph: ProofGraph | null | undefined;
  activeStepIndex: number;
  selectedGoalKey?: string | null;
  onSelectStep: (stepIndex: number) => void;
  onSelectBranch?: (branch: ProofGoalBranch) => void;
  disclosureLevel?: DisclosureLevel;
  t: TranslationDictionary;
}

const ZOOM_STEPS = [75, 100, 125, 150] as const;
type ZoomPercent = (typeof ZOOM_STEPS)[number];

const ZOOM_SCALE_CLASS: Record<ZoomPercent, string> = {
  75: 'scale-75 origin-top-left',
  100: 'scale-100 origin-top-left',
  125: 'scale-125 origin-top-left',
  150: 'scale-150 origin-top-left',
};

const DEPTH_PADDING_CLASS = ['pl-0', 'pl-3.5', 'pl-7', 'pl-10', 'pl-14', 'pl-16', 'pl-20'] as const;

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

function hasCollapsedAncestor(
  branch: ProofGoalBranch,
  byKey: Map<string, ProofGoalBranch>,
  collapsedKeys: ReadonlySet<string>,
): boolean {
  let curr = branch.parentGoalKey ? byKey.get(branch.parentGoalKey) : undefined;
  let guard = 0;
  const visited = new Set<string>([branch.goalKey]);
  while (curr && !visited.has(curr.goalKey) && guard < 12) {
    if (collapsedKeys.has(curr.goalKey)) {
      return true;
    }
    visited.add(curr.goalKey);
    curr = curr.parentGoalKey ? byKey.get(curr.parentGoalKey) : undefined;
    guard += 1;
  }
  return false;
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
  disclosureLevel = 'intermediate',
  t,
}) => {
  const [zoomPercent, setZoomPercent] = useState<ZoomPercent>(100);
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(() => new Set());
  const [compactOverride, setCompactOverride] = useState<boolean | null>(null);

  const branches = useMemo(() => graph?.branches ?? [], [graph?.branches]);
  const branchByKey = useMemo(() => {
    const map = new Map<string, ProofGoalBranch>();
    for (const b of branches) {
      map.set(b.goalKey, b);
    }
    return map;
  }, [branches]);

  const childCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of branches) {
      if (b.parentGoalKey) {
        counts.set(b.parentGoalKey, (counts.get(b.parentGoalKey) ?? 0) + 1);
      }
    }
    return counts;
  }, [branches]);

  const activePathKeys = useMemo(() => {
    const keys = new Set<string>();
    const seed =
      (selectedGoalKey ? branchByKey.get(selectedGoalKey) : undefined) ??
      branches.find((b) => b.stepIndices.includes(activeStepIndex));
    let curr: ProofGoalBranch | undefined = seed;
    let guard = 0;
    while (curr && !keys.has(curr.goalKey) && guard < 12) {
      keys.add(curr.goalKey);
      curr = curr.parentGoalKey ? branchByKey.get(curr.parentGoalKey) : undefined;
      guard += 1;
    }
    return keys;
  }, [activeStepIndex, branchByKey, branches, selectedGoalKey]);

  if (!graph || graph.nodes.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-xs text-slate-600 dark:text-slate-400">
        {t.visualizer.treeUnavailable}
      </div>
    );
  }

  const isLargeGraph = branches.length > 10 || graph.nodes.length > 16;
  const isCompact = compactOverride ?? isLargeGraph;
  const showBranchHierarchy =
    branches.length > 1 || branches.some((b) => Boolean(b.mvarId) || Boolean(b.userName));

  const zoomIndex = ZOOM_STEPS.indexOf(zoomPercent);
  const stepZoomOut = () => {
    if (zoomIndex > 0) {
      setZoomPercent(ZOOM_STEPS[zoomIndex - 1]!);
    }
  };
  const stepZoomIn = () => {
    if (zoomIndex < ZOOM_STEPS.length - 1) {
      setZoomPercent(ZOOM_STEPS[zoomIndex + 1]!);
    }
  };
  const toggleCollapse = (goalKey: string) => {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(goalKey)) {
        next.delete(goalKey);
      } else {
        next.add(goalKey);
      }
      return next;
    });
  };

  return (
    <div
      className="space-y-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3"
      role="region"
      aria-label={t.visualizer.viewModeTree}
      data-tour="proof-tree"
      data-zoom={zoomPercent}
    >
      {/* Zoom & Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800 text-[11px]">
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={stepZoomOut}
            disabled={zoomIndex <= 0}
            aria-label={t.visualizer.zoomOut}
            title={t.visualizer.zoomOut}
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoomPercent(100)}
            aria-label={t.visualizer.zoomReset}
            title={t.visualizer.zoomReset}
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            onClick={stepZoomIn}
            disabled={zoomIndex >= ZOOM_STEPS.length - 1}
            aria-label={t.visualizer.zoomIn}
            title={t.visualizer.zoomIn}
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          aria-pressed={isCompact}
          onClick={() => setCompactOverride(!isCompact)}
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
            isCompact
              ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Minimize2 className="w-3 h-3" aria-hidden="true" />
          <span>{t.visualizer.compactModeLabel}</span>
        </button>
      </div>

      {/* Scrollable Pan & Scale Viewport */}
      <div className="overflow-auto max-h-[28rem] pr-1">
        <div className={`space-y-3 transition-transform ${ZOOM_SCALE_CLASS[zoomPercent]}`}>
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
                  if (hasCollapsedAncestor(branch, branchByKey, collapsedKeys)) {
                    return null;
                  }
                  const depth = computeBranchDepth(branch, branchByKey);
                  const depthClass = DEPTH_PADDING_CLASS[Math.min(depth, 6)] ?? 'pl-20';
                  const hasChildren = (childCounts.get(branch.goalKey) ?? 0) > 0;
                  const isCollapsed = collapsedKeys.has(branch.goalKey);
                  const isSelected =
                    selectedGoalKey === branch.goalKey ||
                    (selectedGoalKey === null && branch.stepIndices.includes(activeStepIndex));
                  const isOnActivePath = activePathKeys.has(branch.goalKey);
                  const displayLabel = formatGoalDisplayLabel(branch.goalKey, branch.userName);
                  const isHeuristicParent = !branch.mvarId && branch.parentGoalKey !== null;

                  return (
                    <div
                      key={branch.goalKey}
                      className={`flex items-stretch gap-1.5 ${depthClass}`}
                    >
                      {depth > 0 ? (
                        <span
                          aria-hidden="true"
                          className="w-2.5 border-l border-b border-slate-300 dark:border-slate-700 rounded-bl-md mb-2 shrink-0"
                        />
                      ) : null}
                      {hasChildren ? (
                        <button
                          type="button"
                          onClick={() => toggleCollapse(branch.goalKey)}
                          aria-expanded={!isCollapsed}
                          aria-label={
                            isCollapsed ? t.visualizer.expandBranch : t.visualizer.collapseBranch
                          }
                          title={
                            isCollapsed ? t.visualizer.expandBranch : t.visualizer.collapseBranch
                          }
                          className="self-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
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
                            : isOnActivePath
                              ? 'border-blue-300 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-950/20 hover:bg-blue-50/50 dark:hover:bg-blue-950/30'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {displayLabel}
                            </span>
                            {disclosureLevel !== 'discovery' && branch.mvarId ? (
                              <code className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {t.visualizer.mvarIdLabel}:{branch.mvarId}
                              </code>
                            ) : null}
                            {isHeuristicParent ? (
                              <span className="rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                                {t.visualizer.heuristicParentBadge}
                              </span>
                            ) : null}
                            {isOnActivePath && !isSelected && disclosureLevel !== 'discovery' ? (
                              <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400">
                                {t.visualizer.activePathLabel}
                              </span>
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
                        {!isCompact || isSelected ? (
                          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 truncate">
                            ⊢ {branch.targetTypeText}
                          </div>
                        ) : null}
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
                    ? `${t.visualizer.branchSplitLabel} · ${fill(t.visualizer.openGoalsCount, { count: node.goalsCount ?? 0 })}`
                    : node.goalsCount === null
                      ? '—'
                      : fill(t.visualizer.openGoalsCount, { count: node.goalsCount });

              const branchCount =
                node.goalsCount && node.goalsCount > 1 ? Math.min(node.goalsCount, 3) : 1;

              return (
                <div key={node.id} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectStep(node.stepIndex)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`w-full text-left rounded-lg border px-3 transition-colors cursor-pointer ${
                      isCompact && !isActive ? 'py-1.5 space-y-0.5' : 'py-2.5 space-y-1.5'
                    } ${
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

                    {(!isCompact || isActive) && node.primaryTargetText ? (
                      <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 truncate">
                        ⊢ {node.primaryTargetText}
                      </div>
                    ) : null}

                    {(!isCompact || isActive) &&
                    ((node.spawnedGoalKeys && node.spawnedGoalKeys.length > 0) ||
                      (node.closedGoalKeys && node.closedGoalKeys.length > 0)) ? (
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

                    {(!isCompact || isActive) &&
                    disclosureLevel !== 'discovery' &&
                    (node.addedHypotheses.length > 0 || node.removedHypotheses.length > 0) ? (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono pt-0.5">
                        {node.addedHypotheses.map((hyp) => (
                          <span
                            key={`add-${hyp}`}
                            className="text-emerald-700 dark:text-emerald-400"
                          >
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
      </div>
    </div>
  );
};
