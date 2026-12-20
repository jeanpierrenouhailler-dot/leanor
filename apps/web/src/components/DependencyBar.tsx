import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, LoaderCircle, Waypoints, XCircle } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import { SORRY_AXIOM, type ValidationFlow } from '@lvl/proof-model';
import { Button } from '@lvl/ui';
import type { DependencyPhase } from '../useFlowDependencies';

const LONG_RUN_MS = 10_000;

export interface DependencyBarProps {
  flow: ValidationFlow;
  phase: DependencyPhase;
  errorCode: string | null;
  onAnalyse: () => void;
  onCancel: () => void;
  t: FlowDictionary;
}

/** Starts the dependency analysis and sums up its result. */
export const DependencyBar: React.FC<DependencyBarProps> = ({
  flow,
  phase,
  errorCode,
  onAnalyse,
  onCancel,
  t,
}) => {
  const d = t.dependencies;
  const [isLong, setIsLong] = useState(false);
  useEffect(() => {
    setIsLong(false);
    if (phase !== 'running') {
      return;
    }
    const timer = setTimeout(() => setIsLong(true), LONG_RUN_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  const verdict = flow.nodes.find((node) => node.kind === 'validation');
  const added = (verdict?.axioms ?? []).filter((axiom) => !axiom.standard);
  const hasSorry = added.some((axiom) => axiom.name === SORRY_AXIOM);
  const others = added.filter((axiom) => axiom.name !== SORRY_AXIOM);
  const kernel = flow.stages.find((stage) => stage.id === 'kernel');
  const refused = kernel?.outcome === 'failed' ? kernel.constantName : null;

  return (
    <section
      aria-label={d.title}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5"
    >
      <div className="min-w-0 flex-1 basis-72 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{d.title}</h2>
        <div role="status" aria-live="polite">
          {phase === 'running' ? (
            <p>
              {d.running} {isLong ? d.runningLong : ''}
            </p>
          ) : phase === 'done' && !flow.dependencies ? (
            <p>{d.noConstant}</p>
          ) : phase === 'done' && flow.dependencies ? (
            <>
              <p>{d.done.replace('{count}', String(flow.dependencies.total))}</p>
              {refused ? (
                <p className="flex items-start gap-1.5 font-medium text-red-700 dark:text-red-300">
                  <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">
                    {d.refused.replace('{name}', refused)}
                  </span>
                </p>
              ) : null}
              {added.length === 0 ? (
                refused ? null : (
                  <p className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {d.clean}
                  </p>
                )
              ) : (
                <p className="flex items-start gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">
                    {hasSorry ? d.sorry : ''}{' '}
                    {others.length > 0
                      ? d.axioms.replace('{names}', others.map((axiom) => axiom.name).join(', '))
                      : ''}
                  </span>
                </p>
              )}
            </>
          ) : phase === 'error' ? (
            <p className="text-red-800 dark:text-red-300">
              {d.failed}{' '}
              {errorCode && errorCode in d.errors
                ? d.errors[errorCode as keyof typeof d.errors]
                : ''}
            </p>
          ) : (
            <p>{phase === 'unavailable' ? d.waiting : d.intro}</p>
          )}
        </div>
      </div>
      {phase === 'running' ? (
        <Button size="sm" onClick={onCancel}>
          <LoaderCircle
            className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          {d.cancel}
        </Button>
      ) : phase === 'done' ? null : (
        <Button size="sm" disabled={phase === 'unavailable'} onClick={onAnalyse}>
          <Waypoints className="w-3.5 h-3.5" aria-hidden="true" />
          {d.analyse}
        </Button>
      )}
    </section>
  );
};
