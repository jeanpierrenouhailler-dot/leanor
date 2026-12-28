import React, { useId } from 'react';
import { Code2, Flag } from 'lucide-react';
import type { CockpitDictionary, FlowDictionary } from '@lvl/i18n';
import {
  pipelineFocus,
  type DocumentPosition,
  type PipelineStep,
  type PipelineStepId,
} from '@lvl/proof-model';
import { Button } from '@lvl/ui';
import { CARD, PIPELINE_TONES, fill } from './styles';

export interface PipelineChartProps {
  steps: PipelineStep[];
  selectedId: PipelineStepId | null;
  onSelect: (id: PipelineStepId | null) => void;
  /** Absent when the code shown is not the one the messages are about. */
  onShowInCode?: (position: DocumentPosition) => void;
  /** Lean or the analysis is working right now. */
  isLive: boolean;
  onAnalyse?: () => void;
  onCancel?: () => void;
  /** Said instead of where processing stands, when the steps cannot tell it. */
  notice?: string;
  t: { cockpit: CockpitDictionary; flow: FlowDictionary };
}

const labelOf = (step: PipelineStep, t: PipelineChartProps['t']) =>
  step.id === 'dependencies' ? t.cockpit.pipeline.dependencies : t.flow.stages.labels[step.id];

const reasonOf = (step: PipelineStep, t: PipelineChartProps['t']) =>
  step.stage
    ? t.flow.stages.reasons[step.stage.reason]
    : t.cockpit.pipeline.dependencyReasons[
        step.reason as keyof CockpitDictionary['pipeline']['dependencyReasons']
      ];

/** The stages of the validation as a pipeline: horizontal on wide screens. */
export const PipelineChart: React.FC<PipelineChartProps> = ({
  steps,
  selectedId,
  onSelect,
  onShowInCode,
  isLive,
  onAnalyse,
  onCancel,
  notice,
  t,
}) => {
  const p = t.cockpit.pipeline;
  const detailId = useId();
  const focus = pipelineFocus(steps);
  const selected = steps.find((step) => step.id === selectedId) ?? null;

  return (
    <section aria-labelledby={`${detailId}-title`} className={`${CARD} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={`${detailId}-title`}
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {p.title}
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">
            {p.subtitle}
          </p>
        </div>
        {onCancel ? (
          <Button size="sm" onClick={onCancel}>
            {p.cancel}
          </Button>
        ) : onAnalyse ? (
          <Button size="sm" variant="primary" onClick={onAnalyse} data-tour="video-analyse-proof">
            {p.analyse}
          </Button>
        ) : null}
      </div>

      <p
        className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200"
        role="status"
        aria-live="polite"
        data-cockpit-focus
      >
        {notice ??
          (focus
            ? fill(focus.state === 'failed' ? p.blocked : p.focus, {
                stage: labelOf(focus, t),
                state: p.states[focus.state],
              })
            : p.settled)}
        {isLive ? (
          <span className="block text-xs font-normal text-blue-800 dark:text-blue-300">
            {p.live}
          </span>
        ) : null}
      </p>

      <ol className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-7 lg:gap-0" data-cockpit-pipeline>
        {steps.map((step, index) => {
          const tone = PIPELINE_TONES[step.state];
          const Icon = tone.icon;
          const previous = steps[index - 1];
          const linked = previous?.state === 'confirmed';
          const isSelected = step.id === selectedId;
          return (
            <li key={step.id} className="relative lg:px-1">
              {index > 0 ? (
                <>
                  <span
                    aria-hidden="true"
                    className={`hidden lg:block absolute top-6 right-1/2 w-full h-0.5 -z-0 ${
                      linked
                        ? 'bg-emerald-500 dark:bg-emerald-500'
                        : 'border-t-2 border-dashed border-slate-300 dark:border-slate-600'
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`lg:hidden absolute left-[1.45rem] -top-2 h-2 w-0.5 ${
                      linked ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                </>
              ) : null}
              <button
                type="button"
                aria-pressed={isSelected}
                aria-controls={isSelected ? detailId : undefined}
                data-state={step.state}
                data-step={step.id}
                onClick={() => onSelect(isSelected ? null : step.id)}
                className={`relative z-10 flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 lg:flex-col lg:items-center lg:gap-1.5 lg:border-transparent lg:px-1 lg:text-center ${
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 lg:border-blue-300 lg:dark:border-blue-700'
                    : 'border-slate-200 dark:border-slate-800 lg:border-transparent lg:dark:border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <span
                  className={`flex shrink-0 items-center justify-center rounded-full border-2 bg-white dark:bg-slate-900 ${
                    step.isFinal
                      ? 'w-12 h-12 ring-4 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
                      : 'w-10 h-10'
                  } ${tone.text} ${
                    step.isFinal
                      ? step.state === 'confirmed'
                        ? 'ring-emerald-200 dark:ring-emerald-900'
                        : 'ring-slate-200 dark:ring-slate-700'
                      : ''
                  } border-current`}
                >
                  <Icon
                    className={`${step.isFinal ? 'w-6 h-6' : 'w-5 h-5'} ${
                      step.state === 'running' ? 'motion-safe:animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {index + 1}
                  </span>
                  <span className="block text-sm font-medium leading-tight text-slate-900 dark:text-slate-100">
                    {labelOf(step, t)}
                  </span>
                  <span className={`block text-xs font-semibold ${tone.text}`}>
                    {p.states[step.state]}
                  </span>
                  {step.isFinal ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-900 dark:bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-white dark:text-slate-900">
                      <Flag className="w-3 h-3" aria-hidden="true" />
                      {p.final}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div
        id={detailId}
        className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 px-4 py-3"
        data-cockpit-stage-detail
      >
        {selected ? (
          <>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {labelOf(selected, t)} —{' '}
              <span className={PIPELINE_TONES[selected.state].text}>
                {p.states[selected.state]}
              </span>
            </h3>
            <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">
              {reasonOf(selected, t)}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {p.stateHelp[selected.state]}{' '}
              {selected.stage ? t.flow.stages.help[selected.stage.id] : p.dependenciesHelp}
            </p>
            {selected.stage?.constantName ? (
              <p className="mt-1 text-xs font-mono text-red-800 dark:text-red-300">
                {fill(p.constant, { name: selected.stage.constantName })}
              </p>
            ) : null}
            {selected.stage ? (
              <div className="mt-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  {p.messages}
                </h4>
                {selected.stage.messages.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{p.noMessages}</p>
                ) : (
                  <ul className="mt-1 space-y-1.5">
                    {selected.stage.messages.map((message, index) => (
                      <li
                        key={index}
                        className={`rounded-md border-l-4 bg-white dark:bg-slate-900 px-2.5 py-1.5 ${
                          message.severity === 'error'
                            ? 'border-l-red-600 dark:border-l-red-400'
                            : 'border-l-amber-500 dark:border-l-amber-400'
                        }`}
                      >
                        <pre className="whitespace-pre-wrap break-words font-mono text-xs text-slate-800 dark:text-slate-200">
                          {message.text}
                        </pre>
                        {message.position && onShowInCode ? (
                          <button
                            type="button"
                            onClick={() => onShowInCode(message.position!)}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                          >
                            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {p.showInCode}
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400">{p.choose}</p>
        )}
      </div>
    </section>
  );
};
