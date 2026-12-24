import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { ScreenTourId, TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';

/** Screens already offered (or shown) on this computer, as a JSON array. */
export const STORAGE_SCREEN_TOUR_SEEN_KEY = 'lvl.screenTour.seen';
/** Whether the first-visit card is offered at all: '1' (default) or '0'. */
export const STORAGE_SCREEN_TOUR_PROMPTS_KEY = 'lvl.screenTour.prompts';

export function readSeenScreens(): ScreenTourId[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_SCREEN_TOUR_SEEN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((value): value is ScreenTourId => typeof value === 'string')
      : [];
  } catch {
    return [];
  }
}

export function writeSeenScreens(screens: readonly ScreenTourId[]): void {
  try {
    window.localStorage.setItem(STORAGE_SCREEN_TOUR_SEEN_KEY, JSON.stringify([...screens]));
  } catch {
    // Storage may be unavailable: the card is then simply offered again later.
  }
}

/**
 * First visible element carrying the anchor. The same anchor may exist twice
 * (desktop and mobile navigation): the hidden copy has an empty box.
 */
export function findTourTarget(target: string | undefined): HTMLElement | null {
  if (!target) {
    return null;
  }
  const matches = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`));
  return (
    matches.find((el) => {
      const box = el.getBoundingClientRect();
      return box.width > 0 || box.height > 0;
    }) ?? null
  );
}

/** Height of the step card used for its placement (title, text, buttons). */
const CARD_HEIGHT_ESTIMATE = 230;

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ScreenTourPromptProps {
  screen: ScreenTourId;
  t: TranslationDictionary;
  onStart: () => void;
  onDismiss: () => void;
}

/** Small, non-blocking card offered on the first visit of a screen. */
export const ScreenTourPrompt: React.FC<ScreenTourPromptProps> = ({
  screen,
  t,
  onStart,
  onDismiss,
}) => {
  const s = t.screenTour;
  const tour = s.screens[screen];
  return (
    <aside
      role="complementary"
      aria-label={s.promptLabel}
      className="fixed bottom-4 right-4 z-30 w-[340px] max-w-[calc(100vw-32px)] rounded-xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 shadow-xl p-4 space-y-2"
    >
      <div className="flex items-start gap-2">
        <HelpCircle
          className="w-4 h-4 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {s.promptTitle} {tour.name}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={s.closePrompt}
          className="ml-auto -mt-1 -mr-1 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{tour.intro}</p>
      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          {s.later}
        </Button>
        <Button variant="primary" size="sm" onClick={onStart}>
          {s.start} ({tour.steps.length} {s.promptSteps})
        </Button>
      </div>
    </aside>
  );
};

export interface ScreenTourProps {
  open: boolean;
  screen: ScreenTourId;
  t: TranslationDictionary;
  onClose: () => void;
}

/** Step-by-step spotlight over the elements of one screen. */
export const ScreenTour: React.FC<ScreenTourProps> = ({ open, screen, t, onClose }) => {
  const s = t.screenTour;
  const steps = s.screens[screen].steps;
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useState(CARD_HEIGHT_ESTIMATE);
  const step = steps[Math.min(index, steps.length - 1)];

  useEffect(() => {
    if (open) {
      setIndex(0);
    }
  }, [open, screen]);

  const measure = useCallback(() => {
    const el = open ? findTourTarget(step?.target) : null;
    if (!el) {
      setRect(null);
      return;
    }
    const box = el.getBoundingClientRect();
    setRect({ top: box.top, left: box.left, width: box.width, height: box.height });
  }, [open, step]);

  // Bring the element into view, then follow it while the page scrolls or
  // resizes (smooth scrolling moves it after the first measure).
  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    // Instant scroll: a smooth one is cut short when the page is still
    // laying out (e.g. right after a screen change). A tall element is shown
    // from its top rather than from its middle.
    const el = findTourTarget(step?.target);
    if (el) {
      const tall = el.getBoundingClientRect().height > window.innerHeight * 0.6;
      el.scrollIntoView?.({ block: tall ? 'start' : 'center' });
    }
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, step, measure]);

  useEffect(() => {
    if (open) {
      cardRef.current?.focus();
    }
  }, [open, index]);

  // Place the card with its real height (texts differ from step to step).
  useLayoutEffect(() => {
    const height = cardRef.current?.offsetHeight;
    if (open && height && height !== cardHeight) {
      setCardHeight(height);
    }
  });

  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    } else if (event.key === 'ArrowRight' && !isLast) {
      setIndex((i) => i + 1);
    } else if (event.key === 'ArrowLeft' && !isFirst) {
      setIndex((i) => i - 1);
    }
  };

  if (!open || !step) {
    return null;
  }

  const cardWidth = Math.min(380, window.innerWidth - 24);
  const maxTop = Math.max(12, window.innerHeight - cardHeight - 12);
  const maxLeft = Math.max(12, window.innerWidth - cardWidth - 12);
  let cardTop = Math.max(12, window.innerHeight / 2 - cardHeight / 2);
  let cardLeft = Math.max(12, window.innerWidth / 2 - cardWidth / 2);
  if (rect) {
    const below = rect.top + rect.height + 12;
    const above = rect.top - 12 - cardHeight;
    if (below + cardHeight <= window.innerHeight - 12) {
      cardTop = below;
      cardLeft = Math.min(Math.max(12, rect.left), maxLeft);
    } else if (above >= 12) {
      cardTop = above;
      cardLeft = Math.min(Math.max(12, rect.left), maxLeft);
    } else {
      // The element fills the window: keep the card in a corner.
      cardTop = maxTop;
      cardLeft = maxLeft;
    }
  }
  cardTop = Math.min(Math.max(12, cardTop), maxTop);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${s.dialogLabel} — ${s.screens[screen].name}`}
    >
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
          data-testid="screen-tour-highlight"
        />
      ) : (
        <div className="fixed inset-0 z-40 bg-slate-950/55 pointer-events-none" />
      )}

      <div
        ref={cardRef}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="fixed z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-4 outline-none"
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
      >
        <div className="flex items-center gap-2 mb-2">
          <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {s.screens[screen].name} · {s.stepOf} {index + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={s.close}
            className="ml-auto p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{step.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {step.body}
        </p>
        {step.target && !rect ? (
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 italic">
            {s.notShown}
          </p>
        ) : null}

        <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
          {steps.map((item, idx) => (
            <span
              key={item.id}
              className={`h-1.5 rounded-full transition-all ${
                idx === index ? 'w-5 bg-blue-600' : 'w-1.5 bg-slate-300 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        <div className="mt-3 flex items-center justify-end gap-2">
          {!isFirst ? (
            <Button variant="ghost" size="sm" onClick={() => setIndex((i) => i - 1)}>
              {s.previous}
            </Button>
          ) : null}
          <Button
            variant="primary"
            size="sm"
            onClick={() => (isLast ? onClose() : setIndex((i) => i + 1))}
          >
            {isLast ? s.finish : s.next}
          </Button>
        </div>
      </div>
    </div>
  );
};
