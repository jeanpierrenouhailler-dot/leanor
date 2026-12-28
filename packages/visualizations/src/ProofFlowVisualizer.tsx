import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Link2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { fill, type SupportedLocale, type TranslationDictionary } from '@lvl/i18n';
import { InteractiveMathTree } from '@lvl/math-renderer';
import {
  createStaticBranchingShowcaseProofTimeline,
  createStaticShowcaseProofTimeline,
  deriveProofGraphFromTimeline,
  type DocumentRange,
  type ProofGoalBranch,
  type ProofTimeline,
  type SubexprPopupInfo,
  type TaggedTextNode,
} from '@lvl/proof-model';
import { Button, StaticExampleNotice, StatusLabel } from '@lvl/ui';
import { SubexprInspectorCard, type DisclosureLevel } from './ProofStateView';
import { ProofTreeGraph } from './ProofTreeGraph';

export interface ProofFlowVisualizerProps {
  timeline: ProofTimeline | null;
  leanConnected: boolean;
  locale: SupportedLocale;
  onSelectStepRange?: (range: DocumentRange) => void;
  onQueryTimeline?: () => void;
  onInspectSubexpr?: (node: TaggedTextNode, exprText: string) => void;
  inspectedSubexpr?: SubexprPopupInfo | null;
  isInspectingSubexpr?: boolean;
  subexprUnavailable?: boolean;
  subexprStale?: boolean;
  onClearSubexpr?: () => void;
  disclosureLevel?: DisclosureLevel;
  t: TranslationDictionary;
}

function formatBranchDisplayLabel(branch: ProofGoalBranch): string {
  if (branch.userName) {
    return branch.userName;
  }
  if (branch.goalKey.startsWith('case:')) {
    return branch.goalKey.slice(5);
  }
  return branch.goalKey;
}

