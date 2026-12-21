import React from 'react';
import { Bot, Loader2, Sparkles } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import type { Explanation, FlowNode } from '@lvl/proof-model';
import { Button } from '@lvl/ui';

/** An explanation, with what it was written for. */
export interface StoredFlowExplanation {
  explanation: Explanation;
  documentVersion: number;
  /** Code of the element when it was explained, to tell when it changed. */
  code: string | null;
  model: string | null;
}

/** Whether the element, or the document around it, changed since. */
export const isOutdated = (stored: StoredFlowExplanation, node: FlowNode): boolean =>
  stored.code !== node.code || stored.documentVersion !== node.documentVersion;

export interface FlowAiExplanationProps {
  node: FlowNode;
  /** False on a stale map, or for an element without Lean data to send. */
  canExplain: boolean;
  configured: boolean;
  model: string | null;
  stored: StoredFlowExplanation | null;
  isBusy: boolean;
  errorCode: string | null;
  onExplain: () => void;
  t: FlowDictionary;
}

/**
 * Explanation of one element of the map by the AI assistant. It is a proposal:
 * shown apart, never merged with what Lean reported, and it changes no status.
 */
export const FlowAiExplanation: React.FC<FlowAiExplanationProps> = ({
  node,
  canExplain,
  configured,
  model,
  stored,
  isBusy,
  errorCode,
  onExplain,
  t,
}) => {
  const a = t.ai;
  const outdated = stored !== null && isOutdated(stored, node);
  const error = errorCode ? (a.errors[errorCode as keyof typeof a.errors] ?? a.errors.other) : null;

  return (
    <section
      aria-label={a.title}
      className="border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
          <Bot className="w-4 h-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
          {a.title}
        </h3>
        <span className="rounded-full border border-violet-300 dark:border-violet-800 px-2 py-0.5 text-[11px] font-medium text-violet-800 dark:text-violet-300">
          {t.provenance['ai-proposal']}
        </span>
      </div>
      <p className="mt-1.5">{a.intro}</p>
      {!configured ? (
        <p className="mt-1.5 text-amber-800 dark:text-amber-300">{a.notConfigured}</p>
      ) : !canExplain ? (
        <p className="mt-1.5">{a.unavailable}</p>
      ) : (
        <>
          <p className="mt-1.5 text-slate-600 dark:text-slate-400">
            {a.sent}
            {model ? ` ${a.model.replace('{model}', model)}` : ''}
          </p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-2"
            disabled={isBusy}
            onClick={onExplain}
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{stored ? a.again : a.explain}</span>
          </Button>
        </>
      )}
      <div aria-live="polite">
        {isBusy ? <p className="mt-2">{a.busy}</p> : null}
        {error && !isBusy ? (
          <p role="alert" className="mt-2 text-red-700 dark:text-red-400">
            {error}
          </p>
        ) : null}
      </div>
      {stored ? (
        <div className="mt-2 rounded-md border border-violet-200 dark:border-violet-900/60 bg-violet-50/50 dark:bg-violet-950/20 p-2.5 space-y-2">
          {outdated ? (
            <p className="font-medium text-amber-800 dark:text-amber-300">{a.outdated}</p>
          ) : null}
          <p className="whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200">
            {stored.explanation.body}
          </p>
          <p className="border-t border-violet-200 dark:border-violet-900/60 pt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            {a.disclaimer}
            {stored.model ? ` ${a.writtenBy.replace('{model}', stored.model)}` : ''}
          </p>
        </div>
      ) : null}
    </section>
  );
};
