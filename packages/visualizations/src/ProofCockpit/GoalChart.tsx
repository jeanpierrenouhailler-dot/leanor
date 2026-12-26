import React, { useId } from 'react';
import { GitFork, Map as MapIcon, Wrench } from 'lucide-react';
import { pluralForm, type CockpitDictionary, type FlowDictionary } from '@lvl/i18n';
import type { DocumentRange, FlowGoalLifecycle, GoalEvolution } from '@lvl/proof-model';
import { CARD, STATUS_TONES, fill } from './styles';

/** A counted text with its number in bold; an unknown number is shown as "—". */
const Counted: React.FC<{ template: string; count: number | null }> = ({ template, count }) => {
  const [before, after = ''] = pluralForm(template, count ?? 2).split('{count}');
  return (
    <>
      {before}
      <strong className="text-base tabular-nums">{count ?? '—'}</strong>
      {after}
    </>
  );
};

export interface GoalChartProps {
  evolution: GoalEvolution;
  selectedStepId: string | null;
  onSelectStep: (stepId: string | null) => void;
  onShowNode?: (nodeId: string) => void;
  onOpenWorkbench?: (range: DocumentRange) => void;
  t: { cockpit: CockpitDictionary; flow: FlowDictionary };
}

const LIFECYCLE_ORDER: readonly FlowGoalLifecycle[] = [
  'closed',
  'transformed',
  'open',
  'admitted',
  'abandoned',
  'unobserved',
];
const LIFECYCLE_FILL: Record<FlowGoalLifecycle, string> = {
  closed: 'bg-indigo-600 dark:bg-indigo-400',
  transformed: 'bg-sky-600 dark:bg-sky-400',
  open: 'bg-white dark:bg-slate-900 ring-1 ring-inset ring-slate-500',
  admitted: 'bg-amber-500 dark:bg-amber-400',
  abandoned: 'bg-red-600 dark:bg-red-400',
  unobserved: 'bg-slate-400 dark:bg-slate-500',
};

/** Narrowest column; fewer tactics get wider ones, up to the width of the card. */
const MIN_COLUMN = 44;
const MAX_COLUMN = 110;
const FIT = 640;
const MIN_SCALE = 0.75;
const LEFT = 36;
const TOP = 16;
const PLOT = 150;
const BOTTOM = 34;

