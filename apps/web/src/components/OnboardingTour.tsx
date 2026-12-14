import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, MousePointerClick, Square } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';

export interface OnboardingContext {
  connectionState: string;
  hasProject: boolean;
  hasDocument: boolean;
  hasSession: boolean;
  hasDeclarations: boolean;
  hasInteractiveProof: boolean;
  aiConfigured: boolean;
}

export interface OnboardingTourProps {
  open: boolean;
  context: OnboardingContext;
  t: TranslationDictionary;
  onClose: () => void;
}

interface TourStep {
  id: string;
  title: string;
  body: string;
  target?: string;
}

interface AutoAction {
  selectors: string[];
  /** Optional pick among all elements matching a selector (default: first). */
  pick?: (elements: HTMLElement[]) => HTMLElement | null;
  waitFor?: (ctx: OnboardingContext) => boolean;
  timeoutMs: number;
  /**
   * Optional second action chained once this one's waitFor is satisfied.
   * Only steps that genuinely need two clicks declare one: re-evaluating
   * generically after the state changed would re-click anchors the step
   * never intended to touch (e.g. navigating after the demo project opened).
   */
  chained?: (ctx: OnboardingContext) => AutoAction | null;
}

function getAutoAction(stepId: string, context: OnboardingContext): AutoAction | null {
  switch (stepId) {
    case 'connect':
      if (context.hasSession) {
        return null;
      }
      return {
        selectors: ['[data-tour="connect-lean"] button'],
        waitFor: (c) => c.hasSession,
        timeoutMs: 60_000,
      };
    case 'demo':
      if (context.hasProject && context.hasDocument) {
        // Connecting already opened the demo project: just bring the workbench up.
        // The anchor sits directly on the nav button.
        return { selectors: ['[data-tour="nav-workbench"]'], timeoutMs: 8_000 };
      }
      if (context.hasProject) {
        // Project open but no document selected yet: pick the first file.
        return {
          selectors: ['[data-tour="project-panel"] ul button'],
          waitFor: (c) => c.hasDocument,
          timeoutMs: 30_000,
        };
      }
      return {
        selectors: [
          '[data-tour="open-demo"] button',
          '[data-tour="project-panel"] ul button',
          '[data-tour="project-panel"] button',
        ],
        waitFor: (c) => c.hasProject && c.hasDocument,
        timeoutMs: 90_000,
      };
    case 'declarations':
      if (context.hasDeclarations) {
        return { selectors: ['[data-tour="declarations"] ul button'], timeoutMs: 8_000 };
      }
      // The auto-selected entry file (Phase0Demo.lean) is import + comments
      // only: it legitimately has no symbols. Open the theorem file instead,
      // then the follow-up action clicks the first listed declaration.
      return {
        selectors: ['[data-tour="project-panel"] ul button'],
        pick: (elements) =>
          elements.find((el) => el.textContent?.includes('Basic.lean')) ?? elements[0] ?? null,
        waitFor: (c) => c.hasDeclarations,
        timeoutMs: 90_000,
        chained: (c) => getAutoAction('declarations', c),
      };
    case 'subexpr':
      if (context.hasInteractiveProof) {
        return { selectors: ['[data-tour="proof-state"] [role="button"]'], timeoutMs: 15_000 };
      }
      // No goal is displayed at the current position (e.g. the selected
      // declaration starts before any tactic): query the proof state at the
      // cursor first, then the follow-up action clicks an underlined term.
      return {
        selectors: ['[data-tour="query-proof-state"]'],
        waitFor: (c) => c.hasInteractiveProof,
        timeoutMs: 30_000,
        chained: (c) => getAutoAction('subexpr', c),
      };
    case 'graph': {
      // Second pass (after the tree tab is already selected): click a branch or
      // node inside the proof tree to show state-aware selection.
      const treeTab = document.querySelector<HTMLElement>(
        '[data-tour="proof-graph"] [role="tab"]:nth-of-type(2)',
      );
      if (treeTab?.getAttribute('aria-selected') === 'true') {
        return { selectors: ['[data-tour="proof-tree"] button'], timeoutMs: 8_000 };
      }
      return {
        selectors: ['[data-tour="proof-graph"] [role="tab"]:nth-of-type(2)'],
        timeoutMs: 8_000,
        chained: (c) => getAutoAction('graph', c),
      };
    }
    case 'ai-settings': {
      // The settings modal hides the workbench: while it is open, the follow-up
      // pass closes it so the tour can carry on. Otherwise, open it to show
      // where the OpenRouter key and free-model picker live.
      if (document.querySelector('[data-tour="ai-settings"]')) {
        return { selectors: ['[data-tour="settings-close"]'], timeoutMs: 8_000 };
      }
      return {
        selectors: ['[data-tour="open-settings"]'],
        timeoutMs: 8_000,
        chained: (c) => getAutoAction('ai-settings', c),
      };
    }
    default:
      return null;
  }
}

