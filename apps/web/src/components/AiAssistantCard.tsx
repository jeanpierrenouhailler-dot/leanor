import React, { useEffect, useId, useState } from 'react';
import { Bot, ChevronDown, ChevronRight, Loader2, Sparkles } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { Explanation } from '@lvl/proof-model';
import { Button, InfoTip } from '@lvl/ui';

export interface AiAssistantCardProps {
  explanation: Explanation | null;
  isBusy: boolean;
  error: string | null;
  configured: boolean;
  modelName?: string | null;
  defaultOpen?: boolean;
  onExplain: () => void;
  t: TranslationDictionary;
}

/**
 * Pedagogical AI panel. By Rule 1 the AI output is always displayed with an
 * explicit non-formal disclaimer (origin ai-proposal, isFormalProof: false).
 */
export const AiAssistantCard: React.FC<AiAssistantCardProps> = ({
  explanation,
  isBusy,
  error,
  configured,
  modelName = null,
  defaultOpen = true,
  onExplain,
  t,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const bodyId = useId();

  useEffect(() => {
    if (isBusy || explanation || error) {
      setIsOpen(true);
    }
  }, [isBusy, explanation, error]);

  const handleExplainClick = () => {
    setIsOpen(true);
    onExplain();
  };

  return (
    <section
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
      role="region"
      aria-label={t.ai.panelTitle}
      data-tour="ai-assistant"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50/70 dark:bg-slate-900/70">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-controls={bodyId}
            title={isOpen ? t.ai.collapseHint : t.ai.expandHint}
            className="inline-flex items-center gap-2 min-w-0 text-left cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md py-0.5 pr-1"
          >
            {isOpen ? (
              <ChevronDown
                className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <ChevronRight
                className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
                aria-hidden="true"
              />
            )}
            <Bot
              className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-violet-700 dark:group-hover:text-violet-300 transition-colors">
                {t.ai.panelTitle}
              </span>
              {!isOpen ? (
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {isBusy
                    ? t.ai.busy
                    : explanation
                      ? `${t.ai.readyBadge} · ${explanation.title}`
                      : t.ai.expandHint}
                </span>
              ) : null}
            </span>
          </button>
          <InfoTip text={t.tooltips.aiPanel} side="bottom" />
        </div>

        <span className="inline-flex items-center gap-1 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy || !configured}
            onClick={handleExplainClick}
            aria-label={t.ai.explainButton}
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{t.ai.explainButton}</span>
          </Button>
          <InfoTip text={t.tooltips.aiExplain} side="bottom" />
        </span>
      </div>

      {isOpen ? (
        <div
          id={bodyId}
          className="border-t border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 bg-slate-50/40 dark:bg-slate-950/40"
        >
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.ai.panelDescription}</p>

          {modelName ? (
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
              {t.ai.modelLabel} : {modelName}
            </p>
          ) : null}

          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
            <span className="font-medium">{t.ai.transmittedFieldsLabel} :</span>{' '}
            {t.ai.transmittedFieldsValue}
          </p>

          {!configured ? (
            <p className="text-[11px] text-amber-700 dark:text-amber-400">{t.ai.notConfigured}</p>
          ) : null}

          {isBusy ? (
            <p className="text-[11px] text-slate-600 dark:text-slate-300">{t.ai.busy}</p>
          ) : null}

          {error ? (
            <p className="text-[11px] text-red-700 dark:text-red-400" role="alert">
              {t.ai.errorPrefix} : {error}
            </p>
          ) : null}

          {explanation ? (
            <div className="rounded-md border border-violet-200 dark:border-violet-900/60 bg-violet-50/40 dark:bg-violet-950/20 p-3 space-y-2">
              <div className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                {explanation.title}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {explanation.body}
              </p>
              <div className="rounded border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 space-y-0.5">
                <div className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                  ⚠ {t.ai.disclaimerTitle}
                </div>
                <p className="text-[10px] text-amber-800 dark:text-amber-300 leading-relaxed">
                  {t.ai.disclaimerBody}
                </p>
              </div>
            </div>
          ) : !isBusy && !error ? (
            <p className="text-[11px] text-slate-400 dark:text-slate-500">{t.ai.empty}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};
