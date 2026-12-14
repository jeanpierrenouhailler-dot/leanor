import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  CircleAlert,
  CircleDot,
} from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button, InfoTip } from '@lvl/ui';
import type { ActivePage } from './TopHeader';

/**
 * IDE-like decision aid: a persistent checklist of the canonical journey
 * (connect the engine → open a project → pick content → sync → explore →
 * read the verdict). The step to perform right now is highlighted directly
 * on the real UI through its data-tour anchor, and the final step surfaces
 * the green/red Lean verification verdict.
 */
export interface GuidedWorkflowContext {
  /** A Lean LSP session is running. */
  connected: boolean;
  /** A project is open. */
  hasProject: boolean;
  /** A document is open in the editor. */
  hasDocument: boolean;
  /** The open document was fully synced and its verification result is fresh. */
  synced: boolean;
  /** A proof state (goals/hypotheses) was returned by the engine. */
  hasProofState: boolean;
  verificationStatus: 'verified_by_lean' | 'failed_in_lean' | 'pending';
}

export interface GuidedWorkflowProps {
  context: GuidedWorkflowContext;
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  t: TranslationDictionary;
}

interface WorkflowStep {
  id: 'connect' | 'project' | 'content' | 'sync' | 'explore' | 'result';
  /** Page the target anchor lives on; null when the anchor is global. */
  page: ActivePage | null;
  target: string;
  done: boolean;
  label: string;
  instruction: string;
  success: string;
}

const STORAGE_COLLAPSED_KEY = 'lvl.workflow.collapsed';

const isPageActive = (page: ActivePage | null, activePage: ActivePage) =>
  page === null || page === activePage;

