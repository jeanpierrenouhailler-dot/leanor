import React, { useId, useMemo, useState } from 'react';
import { GitCompare } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import {
  compareFlows,
  type FlowChanges,
  type FlowStatus,
  type ValidationFlow,
} from '@lvl/proof-model';
import { fill, FlowStatusBadge, OUTCOME_STYLES } from './presentation';

export interface VersionComparisonProps {
  /** Earlier versions, most recent first. */
  versions: ValidationFlow[];
  /** The displayed version. Null while it is not confirmed by Lean. */
  current: ValidationFlow | null;
  /** Shows an element of the displayed version on the map. */
  onSelectNode: (id: string) => void;
  /** False when the versions will not outlive the page. */
  isKept: boolean;
  /** Forgets the versions of this element, or of all of them. */
  onForget: (all: boolean) => void;
  t: FlowDictionary;
}

const CODE_STYLES = {
  same: 'text-slate-700 dark:text-slate-300',
  added: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200',
  removed: 'bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 line-through',
};

/** Differences between two versions of a declaration, each judged by Lean on its own. */
export const VersionComparison: React.FC<VersionComparisonProps> = ({
  versions,
  current,
  onSelectNode,
  isKept,
  onForget,
  t,
}) => {
  const c = t.compare;
  const [isOpen, setIsOpen] = useState(false);
  const [chosen, setChosen] = useState(0);
  const panelId = useId();
  const before = versions[Math.min(chosen, versions.length - 1)];
  const comparison = useMemo(
    () => (isOpen && before && current ? compareFlows(before, current) : null),
    [before, current, isOpen],
  );
  if (versions.length === 0) {
    return null;
  }

  const time = (flow: ValidationFlow) => {
    const date = new Date(flow.capturedAt);
    return date.toDateString() === new Date().toDateString()
      ? date.toLocaleTimeString()
      : date.toLocaleString();
  };
  const statusWord = (status: FlowStatus | null) => (status ? t.statuses[status] : '—');
  const list = (title: string, changes: FlowChanges | null) => (
    <div>
      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      {changes === null ? (
        <p>{c.notAnalysed}</p>
      ) : changes.changes.length === 0 ? (
        <p>{fill(c.noChange, { count: changes.unchanged })}</p>
      ) : (
        <>
          <ul className="space-y-0.5">
            {changes.changes.map((change, index) => {
              const text = (
                <>
                  <span className="font-medium">{c.kinds[change.kind]}</span>{' '}
                  <span className="font-mono break-words">{change.label}</span>
                  {change.kind === 'status' ? (
                    <span>
                      {' '}
                      ({statusWord(change.before)} → {statusWord(change.after)})
                    </span>
                  ) : null}
                </>
              );
              return (
                <li key={index}>
                  {change.nodeId ? (
                    <button
                      type="button"
                      onClick={() => onSelectNode(change.nodeId!)}
                      className="text-left underline decoration-dotted underline-offset-2 cursor-pointer hover:text-blue-700 dark:hover:text-blue-300 focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      {text}
                    </button>
                  ) : (
                    text
                  )}
                </li>
              );
            })}
          </ul>
          {changes.unchanged > 0 ? (
            <p className="text-slate-600 dark:text-slate-400">
              {fill(c.unchanged, { count: changes.unchanged })}
            </p>
          ) : null}
        </>
      )}
    </div>
  );

  return (
    <section
      aria-label={c.title}
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold text-slate-900 dark:text-slate-100 cursor-pointer rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <GitCompare className="w-4 h-4" aria-hidden="true" />
        {c.title}
        <span className="font-normal text-xs text-slate-600 dark:text-slate-400">
          {fill(c.available, { count: versions.length })}
        </span>
      </button>
      {isOpen ? (
        <div
          id={panelId}
          className="space-y-3 border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
        >
          <p>{c.intro}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{isKept ? c.kept : c.notKept}</span>
            {[false, true].map((all) => (
              <button
                key={String(all)}
                type="button"
                onClick={() => onForget(all)}
                className="underline underline-offset-2 cursor-pointer hover:text-red-700 dark:hover:text-red-300 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {all ? c.forgetAll : c.forget}
              </button>
            ))}
          </div>
          <label className="block font-medium">
            {c.choose}
            <select
              value={chosen}
              onChange={(event) => setChosen(Number(event.target.value))}
              className="mt-1 block w-full max-w-md h-9 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              {versions.map((version, index) => {
                const root = version.nodes.find((node) => node.id === version.rootNodeId);
                return (
                  <option key={index} value={index}>
                    {fill(c.option, {
                      time: time(version),
                      status: root ? t.statuses[root.status] : '',
                    })}
                  </option>
                );
              })}
            </select>
          </label>
          {!current || !comparison ? (
            <p role="status">{c.waiting}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium">{c.verdict}</span>
                <FlowStatusBadge status={comparison.status.before} t={t} />
                <span aria-hidden="true">→</span>
                <FlowStatusBadge status={comparison.status.after} t={t} />
              </div>
              {comparison.statementChanged === null ? null : (
                <p>{comparison.statementChanged ? c.statementChanged : c.statementSame}</p>
              )}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {c.code}
                </h3>
                <pre className="mt-1 max-h-64 overflow-auto rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 font-mono text-xs">
                  {comparison.code.map((line, index) => (
                    <span key={index} className={`block ${CODE_STYLES[line.kind]}`}>
                      <span className="select-none" aria-label={c.lines[line.kind]}>
                        {line.kind === 'added' ? '+ ' : line.kind === 'removed' ? '− ' : '  '}
                      </span>
                      {line.text || ' '}
                    </span>
                  ))}
                </pre>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {t.stages.title}
                </h3>
                {comparison.stages.length === 0 ? (
                  <p>{c.stagesSame}</p>
                ) : (
                  <ul className="space-y-0.5">
                    {comparison.stages.map((stage) => (
                      <li key={stage.id}>
                        {t.stages.labels[stage.id]} ·{' '}
                        <span className={OUTCOME_STYLES[stage.before].text}>
                          {t.stages.outcomes[stage.before]}
                        </span>{' '}
                        →{' '}
                        <span className={`font-medium ${OUTCOME_STYLES[stage.after].text}`}>
                          {t.stages.outcomes[stage.after]}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {list(c.steps, comparison.steps)}
              {list(c.goals, comparison.goals)}
              {list(c.dependencies, comparison.dependencies)}
              {list(c.axioms, comparison.axioms)}
              <p className="text-slate-600 dark:text-slate-400">{c.provenance}</p>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
};
