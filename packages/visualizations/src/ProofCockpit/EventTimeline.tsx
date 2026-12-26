import React, { useId } from 'react';
import type { CockpitDictionary } from '@lvl/i18n';
import { sessionGroups, type AnalysisEvent, type AnalysisEventKind } from '@lvl/proof-model';
import { CARD, fill } from './styles';

export interface EventTimelineProps {
  events: AnalysisEvent[];
  selectedId: string | null;
  onSelect: (event: AnalysisEvent) => void;
  locale: 'fr' | 'en';
  /** This run of the application; events of other runs are shown apart. */
  session?: string | null;
  /** Forgets the kept history of the declaration. */
  onClear?: () => void;
  t: { cockpit: CockpitDictionary };
}

const KIND_BG: Record<AnalysisEventKind, string> = {
  'sync-started': 'bg-slate-500',
  elaborating: 'bg-blue-600',
  'flow-received': 'bg-blue-600',
  'analysis-started': 'bg-blue-600',
  'analysis-finished': 'bg-slate-700 dark:bg-slate-300',
  'analysis-cancelled': 'bg-amber-600',
  'analysis-failed': 'bg-red-600',
  'error-reported': 'bg-red-600',
  'kernel-answered': 'bg-slate-900 dark:bg-slate-100',
  'text-changed': 'bg-slate-500',
};

const MAX_ROWS = 40;

