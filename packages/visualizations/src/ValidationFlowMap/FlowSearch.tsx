import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ListFilter, Search, X } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import type { FlowNode } from '@lvl/proof-model';
import type { DisclosureLevel } from '../ProofStateView';
import { fill } from './presentation';
import { familyOf, hasFilters, NO_FILTERS, type FlowFilters } from './search';

export interface FlowSearchProps {
  nodes: readonly FlowNode[];
  filters: FlowFilters;
  onChange: (filters: FlowFilters) => void;
  matchCount: number;
  /** Position of the selected element among the results, or -1. */
  current: number;
  onGoTo: (direction: 1 | -1) => void;
  inputRef: React.Ref<HTMLInputElement>;
  level: DisclosureLevel;
  t: FlowDictionary;
}

type FilterKey = 'families' | 'statuses' | 'provenances';

const iconButton =
  'inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600';

/** Search and filters. They dim the other elements: the map itself never changes. */
export const FlowSearch: React.FC<FlowSearchProps> = ({
  nodes,
  filters,
  onChange,
  matchCount,
  current,
  onGoTo,
  inputRef,
  level,
  t,
}) => {
  const s = t.search;
  const [isOpen, setIsOpen] = useState(false);
  const active = hasFilters(filters);
  const count = filters.families.size + filters.statuses.size + filters.provenances.size;

  const group = <T extends string>(
    key: FilterKey,
    title: string,
    present: T[],
    labels: Record<T, string>,
  ) => {
    const selected = filters[key] as ReadonlySet<string>;
    // A value that left the map stays listed while it filters.
    const values = (Object.keys(labels) as T[]).filter(
      (value) => present.includes(value) || selected.has(value),
    );
    if (selected.size === 0 && values.length < 2) {
      return null;
    }
    return (
      <div role="group" aria-label={title} className="flex flex-wrap items-center gap-1.5">
        <span className="w-24 text-xs font-medium text-slate-700 dark:text-slate-300">{title}</span>
        {values.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={selected.has(value)}
            onClick={() => {
              const next = new Set(selected);
              if (!next.delete(value)) {
                next.add(value);
              }
              onChange({ ...filters, [key]: next });
            }}
            className={`min-h-7 rounded-full border px-2.5 text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
              selected.has(value)
                ? 'border-blue-600 dark:border-blue-400 bg-blue-100 dark:bg-blue-950 font-semibold text-blue-900 dark:text-blue-100'
                : 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {labels[value]}
          </button>
        ))}
      </div>
    );
  };

  return (
    <div role="search" aria-label={s.label} className="contents">
      <div className="ml-auto flex flex-wrap items-center gap-1 py-0.5">
        <label className="relative">
          <span className="sr-only">{s.label}</span>
          <Search
            className="absolute left-2 top-2 w-4 h-4 text-slate-500 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={filters.query}
            placeholder={s.placeholder}
            onChange={(event) => onChange({ ...filters, query: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                onGoTo(event.shiftKey ? -1 : 1);
              } else if (event.key === 'Escape' && filters.query) {
                event.preventDefault();
                onChange({ ...filters, query: '' });
              }
            }}
            className="w-44 h-8 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-2 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"
          />
        </label>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className={`${iconButton} w-auto gap-1.5 px-2 text-xs font-medium`}
        >
          <ListFilter className="w-4 h-4" aria-hidden="true" />
          {count > 0 ? fill(s.filtersActive, { count }) : s.filters}
        </button>
        <span
          role="status"
          className="text-xs tabular-nums text-slate-700 dark:text-slate-300 empty:hidden"
        >
          {!active
            ? ''
            : matchCount === 0
              ? s.none
              : current >= 0
                ? fill(s.position, { index: current + 1, count: matchCount })
                : fill(s.count, { count: matchCount })}
        </span>
        {active ? (
          <>
            <button
              type="button"
              aria-label={s.previous}
              title={s.previous}
              disabled={matchCount === 0}
              onClick={() => onGoTo(-1)}
              className={iconButton}
            >
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={s.next}
              title={s.next}
              disabled={matchCount === 0}
              onClick={() => onGoTo(1)}
              className={iconButton}
            >
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={s.clear}
              title={s.clear}
              onClick={() => onChange(NO_FILTERS)}
              className={iconButton}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>
      {isOpen ? (
        <div className="basis-full space-y-1.5 border-t border-slate-200 dark:border-slate-800 px-1 py-2">
          <p className="text-xs text-slate-600 dark:text-slate-400">{s.hint}</p>
          {group('families', s.family, nodes.map(familyOf), s.families)}
          {group(
            'statuses',
            t.legend.statuses,
            nodes.map((node) => node.status),
            t.statuses,
          )}
          {level !== 'discovery' || filters.provenances.size > 0
            ? group(
                'provenances',
                t.legend.provenance,
                nodes.map((node) => node.provenance.category),
                t.provenance,
              )
            : null}
        </div>
      ) : null}
    </div>
  );
};
