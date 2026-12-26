import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { CockpitDictionary } from '@lvl/i18n';
import type { GraphTarget, Indicator, IndicatorId, IndicatorScope } from '@lvl/proof-model';
import { Button } from '@lvl/ui';
import { CARD, STATUS_TONES, fill } from './styles';

export interface SummaryAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface SummaryPanelProps {
  indicators: Indicator[];
  /** What each scope is about: the project name, the file, the declaration. */
  subjects: Record<IndicatorScope, string | null>;
  /** Asks for the map a scope needs, when it was not loaded. */
  actions: Partial<Record<IndicatorScope, SummaryAction>>;
  onOpen: (target: GraphTarget) => void;
  /** Shows an element of the declaration's map (its dependencies). */
  onShowNode?: (nodeId: string) => void;
  t: { cockpit: CockpitDictionary };
}

const SCOPES: readonly IndicatorScope[] = ['project', 'file', 'declaration'];
const ACCENT: Partial<Record<IndicatorId, string>> = {
  validated: 'text-emerald-800 dark:text-emerald-300',
  failed: 'text-red-800 dark:text-red-300',
  reservations: 'text-amber-900 dark:text-amber-300',
  'sorry-or-axioms': 'text-amber-900 dark:text-amber-300',
  unconfirmed: 'text-slate-700 dark:text-slate-300',
};
const MAX_ITEMS = 12;

/** The figures of the project, the file and the declaration, each on its own scope. */
export const SummaryPanel: React.FC<SummaryPanelProps> = ({
  indicators,
  subjects,
  actions,
  onOpen,
  onShowNode,
  t,
}) => {
  const c = t.cockpit;
  const titleId = useId();
  const [open, setOpen] = useState<IndicatorId | null>(null);
  const opened = indicators.find((indicator) => indicator.id === open) ?? null;

  return (
    <section aria-labelledby={titleId} className={`${CARD} p-4 sm:p-5`}>
      <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {c.summary.title}
      </h2>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {c.summary.subtitle}
      </p>
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_2fr_1fr]">
        {SCOPES.map((scope) => {
          const own = indicators.filter((indicator) => indicator.scope === scope);
          const action = actions[scope];
          return (
            <div key={scope} className="min-w-0" data-scope={scope}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  {c.scopes[scope]}
                </h3>
                {subjects[scope] ? (
                  <span
                    className="truncate font-mono text-xs text-slate-700 dark:text-slate-300"
                    title={subjects[scope]!}
                  >
                    {subjects[scope]}
                  </span>
                ) : null}
              </div>
              <ul
                className={`mt-1.5 grid gap-2 ${scope === 'file' ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-1'}`}
              >
                {own.map((indicator) => {
                  const isOpen = indicator.id === open;
                  const canOpen = indicator.value !== null && indicator.items.length > 0;
                  const known = indicator.value !== null;
                  return (
                    <li key={indicator.id}>
                      <button
                        type="button"
                        disabled={!canOpen}
                        aria-expanded={canOpen ? isOpen : undefined}
                        title={`${c.indicatorHelp[indicator.id]} ${c.stateHelp[indicator.state]}`}
                        data-indicator={indicator.id}
                        data-state={indicator.state}
                        onClick={() => setOpen(isOpen ? null : indicator.id)}
                        className={`h-full w-full rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          isOpen
                            ? 'border-blue-400 dark:border-blue-600 bg-blue-50 dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-800'
                        } ${canOpen ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60' : 'cursor-default'}`}
                      >
                        <span className="block text-xs text-slate-600 dark:text-slate-400">
                          {c.indicators[indicator.id]}
                        </span>
                        <span className="flex items-baseline gap-1.5">
                          <span
                            className={`text-2xl font-bold tabular-nums ${
                              known
                                ? (ACCENT[indicator.id] ?? 'text-slate-900 dark:text-slate-100')
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {known ? indicator.value : '—'}
                          </span>
                          {known && indicator.total !== null ? (
                            <span className="text-xs text-slate-600 dark:text-slate-400">
                              {fill(c.outOf, { total: indicator.total })}
                            </span>
                          ) : null}
                          {canOpen ? (
                            <ChevronDown
                              className={`ml-auto w-4 h-4 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                              aria-hidden="true"
                            />
                          ) : null}
                        </span>
                        {indicator.state !== 'available' ? (
                          <span
                            className={`block text-[11px] font-medium ${
                              indicator.state === 'stale'
                                ? 'text-amber-900 dark:text-amber-300'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {c.states[indicator.state]}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {action &&
              own.some(
                (indicator) => indicator.state === 'not-analysed' || indicator.state === 'stale',
              ) ? (
                <Button
                  size="sm"
                  className="mt-2"
                  onClick={action.onClick}
                  disabled={action.disabled}
                >
                  {action.label}
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>

      {opened ? (
        <div
          className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 px-4 py-3"
          data-cockpit-indicator-items={opened.id}
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {c.indicators[opened.id]} · {c.scopes[opened.scope]}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">{c.indicatorHelp[opened.id]}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {opened.items.slice(0, MAX_ITEMS).map((item) => {
              const Icon = item.status ? STATUS_TONES[item.status].icon : null;
              const leads = item.target !== null || (opened.scope === 'declaration' && onShowNode);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={!leads}
                    onClick={() => (item.target ? onOpen(item.target) : onShowNode?.(item.id))}
                    className={`inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-xs text-slate-800 dark:text-slate-200 focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      leads ? 'cursor-pointer hover:border-blue-400' : 'cursor-default'
                    }`}
                  >
                    {Icon && item.status ? (
                      <Icon
                        className={`w-3.5 h-3.5 ${STATUS_TONES[item.status].text}`}
                        aria-hidden="true"
                      />
                    ) : null}
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
          {opened.items.length > MAX_ITEMS ? (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {fill(c.summary.more, { count: opened.items.length - MAX_ITEMS })}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};
