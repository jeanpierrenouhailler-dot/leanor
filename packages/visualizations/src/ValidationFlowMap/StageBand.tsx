import React, { useId, useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import type { DocumentPosition, FlowStage, FlowStageId } from '@lvl/proof-model';
import { Button } from '@lvl/ui';
import type { DisclosureLevel } from '../ProofStateView';
import { fill, OUTCOME_STYLES } from './presentation';

export interface StageBandProps {
  stages: FlowStage[];
  /** Absent when the displayed code is not the one the messages are about. */
  onShowInCode?: (position: DocumentPosition) => void;
  level?: DisclosureLevel;
  t: FlowDictionary;
}

/** The seven stages of the validation of one declaration, with their evidence. */
export const StageBand: React.FC<StageBandProps> = ({
  stages,
  onShowInCode,
  level = 'intermediate',
  t,
}) => {
  const s = t.stages;
  const [openId, setOpenId] = useState<FlowStageId | null>(null);
  const detailId = useId();
  const open = stages.find((stage) => stage.id === openId);

  return (
    <section
      aria-label={s.title}
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3"
    >
      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{s.title}</h2>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{s.order}</p>
      <ol className="mt-2 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
        {stages.map((stage) => {
          const { icon: Icon, text, border } = OUTCOME_STYLES[stage.outcome];
          const isOpen = stage.id === openId;
          return (
            <li key={stage.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={isOpen ? detailId : undefined}
                onClick={() => setOpenId(isOpen ? null : stage.id)}
                className={`h-full w-full rounded-md border border-slate-200 dark:border-slate-700 border-l-4 px-2.5 py-1.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${border} ${
                  isOpen
                    ? 'bg-blue-50 dark:bg-blue-950/50'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="block text-xs font-medium text-slate-900 dark:text-slate-100">
                  {s.labels[stage.id]}
                </span>
                <span className={`mt-0.5 flex items-start gap-1 text-xs font-semibold ${text}`}>
                  <Icon className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
                  {s.outcomes[stage.outcome]}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div id={detailId} className="mt-2.5 text-xs leading-relaxed">
        {open ? (
          <div className="space-y-2 text-slate-700 dark:text-slate-300">
            <p>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {s.labels[open.id]} ·{' '}
                <span className={OUTCOME_STYLES[open.outcome].text}>
                  {s.outcomes[open.outcome]}.
                </span>
              </span>{' '}
              {fill(s.reasons[open.reason], { name: open.constantName ?? '' })}
            </p>
            {open.messages.length > 0 ? (
              <div>
                <p className="font-medium">{s.messages}</p>
                <ul className="mt-1 space-y-1.5">
                  {open.messages.map((message, index) => (
                    <li
                      key={index}
                      className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2"
                    >
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span
                          className={`font-medium ${OUTCOME_STYLES[message.severity === 'error' ? 'failed' : 'pending'].text}`}
                        >
                          {t.statuses[message.severity]}
                        </span>
                        {message.position
                          ? fill(s.line, { line: message.position.line + 1 })
                          : null}
                        {message.position && onShowInCode ? (
                          <Button size="sm" onClick={() => onShowInCode(message.position!)}>
                            {t.inspector.showInCode}
                          </Button>
                        ) : null}
                      </p>
                      <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono">
                        {message.text}
                      </pre>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="flex items-start gap-1.5">
              <BookOpen
                className="w-3.5 h-3.5 mt-0.5 shrink-0 text-violet-700 dark:text-violet-300"
                aria-hidden="true"
              />
              <span>
                <span className="font-medium text-violet-700 dark:text-violet-300">
                  {t.statuses.pedagogical}
                </span>{' '}
                · {s.help[open.id]}
              </span>
            </p>
            <p className="text-slate-600 dark:text-slate-400">
              {t.inspector.provenance} · {t.provenance[open.provenance.category]}.
              {level === 'discovery' ? null : (
                <>
                  {' '}
                  {t.rules[open.provenance.rule]}
                  {open.provenance.sources.length > 0
                    ? ` ${t.inspector.sources} · ${open.provenance.sources
                        .map((source) => t.sources[source])
                        .join(', ')}.`
                    : ''}
                </>
              )}
              {level === 'expert' ? (
                <code className="ml-1 font-mono">
                  {open.reason} · {open.provenance.rule}
                </code>
              ) : null}
            </p>
          </div>
        ) : (
          <p className="text-slate-600 dark:text-slate-400">{s.open}</p>
        )}
      </div>
    </section>
  );
};
