import React, { useEffect, useMemo, useRef, useState } from 'react';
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
const STORAGE_POSITION_KEY = 'lvl.workflow.position';

interface PanelPosition {
  left: number;
  top: number;
}

/** Clamp a panel position so it always stays fully inside the viewport. */
function clampPosition(pos: PanelPosition, width: number, height: number): PanelPosition {
  const margin = 8;
  const maxLeft = Math.max(margin, window.innerWidth - width - margin);
  const maxTop = Math.max(margin, window.innerHeight - height - margin);
  return {
    left: Math.min(Math.max(margin, pos.left), maxLeft),
    top: Math.min(Math.max(margin, pos.top), maxTop),
  };
}

const isPageActive = (page: ActivePage | null, activePage: ActivePage) =>
  page === null || page === activePage;

function readStoredCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export const GuidedWorkflow: React.FC<GuidedWorkflowProps> = ({
  context,
  activePage,
  onNavigate,
  t,
}) => {
  const [collapsed, setCollapsed] = useState(readStoredCollapsed);
  // The open panel would cover the details of the explorer's map: it starts
  // folded there, and gets its stored state back on the other pages.
  useEffect(() => {
    setCollapsed(activePage === 'explorer' || readStoredCollapsed());
  }, [activePage]);
  /** Manually selected step (go back to it); null = automatic tracking. */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Panel position; null = default anchored bottom-right. */
  const [position, setPosition] = useState<PanelPosition | null>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_POSITION_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as PanelPosition;
      if (typeof parsed.left !== 'number' || typeof parsed.top !== 'number') {
        return null;
      }
      // Clamp against the current viewport (it may have changed since).
      return clampPosition(parsed, 360, 480);
    } catch {
      return null;
    }
  });
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ pointerX: number; pointerY: number; left: number; top: number } | null>(
    null,
  );
  // Mirror of the latest position: pointermove updates are deferred by React,
  // so the pointerup handler cannot rely on the `position` state alone.
  const positionRef = useRef<PanelPosition | null>(position);

  const persistPosition = (pos: PanelPosition) => {
    try {
      window.localStorage.setItem(STORAGE_POSITION_KEY, JSON.stringify(pos));
    } catch {
      // Storage may be unavailable; dragging still works for the session.
    }
  };

  const onHeaderPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    // Buttons inside the header (help, collapse) keep their click behavior.
    if ((event.target as HTMLElement).closest('button')) {
      return;
    }
    const panel = panelRef.current;
    if (!panel) {
      return;
    }
    const rect = panel.getBoundingClientRect();
    const current = position ?? {
      left: rect.left,
      top: rect.top,
    };
    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      left: current.left,
      top: current.top,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is unavailable in some environments (e.g. jsdom).
    }
    event.preventDefault();
  };

  const onHeaderPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel) {
      return;
    }
    const rect = panel.getBoundingClientRect();
    const next = clampPosition(
      {
        left: drag.left + (event.clientX - drag.pointerX),
        top: drag.top + (event.clientY - drag.pointerY),
      },
      rect.width,
      rect.height,
    );
    setPosition(next);
    positionRef.current = next;
  };

  const onHeaderPointerUp = () => {
    if (dragRef.current && positionRef.current) {
      persistPosition(positionRef.current);
    }
    dragRef.current = null;
  };

  // Keep the dragged panel inside the viewport when the window resizes.
  useEffect(() => {
    if (!position) {
      return;
    }
    const onResize = () => {
      const panel = panelRef.current;
      if (!panel) {
        return;
      }
      const rect = panel.getBoundingClientRect();
      setPosition((prev) => (prev ? clampPosition(prev, rect.width, rect.height) : prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [position]);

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
        : page === 'explorer'
          ? t.flow.title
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
    <aside
      ref={panelRef}
      aria-label={t.workflow.title}
      className={`fixed z-50 print:hidden ${position ? '' : 'bottom-4 right-4'}`}
      style={position ? { left: position.left, top: position.top } : undefined}
    >
      {collapsed ? (
        <button
          type="button"
          onClick={toggleCollapsed}
          title={t.workflow.expandTip}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 shadow-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{t.workflow.title}</span>
          <span className="rounded-md bg-blue-50 dark:bg-blue-950 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
            {doneCount}/{steps.length}
          </span>
        </button>
      ) : (
        <div className="w-[22rem] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
          <header
            onPointerDown={onHeaderPointerDown}
            onPointerMove={onHeaderPointerMove}
            onPointerUp={onHeaderPointerUp}
            onPointerCancel={onHeaderPointerUp}
            title={t.workflow.dragTip}
            className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 cursor-grab touch-none select-none active:cursor-grabbing"
          >
            <Compass
              className="w-4 h-4 text-blue-600 dark:text-blue-400 pointer-events-none"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pointer-events-none">
              {t.workflow.title}
            </h2>
            <span className="rounded-md bg-blue-50 dark:bg-blue-950 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 pointer-events-none">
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