function buildSteps(context: OnboardingContext, t: TranslationDictionary): TourStep[] {
  const connected = context.hasSession;
  const steps: TourStep[] = [
    { id: 'welcome', title: t.onboarding.welcomeTitle, body: t.onboarding.welcomeBody },
    {
      id: 'connect',
      title: t.onboarding.connectTitle,
      body: connected ? t.onboarding.connectBodyConnected : t.onboarding.connectBody,
      target: 'connect-lean',
    },
  ];
  steps.push({
    id: 'demo',
    title: t.onboarding.demoTitle,
    body: context.hasProject ? t.onboarding.demoBodyOpen : t.onboarding.demoBody,
    target: context.hasProject ? 'project-panel' : 'open-demo',
  });
  if (context.hasDocument && connected) {
    steps.push({
      id: 'declarations',
      title: t.onboarding.declarationsTitle,
      body: t.onboarding.declarationsBody,
      target: 'declarations',
    });
  }
  steps.push({
    id: 'proof-state',
    title: t.onboarding.proofStateTitle,
    body: t.onboarding.proofStateBody,
    target: 'proof-state',
  });
  if (connected && context.hasDocument) {
    steps.push({
      id: 'subexpr',
      title: t.onboarding.subexprTitle,
      body: t.onboarding.subexprBody,
      target: 'proof-state',
    });
  }
  steps.push({
    id: 'graph',
    title: t.onboarding.graphTitle,
    body: t.onboarding.graphBody,
    target: 'proof-graph',
  });
  steps.push({
    id: 'ai-settings',
    title: t.onboarding.aiSettingsTitle,
    body: context.aiConfigured
      ? t.onboarding.aiSettingsBodyConfigured
      : t.onboarding.aiSettingsBody,
    target: 'open-settings',
  });
  steps.push({
    id: 'ai-assistant',
    title: t.onboarding.aiAssistantTitle,
    body: t.onboarding.aiAssistantBody,
    target: 'ai-assistant',
  });
  steps.push({
    id: 'position-tip',
    title: t.onboarding.positionTipTitle,
    body: t.onboarding.positionTipBody,
  });
  steps.push({ id: 'done', title: t.onboarding.doneTitle, body: t.onboarding.doneBody });
  return steps;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ open, context, t, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);
  const [auto, setAuto] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [cursorVisible, setCursorVisible] = useState(false);
  const [clickPulse, setClickPulse] = useState(0);

  const contextRef = useRef(context);
  contextRef.current = context;
  const stepIndexRef = useRef(stepIndex);
  stepIndexRef.current = stepIndex;

  // Memoized: buildSteps returns fresh objects, and `measure` below depends on
  // `step` — an unmemoized value would re-run the highlight effect every render.
  const steps = React.useMemo(() => buildSteps(context, t), [context, t]);
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  const measure = useCallback(() => {
    if (!open || !step?.target) {
      setRect(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const box = el.getBoundingClientRect();
    setRect({ top: box.top, left: box.left, width: box.width, height: box.height });
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [open, step]);

  useEffect(() => {
    if (!open) {
      return;
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, measure]);

  useEffect(() => {
    if (open) {
      setStepIndex(0);
      setAuto(false);
      setCursor(null);
      setCursorVisible(false);
    }
  }, [open]);

  const stopAuto = useCallback(() => {
    setAuto(false);
    setCursorVisible(false);
  }, []);

  // Auto demo runner: performs the real UI actions at a slow pace with an
  // enlarged cursor, one step at a time. Keyed on stepIndex so live context
  // updates (connection established, document opened...) never restart it.
  useEffect(() => {
    if (!open || !auto) {
      return;
    }
    let cancelled = false;

    const advance = () => {
      const last = stepsRef.current.length - 1;
      if (stepIndexRef.current >= last) {
        setAuto(false);
        setCursorVisible(false);
      } else {
        setStepIndex((i) => Math.min(i + 1, last));
      }
    };

    const findElement = (action: AutoAction): HTMLElement | null => {
      for (const selector of action.selectors) {
        const matches = Array.from(document.querySelectorAll<HTMLElement>(selector));
        if (matches.length === 0) {
          continue;
        }
        const picked = action.pick ? action.pick(matches) : matches[0];
        if (picked) {
          return picked;
        }
      }
      return null;
    };

    const performAction = async (action: AutoAction) => {
      // Locate the element while it appears (page switch, symbols loading...),
      // stopping early once the expected state is already reached.
      const deadline = Date.now() + action.timeoutMs;
      let el: HTMLElement | null = null;
      while (!cancelled && Date.now() < deadline) {
        el = findElement(action);
        if (el || action.waitFor?.(contextRef.current)) {
          break;
        }
        await sleep(500);
      }
      if (cancelled || !el) {
        return;
      }

      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await sleep(600);
      if (cancelled) {
        return;
      }
      const box = el.getBoundingClientRect();
      setCursor({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
      setCursorVisible(true);
      await sleep(1_200);
      if (cancelled) {
        return;
      }
      setClickPulse((p) => p + 1);
      // The anchor may be the interactive element itself or a wrapper around it.
      const clickTarget = el.closest<HTMLElement>('button, [role="button"]') ?? el;
      clickTarget.click();

      // Wait for the expected state change before moving on.
      const waitDeadline = Date.now() + action.timeoutMs;
      while (!cancelled && action.waitFor && Date.now() < waitDeadline) {
        if (action.waitFor(contextRef.current)) {
          break;
        }
        await sleep(300);
      }
    };

    const run = async () => {
      await sleep(400);
      if (cancelled) {
        return;
      }
      const currentStep = stepsRef.current[stepIndexRef.current];
      if (!currentStep) {
        stopAuto();
        return;
      }
      const action = getAutoAction(currentStep.id, contextRef.current);

      if (!action) {
        await sleep(3_000);
        if (!cancelled) {
          advance();
        }
        return;
      }

      await performAction(action);
      if (cancelled) {
        return;
      }

      // A step may chain a second action once its state changed: e.g. the
      // declarations step first opens the theorem file, then clicks the first
      // listed declaration. Steps without an explicit chain stop here.
      const followUp = action.chained?.(contextRef.current) ?? null;
      if (followUp && followUp.selectors.join('|') !== action.selectors.join('|')) {
        await performAction(followUp);
        if (cancelled) {
          return;
        }
      }

      // Linger so the result of the last action is visible, then move on.
      await sleep(2_500);
      if (!cancelled) {
        advance();
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [open, auto, stepIndex, stopAuto]);

  if (!open) {
    return null;
  }

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;
  const cardTop = rect ? Math.min(rect.top + rect.height + 12, window.innerHeight - 240) : null;
  const cardLeft = rect
    ? Math.max(12, Math.min(rect.left, window.innerWidth - 404))
    : window.innerWidth / 2 - 196;

  return (
    <div role="dialog" aria-modal="true" aria-label={t.onboarding.welcomeTitle}>
      {rect ? (
        <div
          className="fixed z-40 rounded-xl ring-2 ring-blue-500 pointer-events-none transition-all duration-200"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.55)',
          }}
        />
      ) : (
        <div className="fixed inset-0 z-40 bg-slate-950/55 pointer-events-none" />
      )}

      {auto && cursor ? (
        <div
          className="fixed z-[70] pointer-events-none"
          style={{
            left: cursor.x,
            top: cursor.y,
            opacity: cursorVisible ? 1 : 0,
            transition:
              'left 900ms cubic-bezier(0.4, 0, 0.2, 1), top 900ms cubic-bezier(0.4, 0, 0.2, 1), opacity 300ms',
          }}
        >
          <div className="relative -translate-x-1 -translate-y-1">
            {clickPulse > 0 ? (
              <span
                key={clickPulse}
                className="absolute -left-4 -top-4 h-9 w-9 rounded-full bg-blue-500/40 animate-ping"
                // A single pulse: an infinite ping reads as repeated clicking.
                style={{ animationIterationCount: 1 }}
              />
            ) : null}
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              className="drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)]"
              aria-hidden="true"
            >
              <path
                d="m4 4 7.07 17 2.51-7.39L21 11.07z"
                fill="#1d4ed8"
                stroke="#ffffff"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      ) : null}

      <div
        className="fixed z-50 w-[380px] max-w-[calc(100vw-24px)] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-4"
        style={{
          top: cardTop ?? window.innerHeight / 2 - 140,
          left: cardLeft,
        }}
      >
        <div className="flex items-center gap-2 mb-2">
          <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t.onboarding.stepOf} {stepIndex + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={() => {
              stopAuto();
              onClose();
            }}
            className="ml-auto text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            {t.onboarding.skip}
          </button>
        </div>

        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{step.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {step.body}
        </p>

        <div className="mt-3 flex items-center gap-1.5">
          {steps.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex ? 'w-5 bg-blue-600' : 'w-1.5 bg-slate-300 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          {auto ? (
            <>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {t.onboarding.autoDemoHint}
              </span>
              <Button variant="secondary" size="sm" className="ml-auto shrink-0" onClick={stopAuto}>
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.onboarding.autoDemoStop}</span>
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStepIndex(0);
                  setAuto(true);
                }}
              >
                <MousePointerClick className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.onboarding.autoDemo}</span>
              </Button>
              <div className="ml-auto flex items-center gap-2">
                {!isFirst ? (
                  <Button variant="ghost" size="sm" onClick={() => setStepIndex((i) => i - 1)}>
                    {t.onboarding.previous}
                  </Button>
                ) : null}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => (isLast ? onClose() : setStepIndex((i) => i + 1))}
                >
                  {isLast ? t.onboarding.finish : t.onboarding.next}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
