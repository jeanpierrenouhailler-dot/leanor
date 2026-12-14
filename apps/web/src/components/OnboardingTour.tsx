import React, { useCallback, useEffect, useState } from 'react';
import { Compass } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';

export interface OnboardingContext {
  connectionState: string;
  hasProject: boolean;
  hasDocument: boolean;
  hasSession: boolean;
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

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ open, context, t, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);

  const steps = React.useMemo(() => buildSteps(context, t), [context, t]);
  const step = steps[Math.min(stepIndex, steps.length - 1)];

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
    }
  }, [open]);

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
            onClick={onClose}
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
        </div>
      </div>
    </div>
  );
};