/** The events of the analysis on a time axis, observed and reconstructed apart. */
export const EventTimeline: React.FC<EventTimelineProps> = ({
  events,
  selectedId,
  onSelect,
  locale,
  session = null,
  onClear,
  t,
}) => {
  const c = t.cockpit.timeline;
  const h = t.cockpit.history;
  const titleId = useId();
  const groups = sessionGroups(events, session);
  const currentEvents = groups.find((group) => group.current)?.events ?? [];
  const earlier = groups.filter((group) => !group.current);
  // The axis shows this session only: an earlier one is another text, another time.
  const axisEvents = currentEvents.length > 0 ? currentEvents : (earlier.at(-1)?.events ?? []);
  const dated = axisEvents.filter((event) => event.at !== null);
  const times = dated.map((event) => Date.parse(event.at!));
  const start = times.length > 0 ? Math.min(...times) : 0;
  const end = times.length > 0 ? Math.max(...times) : 0;
  const span = Math.max(end - start, 1);
  const clock = (at: string) =>
    new Date(at).toLocaleTimeString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  const elapsed = (at: string) => {
    const seconds = (Date.parse(at) - start) / 1000;
    return `+${seconds.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} s`;
  };
  const dateOf = (at: string | null) =>
    at
      ? new Date(at).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
        })
      : c.undated;
  const detailOf = (event: AnalysisEvent): { text: string; code: boolean } | null => {
    if (!event.detail) return null;
    const known = (h.details as Record<string, string>)[event.detail];
    return event.kind !== 'error-reported' && known
      ? { text: known, code: false }
      : { text: event.detail, code: true };
  };
  // An elapsed time is only meaningful against the start of its own session.
  const startOf = new Map(
    groups.map((group) => {
      const firstAt = group.events.find((event) => event.at !== null)?.at;
      return [group.session, firstAt ? Date.parse(firstAt) : 0] as const;
    }),
  );
  const elapsedIn = (event: AnalysisEvent, groupSession: string | null) => {
    const origin = startOf.get(groupSession) ?? start;
    const seconds = (Date.parse(event.at!) - origin) / 1000;
    return `+${seconds.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} s`;
  };
  let budget = MAX_ROWS;
  const shownGroups = [...groups]
    .reverse()
    .map((group) => {
      const rows = group.events.slice(-Math.max(budget, 0));
      budget -= rows.length;
      return { ...group, events: rows };
    })
    .filter((group) => group.events.length > 0)
    .reverse();

  return (
    <section aria-labelledby={titleId} className={`${CARD} p-4 sm:p-5`}>
      <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {c.title}
      </h2>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{c.subtitle}</p>
      {events.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-6 text-center text-sm text-slate-600 dark:text-slate-400">
          {c.empty}
        </p>
      ) : (
        <>
          {dated.length > 1 ? (
            <div className="mt-3 px-2" aria-hidden="true" data-cockpit-timeline-axis>
              <div className="relative h-6">
                <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-slate-300 dark:bg-slate-700" />
                {dated.map((event) => {
                  const left = `${((Date.parse(event.at!) - start) / span) * 100}%`;
                  const isSelected = event.id === selectedId;
                  return event.origin === 'observed' ? (
                    <span
                      key={event.id}
                      className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white dark:border-slate-900 ${
                        KIND_BG[event.kind]
                      } ${isSelected ? 'w-4 h-4 ring-2 ring-blue-500' : 'w-3 h-3'}`}
                      style={{ left }}
                    />
                  ) : (
                    <span
                      key={event.id}
                      className={`absolute top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-dashed bg-white dark:bg-slate-900 ${
                        isSelected
                          ? 'border-blue-600 dark:border-blue-400'
                          : 'border-slate-700 dark:border-slate-300'
                      }`}
                      style={{ left }}
                    />
                  );
                })}
              </div>
              <div className="flex justify-between text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                <span>{clock(dated[0]!.at!)}</span>
                <span>{elapsed(dated[dated.length - 1]!.at!)}</span>
              </div>
            </div>
          ) : null}
          <ul
            className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-600 dark:text-slate-400"
            aria-hidden="true"
          >
            <li className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> {c.observed}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rotate-45 border-2 border-dashed border-slate-600 dark:border-slate-300" />{' '}
              {c.reconstructed}
            </li>
          </ul>
          <div className="mt-3 max-h-96 overflow-y-auto pr-1" data-cockpit-timeline>
            {shownGroups.map((group) => (
              <div
                key={group.session ?? 'current'}
                data-session={group.current ? 'current' : 'earlier'}
              >
                {groups.length > 1 ? (
                  <h3
                    className={`sticky top-0 z-10 bg-white dark:bg-slate-900 px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide ${
                      group.current
                        ? 'text-slate-700 dark:text-slate-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {group.current
                      ? h.thisSession
                      : fill(h.earlierSession, { date: dateOf(group.events[0]?.at ?? null) })}
                  </h3>
                ) : null}
                <ol className={`space-y-1 ${group.current ? '' : 'opacity-75'}`}>
                  {group.events.map((event) => {
                    const isSelected = event.id === selectedId;
                    const leads = event.nodeId !== null || event.stageId !== null;
                    const body = (
                      <>
                        <span
                          className={`mt-1 w-2.5 h-2.5 shrink-0 ${
                            event.origin === 'observed'
                              ? `rounded-full ${KIND_BG[event.kind]}`
                              : 'rotate-45 border-2 border-dashed border-slate-600 dark:border-slate-300'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {c.kinds[event.kind]}
                            </span>
                            <span className="text-[11px] text-slate-600 dark:text-slate-400">
                              {event.origin === 'observed' ? c.observed : c.reconstructed}
                              {event.documentVersion !== null
                                ? ` · ${fill(c.version, { version: event.documentVersion })}`
                                : ''}
                            </span>
                          </span>
                          {detailOf(event) ? (
                            <span
                              className={`block truncate text-xs text-slate-700 dark:text-slate-300 ${detailOf(event)!.code ? 'font-mono' : ''}`}
                              title={event.detail ?? undefined}
                            >
                              {detailOf(event)!.text}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-right text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                          {event.at ? (
                            <>
                              <span className="block">{clock(event.at)}</span>
                              <span className="block">
                                {group.current
                                  ? elapsed(event.at)
                                  : elapsedIn(event, group.session)}
                              </span>
                            </>
                          ) : (
                            c.undated
                          )}
                        </span>
                      </>
                    );
                    return (
                      <li key={event.id} data-event={event.kind} data-origin={event.origin}>
                        {leads ? (
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            title={c.show}
                            onClick={() => onSelect(event)}
                            className={`flex w-full items-start gap-2.5 rounded-md px-2 py-1.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-950/50'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            {body}
                          </button>
                        ) : (
                          <div className="flex items-start gap-2.5 px-2 py-1.5">{body}</div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
          {earlier.length > 0 || onClear ? (
            <div className="mt-3 flex flex-wrap items-start justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-2">
              <p className="max-w-2xl text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                {h.kept}
              </p>
              {onClear ? (
                <button
                  type="button"
                  onClick={onClear}
                  className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  {h.clear}
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
};