/** Goals before and after each tactic, as Lean reported them, in the order of the text. */
export const GoalChart: React.FC<GoalChartProps> = ({
  evolution,
  selectedStepId,
  onSelectStep,
  onShowNode,
  onOpenWorkbench,
  t,
}) => {
  const g = t.cockpit.goals;
  const titleId = useId();
  const { points } = evolution;
  const peak = Math.max(1, evolution.peak ?? 1);
  const fits = LEFT + points.length * MIN_COLUMN + 12 <= FIT;
  const col = fits
    ? Math.min(MAX_COLUMN, (FIT - LEFT - 12) / Math.max(points.length, 1))
    : MIN_COLUMN;
  const bar = Math.min(col * 0.3, 22);
  const width = fits ? FIT : LEFT + points.length * col + 12;
  const height = TOP + PLOT + BOTTOM;
  const y = (value: number) => TOP + PLOT - (value / peak) * PLOT;
  const ticks = Array.from(new Set([0, Math.ceil(peak / 2), peak])).sort((a, b) => a - b);
  const selected = points.find((point) => point.stepId === selectedStepId) ?? null;
  const branchings = new Set(evolution.branchings);
  const goalsTotal = evolution.initial.length + evolution.created.length;

  const afterLine = points
    .map((point, index) =>
      point.after === null
        ? null
        : `${LEFT + index * col + col / 2 + 2 + bar / 2},${y(point.after)}`,
    )
    .filter((value): value is string => value !== null)
    .join(' ');

  return (
    <section aria-labelledby={titleId} className={`${CARD} p-4 sm:p-5`}>
      <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {g.title}
      </h2>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{g.subtitle}</p>

      {evolution.gap ? (
        <p
          className="mt-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-6 text-center text-sm text-slate-600 dark:text-slate-400"
          data-cockpit-goals-gap={evolution.gap}
        >
          {g.gaps[evolution.gap]}
        </p>
      ) : (
        <>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
            <li>
              <Counted template={g.initial} count={evolution.initial.length} />
            </li>
            <li>
              <Counted template={g.created} count={evolution.created.length} />
            </li>
            <li>
              <Counted template={g.peak} count={evolution.peak} />
            </li>
            <li className="inline-flex items-center gap-1">
              <GitFork className="w-3.5 h-3.5" aria-hidden="true" />
              <Counted template={g.branchings} count={evolution.branchings.length} />
            </li>
          </ul>

          <div className="mt-2 overflow-x-auto" data-cockpit-goal-chart>
            <svg
              role="group"
              aria-label={g.chart}
              viewBox={`0 0 ${width} ${height}`}
              width={fits ? undefined : width}
              height={height}
              className={fits ? 'w-full h-auto max-h-72' : 'max-w-none'}
              // Never shrunk below three quarters of its size, so that its labels stay
              // readable on a phone: the frame scrolls instead.
              style={fits ? { minWidth: Math.round(width * MIN_SCALE) } : undefined}
            >
              {ticks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={LEFT - 4}
                    x2={width}
                    y1={y(tick)}
                    y2={y(tick)}
                    className="stroke-slate-200 dark:stroke-slate-800"
                  />
                  <text
                    x={LEFT - 8}
                    y={y(tick) + 4}
                    textAnchor="end"
                    className="fill-slate-600 dark:fill-slate-400 text-[11px] tabular-nums"
                  >
                    {tick}
                  </text>
                </g>
              ))}
              {points.map((point, index) => {
                const x = LEFT + index * col;
                const isSelected = point.stepId === selectedStepId;
                // Blue, not green: a tactic without error is not a verified proof.
                const barFill =
                  point.status === 'error'
                    ? 'fill-red-600 dark:fill-red-400'
                    : point.status === 'warning'
                      ? 'fill-amber-600 dark:fill-amber-400'
                      : 'fill-blue-600 dark:fill-blue-400';
                const label = fill(g.point, {
                  tactic: point.label,
                  line: point.line === null ? '?' : point.line + 1,
                  before: point.before ?? g.unobserved,
                  after: point.after ?? g.unobserved,
                });
                const select = () => onSelectStep(isSelected ? null : point.stepId);
                return (
                  <g
                    key={point.stepId}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${label}${branchings.has(point.stepId) ? ` — ${g.branching}` : ''}`}
                    data-step-id={point.stepId}
                    onClick={select}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        select();
                      }
                    }}
                    className="cursor-pointer outline-none group"
                  >
                    <rect
                      x={x + 1}
                      y={TOP - 8}
                      width={col - 2}
                      height={PLOT + 8}
                      rx={4}
                      className={
                        isSelected
                          ? 'fill-blue-100 dark:fill-blue-950'
                          : 'fill-transparent group-hover:fill-slate-100 dark:group-hover:fill-slate-800 group-focus-visible:fill-blue-50 dark:group-focus-visible:fill-blue-950'
                      }
                    />
                    {point.before === null ? (
                      <text
                        x={x + col / 2 - 2 - bar / 2}
                        y={TOP + PLOT - 4}
                        textAnchor="middle"
                        className="fill-slate-500 dark:fill-slate-400 text-[11px]"
                      >
                        ?
                      </text>
                    ) : (
                      <rect
                        x={x + col / 2 - 2 - bar}
                        y={y(point.before)}
                        width={bar}
                        height={TOP + PLOT - y(point.before)}
                        className="fill-slate-300 dark:fill-slate-600"
                      />
                    )}
                    {point.after === null ? (
                      <text
                        x={x + col / 2 + 2 + bar / 2}
                        y={TOP + PLOT - 4}
                        textAnchor="middle"
                        className="fill-slate-500 dark:fill-slate-400 text-[11px]"
                      >
                        ?
                      </text>
                    ) : (
                      <rect
                        x={x + col / 2 + 2}
                        y={y(point.after)}
                        width={bar}
                        height={Math.max(TOP + PLOT - y(point.after), 1.5)}
                        className={barFill}
                      />
                    )}
                    {branchings.has(point.stepId) ? (
                      <path
                        d={`M ${x + col / 2 - 5} ${TOP - 2} l 5 -6 l 5 6`}
                        className="fill-none stroke-blue-700 dark:stroke-blue-300"
                        strokeWidth={2}
                      />
                    ) : null}
                    <text
                      x={x + col / 2}
                      y={TOP + PLOT + 14}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-300 text-[11px] font-mono"
                    >
                      {point.keyword.length > 6 ? `${point.keyword.slice(0, 5)}…` : point.keyword}
                    </text>
                    <text
                      x={x + col / 2}
                      y={TOP + PLOT + 27}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px] tabular-nums"
                    >
                      {point.line === null ? '' : point.line + 1}
                    </text>
                    {isSelected ? (
                      <rect
                        x={x + 1}
                        y={TOP - 8}
                        width={col - 2}
                        height={PLOT + 8}
                        rx={4}
                        className="fill-none stroke-blue-600 dark:stroke-blue-400"
                        strokeWidth={1.5}
                      />
                    ) : null}
                  </g>
                );
              })}
              {afterLine ? (
                <polyline
                  points={afterLine}
                  aria-hidden="true"
                  className="fill-none stroke-slate-700 dark:stroke-slate-300 pointer-events-none"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                />
              ) : null}
            </svg>
          </div>
          <ul
            className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400"
            aria-hidden="true"
          >
            <li className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-slate-300 dark:bg-slate-600" /> {g.before}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-blue-600 dark:bg-blue-400" /> {g.after}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <GitFork className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" /> {g.branching}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="w-5 border-t-2 border-dashed border-slate-700 dark:border-slate-300" />{' '}
              {g.trend}
            </li>
            <li>? = {g.unobserved}</li>
          </ul>
          <p className="mt-1 text-xs italic text-slate-600 dark:text-slate-400">{g.noHistory}</p>

          <table className="sr-only">
            <caption>{g.tableCaption}</caption>
            <thead>
              <tr>
                <th scope="col">{t.flow.kinds.step}</th>
                <th scope="col">{g.before}</th>
                <th scope="col">{g.after}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.stepId}>
                  <th scope="row">{point.label}</th>
                  <td>{point.before ?? g.unobserved}</td>
                  <td>{point.after ?? g.unobserved}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {selected ? (
            <div
              className="mt-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 px-4 py-3"
              data-cockpit-goal-detail
            >
              <p className="font-mono text-sm text-slate-900 dark:text-slate-100 break-words">
                {selected.label}
              </p>
              <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                {fill(g.point, {
                  tactic: selected.keyword,
                  line: selected.line === null ? '?' : selected.line + 1,
                  before: selected.before ?? g.unobserved,
                  after: selected.after ?? g.unobserved,
                })}
                {' · '}
                {t.flow.effects[selected.effect]}
                {selected.nested ? ` · ${g.nested}` : ''}
              </p>
              <p className={`text-xs font-medium ${STATUS_TONES[selected.status].text}`}>
                {t.flow.statuses[selected.status]}
              </p>
              <div className="mt-2 flex flex-wrap gap-3">
                {onShowNode ? (
                  <button
                    type="button"
                    onClick={() => onShowNode(selected.stepId)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    {g.showInMap}
                  </button>
                ) : null}
                {onOpenWorkbench && selected.range ? (
                  <button
                    type="button"
                    onClick={() => onOpenWorkbench(selected.range!)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                    {g.openInWorkbench}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      )}

      {goalsTotal > 0 ? (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {g.lifecycleTitle}
          </h3>
          <div
            className="mt-1.5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            aria-hidden="true"
          >
            {LIFECYCLE_ORDER.map((lifecycle) => {
              const count = evolution.lifecycles[lifecycle].length;
              return count > 0 ? (
                <span
                  key={lifecycle}
                  className={LIFECYCLE_FILL[lifecycle]}
                  style={{ width: `${(count / goalsTotal) * 100}%` }}
                />
              ) : null;
            })}
          </div>
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
            {LIFECYCLE_ORDER.map((lifecycle) =>
              evolution.lifecycles[lifecycle].length > 0 ? (
                <li key={lifecycle} className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${LIFECYCLE_FILL[lifecycle]}`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums font-semibold">
                    {evolution.lifecycles[lifecycle].length}
                  </span>
                  {t.flow.lifecycles[lifecycle]}
                </li>
              ) : null,
            )}
          </ul>
        </div>
      ) : null}
    </section>
  );
};