export const ProofFlowVisualizer: React.FC<ProofFlowVisualizerProps> = ({
  timeline,
  leanConnected,
  locale,
  onSelectStepRange,
  onQueryTimeline,
  onInspectSubexpr,
  inspectedSubexpr,
  isInspectingSubexpr = false,
  subexprUnavailable = false,
  subexprStale = false,
  onClearSubexpr,
  disclosureLevel = 'intermediate',
  t,
}) => {
  const [staticShowcaseVariant, setStaticShowcaseVariant] = useState<
    'none' | 'implication' | 'branching'
  >('none');
  const [viewMode, setViewMode] = useState<'timeline' | 'tree'>('timeline');
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedGoalKey, setSelectedGoalKey] = useState<string | null>(null);
  const [expandedDepId, setExpandedDepId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const hasRealTimeline =
    leanConnected &&
    timeline !== null &&
    timeline.availability !== 'unavailable' &&
    timeline.steps.length > 0;

  const activeTimeline: ProofTimeline | null = hasRealTimeline
    ? timeline
    : staticShowcaseVariant === 'implication'
      ? createStaticShowcaseProofTimeline(locale)
      : staticShowcaseVariant === 'branching'
        ? createStaticBranchingShowcaseProofTimeline(locale)
        : null;

  const steps = activeTimeline?.steps ?? [];
  const safeIndex = steps.length > 0 ? Math.min(activeIndex, steps.length - 1) : 0;
  const currentEntry = steps[safeIndex] ?? null;

  useEffect(() => {
    setActiveIndex(0);
    setSelectedGoalKey(null);
    setIsPlaying(false);
  }, [activeTimeline?.id]);

  useEffect(() => {
    if (!isPlaying || steps.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        if (prev + 1 >= steps.length) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1200);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  const handleStepSelect = (idx: number) => {
    setActiveIndex(idx);
    setSelectedGoalKey(null);
    setIsPlaying(false);
    const chosen = steps[idx];
    if (chosen && onSelectStepRange) {
      onSelectStepRange(chosen.step.range);
    }
  };

  const handleBranchSelect = (branch: ProofGoalBranch) => {
    setActiveIndex(branch.bornAtStepIndex);
    setSelectedGoalKey(branch.goalKey);
    setIsPlaying(false);
    const chosen = steps[branch.bornAtStepIndex];
    if (chosen && onSelectStepRange) {
      onSelectStepRange(chosen.step.range);
    }
  };

  if (!activeTimeline) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4 space-y-3">
          <StatusLabel tone="neutral" label={t.visualizer.unavailableTitle} />
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {t.visualizer.unavailableBody}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {leanConnected && onQueryTimeline ? (
              <Button variant="primary" size="sm" onClick={onQueryTimeline}>
                <span>{t.visualizer.extractTimeline}</span>
              </Button>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setViewMode('timeline');
                setStaticShowcaseVariant('implication');
              }}
            >
              <span>{t.visualizer.showStaticShowcase}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setViewMode('tree');
                setStaticShowcaseVariant('branching');
              }}
            >
              <span>{t.visualizer.showBranchingShowcase}</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isStatic = activeTimeline.origin === 'static-example';
  const currentGoals = currentEntry?.snapshot.goals ?? [];
  const activeGraph =
    activeTimeline.graph ?? deriveProofGraphFromTimeline(steps, activeTimeline.origin);
  const selectedBranch =
    selectedGoalKey && activeGraph.branches
      ? (activeGraph.branches.find((b) => b.goalKey === selectedGoalKey) ?? null)
      : null;
  const selectedBranchGoal = selectedGoalKey
    ? (currentGoals.find(
        (g) =>
          g.mvarId === selectedGoalKey ||
          (g.userName ? `case:${g.userName}` === selectedGoalKey : false),
      ) ?? null)
    : null;
  const selectedBranchClosed =
    selectedGoalKey !== null &&
    selectedBranchGoal === null &&
    selectedBranch?.closedAtStepIndex !== null &&
    selectedBranch?.closedAtStepIndex !== undefined &&
    safeIndex >= (selectedBranch?.closedAtStepIndex ?? Number.MAX_SAFE_INTEGER);
  const primaryGoal = selectedBranchGoal ?? currentGoals[0] ?? null;
  const currentDiff = currentEntry?.diff ?? null;
  const dependencies = activeTimeline.dependencies ?? [];
  const selectedBranchStepSet = new Set(selectedBranch?.stepIndices ?? []);

  const handleExplorerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (steps.length === 0) {
      return;
    }
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') {
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      handleStepSelect(Math.max(0, safeIndex - 1));
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      handleStepSelect(Math.min(steps.length - 1, safeIndex + 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      handleStepSelect(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      handleStepSelect(steps.length - 1);
    }
  };

  return (
    <div
      className="space-y-4 focus:outline-none"
      tabIndex={0}
      role="region"
      aria-label={t.visualizer.title}
      onKeyDown={handleExplorerKeyDown}
    >
      {isStatic ? (
        <div className="space-y-2">
          <StaticExampleNotice
            title={t.visualizer.staticShowcaseTitle}
            body={t.visualizer.staticShowcaseNotice}
          />
          {!hasRealTimeline ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setStaticShowcaseVariant('implication')}
                  className={`px-2.5 py-1 text-[11px] rounded-md transition-colors cursor-pointer ${
                    staticShowcaseVariant === 'implication'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  implication_demo
                </button>
                <button
                  type="button"
                  onClick={() => setStaticShowcaseVariant('branching')}
                  className={`px-2.5 py-1 text-[11px] rounded-md transition-colors cursor-pointer ${
                    staticShowcaseVariant === 'branching'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  conj_branching_demo
                </button>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStaticShowcaseVariant('none')}>
                <span>{t.visualizer.hideStaticShowcase}</span>
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800 text-xs">
          <StatusLabel
            tone="success"
            label={
              activeTimeline.theoremName
                ? `${t.proof.authorityBannerLean} · ${activeTimeline.theoremName}`
                : t.proof.authorityBannerLean
            }
          />
          <span className="font-mono text-slate-500 dark:text-slate-400">
            {t.proof.originLabel}: {t.proof.originValues[activeTimeline.origin]}
          </span>
        </div>
      )}

      {/* Step Playback Controls + Timeline / Proof Tree Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={safeIndex <= 0}
            onClick={() => handleStepSelect(Math.max(0, safeIndex - 1))}
            aria-label={t.visualizer.prevStep}
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={steps.length <= 1}
            onClick={() => setIsPlaying((prev) => !prev)}
            aria-label={isPlaying ? t.visualizer.pause : t.visualizer.play}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={safeIndex >= steps.length - 1}
            onClick={() => handleStepSelect(Math.min(steps.length - 1, safeIndex + 1))}
            aria-label={t.visualizer.nextStep}
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleStepSelect(0)}
            aria-label={t.visualizer.reset}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label={t.visualizer.title}
            className="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'timeline'}
              onClick={() => setViewMode('timeline')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'timeline'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.visualizer.viewModeTimeline}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'tree'}
              data-tour="video-proof-tree-mode"
              onClick={() => setViewMode('tree')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'tree'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.visualizer.viewModeTree}
            </button>
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {t.visualizer.stepLabel} {safeIndex + 1}/{steps.length}
          </span>
        </div>
      </div>

      {/* Interactive View: Linear Timeline OR Branching Proof Tree Graph */}
      {viewMode === 'tree' ? (
        <ProofTreeGraph
          graph={activeGraph}
          activeStepIndex={safeIndex}
          selectedGoalKey={selectedGoalKey}
          onSelectStep={handleStepSelect}
          onSelectBranch={handleBranchSelect}
          disclosureLevel={disclosureLevel}
          t={t}
        />
      ) : (
        <div className="space-y-1.5" role="list" aria-label={t.visualizer.title}>
          {steps.map((entry, idx) => {
            const active = idx === safeIndex;
            const inSelectedBranch = selectedBranchStepSet.has(idx);
            return (
              <button
                key={entry.step.id}
                type="button"
                onClick={() => handleStepSelect(idx)}
                className={`w-full text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                  active
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/50 text-slate-900 dark:text-slate-100'
                    : inSelectedBranch
                      ? 'border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono tabular-nums text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <code className="font-mono text-xs truncate">{entry.step.tacticSource}</code>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  {entry.step.goalsAfterCount === null
                    ? '—'
                    : fill(t.visualizer.openGoalsCount, { count: entry.step.goalsAfterCount })}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Goal, Context Diff & Hypothesis Visual Flow Stage */}
      {currentEntry ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="space-y-0.5">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {t.visualizer.hypothesisFlow}
              </span>
              <span className="font-mono tabular-nums">
                L{currentEntry.step.range.start.line + 1}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{t.visualizer.beforeTacticHint}</span>
              <span className="font-mono text-[10px]">{t.visualizer.keyboardNavHint}</span>
            </div>
          </div>

          {disclosureLevel !== 'discovery' &&
          currentDiff &&
          (currentDiff.addedHypotheses.length > 0 || currentDiff.removedHypotheses.length > 0) ? (
            <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-2.5 py-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono">
              {currentDiff.addedHypotheses.length > 0 ? (
                <span className="text-emerald-700 dark:text-emerald-400">
                  {t.visualizer.addedHyps}: +{currentDiff.addedHypotheses.join(', +')}
                </span>
              ) : null}
              {currentDiff.removedHypotheses.length > 0 ? (
                <span className="text-amber-700 dark:text-amber-400">
                  {t.visualizer.removedHyps}: -{currentDiff.removedHypotheses.join(', -')}
                </span>
              ) : null}
            </div>
          ) : null}

          {selectedGoalKey && !selectedBranchGoal ? (
            selectedBranchClosed ? (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
                <span>
                  <strong className="font-mono">
                    {selectedBranch ? formatBranchDisplayLabel(selectedBranch) : selectedGoalKey}
                  </strong>{' '}
                  — {t.visualizer.branchClosedPrefix}{' '}
                  {(selectedBranch?.closedAtStepIndex ?? safeIndex) + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedGoalKey(null)}
                  className="text-[11px] underline cursor-pointer shrink-0"
                >
                  {t.visualizer.clearBranchSelection}
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span>
                  <strong className="font-mono">
                    {selectedBranch ? formatBranchDisplayLabel(selectedBranch) : selectedGoalKey}
                  </strong>{' '}
                  — {t.visualizer.branchGoalMissing}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedGoalKey(null)}
                  className="text-[11px] underline cursor-pointer shrink-0"
                >
                  {t.visualizer.clearBranchSelection}
                </button>
              </div>
            )
          ) : primaryGoal ? (
            <div className="grid grid-cols-1 gap-3">
              {selectedGoalKey ? (
                <div className="text-[11px] font-mono text-blue-700 dark:text-blue-300">
                  {t.visualizer.branchFocusLabel}:{' '}
                  <strong>
                    {selectedBranch ? formatBranchDisplayLabel(selectedBranch) : selectedGoalKey}
                  </strong>
                </div>
              ) : null}
              {/* Hypotheses Input Box */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1.5">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t.proof.hypothesesHeading} ({primaryGoal.hypotheses.length})
                </div>
                {primaryGoal.hypotheses.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.visualizer.noHypotheses}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {primaryGoal.hypotheses.map((hyp) => (
                      <div key={hyp.id} className="text-xs flex flex-wrap items-baseline gap-1.5">
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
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
                )}
              </div>

              {/* Directional Connector */}
              <div className="flex items-center justify-center text-slate-400 dark:text-slate-500 py-0.5">
                <ArrowRight className="w-4 h-4 rotate-90" aria-hidden="true" />
              </div>

              {/* Target Goal Output Box */}
              <div className="rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-1">
                <div className="text-[11px] font-medium text-blue-700 dark:text-blue-300">
                  {t.proof.targetHeading}
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                    ⊢
                  </span>
                  <InteractiveMathTree
                    nodes={primaryGoal.targetTypeNodes}
                    fallbackText={primaryGoal.targetTypeText}
                    onSelectNode={onInspectSubexpr}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-xs text-emerald-800 dark:text-emerald-200">
              {t.proof.noGoalsRemaining}
            </div>
          )}

          {currentEntry.pedagogicalNote ? (
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
              {currentEntry.pedagogicalNote.body}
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
        </div>
      ) : null}

      {/* Resolved Lean Dependencies Section (Phase 3) */}
      <div
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2"
        role="region"
        aria-label={t.visualizer.dependenciesHeading}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
            <Link2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{t.visualizer.dependenciesHeading}</span>
          </span>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
            {dependencies.length}
          </span>
        </div>

        {dependencies.length === 0 ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t.visualizer.noDependencies}
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            {dependencies.map((dep) => {
              const isUnresolved = dep.availability === 'unavailable';
              const isExpanded = expandedDepId === dep.id;
              return (
                <li key={dep.id} className="py-2 text-xs">
                  <button
                    type="button"
                    disabled={isUnresolved && !dep.signatureText}
                    onClick={() => setExpandedDepId(isExpanded ? null : dep.id)}
                    className={`w-full flex items-center justify-between gap-3 text-left ${
                      isUnresolved ? 'opacity-60' : 'cursor-pointer'
                    } ${dep.signatureText ? 'cursor-pointer' : ''}`}
                    aria-expanded={isExpanded}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                          {dep.kind}
                        </span>
                        <code
                          className={`font-mono font-medium truncate ${
                            isUnresolved
                              ? 'text-slate-500 dark:text-slate-400 line-through decoration-slate-400/50'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {dep.name}
                        </code>
                        {isUnresolved ? (
                          <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400 shrink-0">
                            {t.visualizer.unresolvedDependency}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {dep.moduleName ? (
                          <span className="truncate">
                            {t.visualizer.moduleLabel}: {dep.moduleName}
                          </span>
                        ) : null}
                        {dep.stepIndices && dep.stepIndices.length > 0 ? (
                          <span className="shrink-0">
                            {t.visualizer.stepsLabel}:{' '}
                            {dep.stepIndices.map((s) => `S${s + 1}`).join(', ')}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {dep.signatureText ? (
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {t.proof.originValues[dep.origin]}
                      </span>
                    )}
                  </button>
                  {isExpanded && dep.signatureText ? (
                    <div className="mt-1.5 space-y-0.5">
                      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                        {t.visualizer.signatureLabel}
                      </div>
                      <pre className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 p-2 text-[11px] font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                        {dep.signatureText}
                      </pre>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