export const GuidedWorkflow: React.FC<GuidedWorkflowProps> = ({
  context,
  activePage,
  onNavigate,
  t,
}) => {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  /** Manually selected step (go back to it); null = automatic tracking. */
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // Storage may be unavailable; collapsing still works for the session.
      }
      return next;
    });
  };

  const steps = useMemo<WorkflowStep[]>(() => {
    const w = t.workflow;
    return [
      {
        id: 'connect',
        page: null,
        target: 'connect-lean',
        done: context.connected,
        label: w.connectLabel,
        instruction: w.connectInstruction,
        success: w.connectSuccess,
      },
      {
        id: 'project',
        page: context.hasProject ? 'workbench' : 'welcome',
        target: context.hasProject ? 'project-panel' : 'open-demo',
        done: context.hasProject,
        label: w.projectLabel,
        instruction: w.projectInstruction,
        success: w.projectSuccess,
      },
      {
        id: 'content',
        page: 'workbench',
        target: 'project-panel',
        done: context.hasDocument,
        label: w.contentLabel,
        instruction: w.contentInstruction,
        success: w.contentSuccess,
      },
      {
        id: 'sync',
        page: 'workbench',
        target: 'sync-document',
        done: context.synced,
        label: w.syncLabel,
        instruction: w.syncInstruction,
        success: w.syncSuccess,
      },
      {
        id: 'explore',
        page: 'workbench',
        target: 'query-proof-state',
        done: context.hasProofState,
        label: w.exploreLabel,
        instruction: w.exploreInstruction,
        success: w.exploreSuccess,
      },
      {
        id: 'result',
        page: 'workbench',
        target: 'verification-result',
        done: context.verificationStatus !== 'pending',
        label: w.resultLabel,
        instruction: w.resultInstruction,
        success:
          context.verificationStatus === 'verified_by_lean'
            ? w.resultOk
            : context.verificationStatus === 'failed_in_lean'
              ? w.resultError
              : w.resultSuccessPending,
      },
    ];
  }, [context, t]);

  const firstUndone = steps.findIndex((s) => !s.done);
  const activeIndex = firstUndone === -1 ? steps.length - 1 : firstUndone;
  const doneCount = steps.filter((s) => s.done).length;
  const resultState = context.verificationStatus;
  const autoStep = steps[activeIndex];
  // Go back to a clicked step (even an already-done one); null = automatic.
  const selectedStep = selectedId ? (steps.find((s) => s.id === selectedId) ?? null) : null;
  const displayStep = selectedStep ?? autoStep;

  // Spotlight the element to use right now: scroll it into view and attach a
  // pulsing outline (green/red for the final verdict). No highlight while the
  // panel is collapsed or while the target lives on another page.
  useEffect(() => {
    if (collapsed || !displayStep || !isPageActive(displayStep.page, activePage)) {
      return;
    }
    const el = document.querySelector<HTMLElement>(`[data-tour="${displayStep.target}"]`);
    if (!el) {
      return;
    }
    const verdictClass =
      displayStep.id === 'result'
        ? resultState === 'verified_by_lean'
          ? 'wf-highlight-ok'
          : resultState === 'failed_in_lean'
            ? 'wf-highlight-error'
            : null
        : null;
    const baseClass = verdictClass ?? 'wf-highlight-active';
    if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    el.classList.add(baseClass);
    return () => {
      el.classList.remove('wf-highlight-active');
      el.classList.remove('wf-highlight-ok');
      el.classList.remove('wf-highlight-error');
    };
  }, [displayStep, activePage, collapsed, resultState]);

  const wrongPage =
    !collapsed && displayStep !== undefined && !isPageActive(displayStep.page, activePage);

  const selectStep = (step: WorkflowStep) => {
    setSelectedId((prev) => (prev === step.id ? null : step.id));
  };

  const pageName = (page: ActivePage | null) =>
    page === 'welcome'
      ? t.workflow.pageWelcome
      : page === 'workbench'
        ? t.workflow.pageWorkbench
        : t.workflow.pageLibrary;

  const statusIcon = (step: WorkflowStep, isAutoActive: boolean) => {
    if (step.done && selectedId !== step.id) {
      return (
        <CheckCircle2
          className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
      );
    }
    if (isAutoActive || selectedId === step.id) {
      return <CircleDot className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />;
    }
    return <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600" aria-hidden="true" />;
  };

  return (
    <aside aria-label={t.workflow.title} className="fixed bottom-4 right-4 z-50 print:hidden">
      {collapsed ? (
        <button
          type="button"
          onClick={toggleCollapsed}
          title={t.workflow.expandTip}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 shadow-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{t.workflow.title}</span>
          <span className="rounded-full bg-blue-50 dark:bg-blue-950 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
            {doneCount}/{steps.length}
          </span>
        </button>
      ) : (
        <div className="w-[22rem] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
          <header className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
            <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.workflow.title}
            </h2>
            <span className="rounded-full bg-blue-50 dark:bg-blue-950 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
              {doneCount}/{steps.length}
            </span>
            <span className="ml-auto inline-flex items-center gap-1">
              <InfoTip text={t.workflow.stepActionTip} side="top" />
              <button
                type="button"
                onClick={toggleCollapsed}
                title={t.workflow.collapseTip}
                aria-label={t.workflow.collapseTip}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>
            </span>
          </header>
          {selectedId !== null ? (
            <div className="px-4 pt-2.5">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-300 underline decoration-dotted cursor-pointer hover:text-blue-900 dark:hover:text-blue-100"
              >
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
                {t.workflow.autoMode}
              </button>
            </div>
          ) : null}
          <ol className="px-4 py-3 space-y-1 max-h-[60vh] overflow-auto">
            {steps.map((step, index) => {
              const isAutoActive = index === activeIndex && selectedId === null;
              const isDisplayed = displayStep?.id === step.id;
              return (
                <li key={step.id} className="rounded-lg">
                  <button
                    type="button"
                    onClick={() => selectStep(step)}
                    title={t.workflow.stepActionTip}
                    aria-pressed={selectedId === step.id}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left cursor-pointer transition-colors ${
                      isDisplayed
                        ? 'bg-blue-50 dark:bg-blue-950/60'
                        : step.done
                          ? 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          : 'opacity-70 hover:opacity-100 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {statusIcon(step, isAutoActive)}
                    <span
                      className={`text-xs font-semibold ${
                        step.done
                          ? 'text-emerald-700 dark:text-emerald-400 line-through decoration-emerald-400/60'
                          : isAutoActive || selectedId === step.id
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {step.label}
                    </span>
                    <span className="ml-auto text-[10px] uppercase tracking-wide text-slate-400">
                      {selectedId === step.id
                        ? t.workflow.statusActive
                        : step.done
                          ? t.workflow.statusDone
                          : isAutoActive
                            ? t.workflow.statusActive
                            : t.workflow.statusPending}
                    </span>
                    {isDisplayed ? (
                      <ChevronUp className="w-3 h-3 text-blue-500" aria-hidden="true" />
                    ) : null}
                  </button>
                  {isDisplayed ? (
                    <div className="px-2 pb-2 pt-1 space-y-2">
                      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                        {step.instruction}
                      </p>
                      {wrongPage && step.page ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {pageName(step.page)}
                          </span>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onNavigate(step.page as ActivePage)}
                          >
                            {t.workflow.goButton}
                          </Button>
                        </div>
                      ) : null}
                      <p
                        className={`flex items-start gap-1.5 text-[11px] leading-relaxed ${
                          step.id === 'result' && resultState === 'verified_by_lean'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : step.id === 'result' && resultState === 'failed_in_lean'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {step.id === 'result' && resultState === 'failed_in_lean' ? (
                          <CircleAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : step.done ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{step.success}</span>
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </aside>
  );
};
