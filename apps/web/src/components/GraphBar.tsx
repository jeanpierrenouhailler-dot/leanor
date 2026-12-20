import React from 'react';
import { AlertTriangle, LoaderCircle, Waypoints } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import type { ProjectGraph } from '@lvl/proof-model';
import { Button } from '@lvl/ui';
import type { GraphPhase } from '../useProjectGraph';

export interface GraphBarProps {
  scope: ProjectGraph['scope'];
  graph: ProjectGraph | null;
  phase: GraphPhase;
  errorCode: string | null;
  onLoad: () => void;
  onCancel: () => void;
  t: FlowDictionary;
}

/** Starts the analysis behind a project or file map and sums up its result. */
export const GraphBar: React.FC<GraphBarProps> = ({
  scope,
  graph,
  phase,
  errorCode,
  onLoad,
  onCancel,
  t,
}) => {
  const text = scope === 'project' ? t.projectMap : t.fileMap;
  const { errors, waiting } = t.dependencies;
  const count = (graph?.nodes ?? []).filter((node) =>
    scope === 'project' ? node.kind === 'file' : node.kind !== 'file',
  ).length;
  const isMissingModule =
    scope === 'project' && graph?.nodes.some((node) => node.statusReason === 'module-not-found');

  return (
    <section
      aria-label={text.title}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5"
    >
      <div className="min-w-0 flex-1 basis-72 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{text.title}</h2>
        <div role="status" aria-live="polite">
          {phase === 'running' ? (
            <p>{text.running}</p>
          ) : phase === 'error' ? (
            <p className="text-red-800 dark:text-red-300">
              {text.failed}{' '}
              {errorCode && errorCode in errors ? errors[errorCode as keyof typeof errors] : ''}
            </p>
          ) : phase === 'done' ? (
            <>
              <p>{text.done.replace('{count}', String(count))}</p>
              {isMissingModule ? (
                <p className="flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {t.projectMap.missing}
                </p>
              ) : null}
            </>
          ) : phase === 'unavailable' ? (
            <p>{waiting}</p>
          ) : (
            <p>{scope === 'file' && graph ? t.fileMap.outdated : text.intro}</p>
          )}
        </div>
      </div>
      {phase === 'running' ? (
        <Button size="sm" onClick={onCancel}>
          <LoaderCircle
            className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          {text.cancel}
        </Button>
      ) : phase === 'done' && scope === 'file' ? null : (
        <Button size="sm" disabled={phase === 'unavailable'} onClick={onLoad}>
          <Waypoints className="w-3.5 h-3.5" aria-hidden="true" />
          {graph ? text.reload : text.load}
        </Button>
      )}
    </section>
  );
};
