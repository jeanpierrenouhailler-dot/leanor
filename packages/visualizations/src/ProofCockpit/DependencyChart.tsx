import React, { useId } from 'react';
import { Code2, ExternalLink, Map as MapIcon } from 'lucide-react';
import type { CockpitDictionary, FlowDictionary } from '@lvl/i18n';
import type { DependencyItem, DependencyOverview, DocumentRange } from '@lvl/proof-model';
import { Button } from '@lvl/ui';
import { CARD, STATUS_TONES, fill } from './styles';

export interface DependencyChartProps {
  overview: DependencyOverview;
  /** Name of the declaration at the centre. */
  name: string;
  selectedNodeId: string | null;
  onSelect: (nodeId: string | null) => void;
  onShowNode?: (nodeId: string) => void;
  onShowInCode?: (range: DocumentRange) => void;
  /** Opens a declaration of the analysed file by its name. */
  onOpenDeclaration?: (name: string) => void;
  /** Runs the analysis; absent while it runs or when it cannot. */
  onAnalyse?: () => void;
  isAnalysing: boolean;
  t: { cockpit: CockpitDictionary; flow: FlowDictionary };
}

const SIZE = 360;
const CENTRE = SIZE / 2;
const RING = 140;
const MAX_DOTS = 96;

interface Placed {
  item: DependencyItem;
  x: number;
  y: number;
}

/**
 * Direct dependencies around the declaration: one dot per constant, sectors per
 * module. Solid line: used in the proof; dashed: in the statement only.
 */
export const DependencyChart: React.FC<DependencyChartProps> = ({
  overview,
  name,
  selectedNodeId,
  onSelect,
  onShowNode,
  onShowInCode,
  onOpenDeclaration,
  onAnalyse,
  isAnalysing,
  t,
}) => {
  const d = t.cockpit.dependencies;
  const titleId = useId();
  const byId = new Map(overview.direct.map((item) => [item.nodeId, item]));
  const drawn = overview.byModule.flatMap((group) => group.nodeIds).slice(0, MAX_DOTS);
  const placed: Placed[] = drawn.map((id, index) => {
    const angle = (index / Math.max(drawn.length, 1)) * Math.PI * 2 - Math.PI / 2;
    // Two rings when crowded, so that dots do not overlap.
    const radius = drawn.length > 36 && index % 2 === 1 ? RING - 26 : RING;
    return {
      item: byId.get(id)!,
      x: CENTRE + Math.cos(angle) * radius,
      y: CENTRE + Math.sin(angle) * radius,
    };
  });
  // Sector labels: the modules holding at least a twelfth of the ring.
  let offset = 0;
  const sectors = overview.byModule.map((group) => {
    const start = offset;
    offset += group.nodeIds.length;
    return { module: group.module, start, count: group.nodeIds.length };
  });
  const selected = selectedNodeId ? (byId.get(selectedNodeId) ?? null) : null;
  const dot = drawn.length > 48 ? 5 : 7;
  const short = name.split('.').pop() ?? name;
  // Names beside the dots while they fit around the ring.
  const named = drawn.length <= 16;

  return (
    <section
      aria-labelledby={titleId}
      data-tour="video-dependency-chart"
      className={`${CARD} p-4 sm:p-5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {d.title}
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">
            {d.subtitle}
          </p>
        </div>
        {!overview.analysed && onAnalyse ? (
          <Button size="sm" variant="primary" onClick={onAnalyse}>
            {t.cockpit.pipeline.analyse}
          </Button>
        ) : null}
      </div>

      {!overview.analysed ? (
        <p className="mt-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">
          {isAnalysing ? t.cockpit.summary.loading : d.notAnalysed}
        </p>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,30rem)_1fr]">
          <div>
            {overview.direct.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">
                {d.none}
              </p>
            ) : (
              <svg
                role="group"
                aria-label={d.chart}
                viewBox={`-70 -10 ${SIZE + 140} ${SIZE + 20}`}
                className="w-full max-w-[30rem] mx-auto h-auto"
                data-cockpit-dependency-chart
              >
                <circle
                  cx={CENTRE}
                  cy={CENTRE}
                  r={RING}
                  className="fill-none stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray="2 4"
                />
                {sectors.map((sector) => {
                  if (
                    named ||
                    sector.start >= drawn.length ||
                    sector.count < Math.max(2, drawn.length / 12)
                  ) {
                    return null;
                  }
                  const middle =
                    sector.start + Math.min(sector.count, drawn.length - sector.start) / 2;
                  const angle = (middle / drawn.length) * Math.PI * 2 - Math.PI / 2;
                  const x = CENTRE + Math.cos(angle) * (RING + 18);
                  const y = CENTRE + Math.sin(angle) * (RING + 18);
                  const label = sector.module ?? d.thisFile;
                  return (
                    <text
                      key={`${sector.module}`}
                      x={x}
                      y={y}
                      textAnchor={
                        Math.abs(Math.cos(angle)) < 0.3
                          ? 'middle'
                          : Math.cos(angle) > 0
                            ? 'start'
                            : 'end'
                      }
                      className="fill-slate-600 dark:fill-slate-400 text-[10px] font-mono pointer-events-none"
                    >
                      {label.length > 18 ? `…${label.slice(-17)}` : label}
                    </text>
                  );
                })}
                {placed.map(({ item, x, y }) => (
                  <line
                    key={`line:${item.nodeId}`}
                    x1={CENTRE}
                    y1={CENTRE}
                    x2={x}
                    y2={y}
                    aria-hidden="true"
                    className={
                      item.nodeId === selectedNodeId
                        ? 'stroke-blue-600 dark:stroke-blue-400'
                        : 'stroke-slate-300 dark:stroke-slate-700'
                    }
                    strokeWidth={item.nodeId === selectedNodeId ? 2 : 1}
                    strokeDasharray={item.inProof ? undefined : '4 3'}
                  />
                ))}
                <circle
                  cx={CENTRE}
                  cy={CENTRE}
                  r={44}
                  className="fill-slate-900 dark:fill-slate-100"
                />
                <text
                  x={CENTRE}
                  y={CENTRE + 4}
                  textAnchor="middle"
                  className="fill-white dark:fill-slate-900 text-[10px] font-mono font-semibold pointer-events-none"
                >
                  {short.length > 12 ? `${short.slice(0, 11)}…` : short}
                </text>
                {placed.map(({ item, x, y }) => {
                  const isSelected = item.nodeId === selectedNodeId;
                  const tone = STATUS_TONES[item.status];
                  const label = `${item.name} — ${t.flow.constantKinds[item.constantKind]}, ${
                    item.moduleName ?? d.thisFile
                  }${item.usesSorry ? ` — ${d.legendSorry}` : ''}`;
                  const select = () => onSelect(isSelected ? null : item.nodeId);
                  return (
                    <g
                      key={item.nodeId}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      aria-label={label}
                      data-dependency={item.name}
                      onClick={select}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          select();
                        }
                      }}
                      className="cursor-pointer outline-none group"
                    >
                      <title>{label}</title>
                      <circle cx={x} cy={y} r={dot + 6} className="fill-transparent" />
                      {named ? (
                        <text
                          x={x + (x >= CENTRE ? dot + 7 : -(dot + 7))}
                          y={y + (y < CENTRE - RING * 0.8 ? -6 : y > CENTRE + RING * 0.8 ? 14 : 4)}
                          textAnchor={x >= CENTRE ? 'start' : 'end'}
                          className={`text-[10px] font-mono pointer-events-none ${
                            isSelected
                              ? 'fill-blue-800 dark:fill-blue-300 font-semibold'
                              : 'fill-slate-700 dark:fill-slate-300'
                          }`}
                        >
                          {item.name.length > 16 ? `…${item.name.slice(-15)}` : item.name}
                        </text>
                      ) : null}
                      {item.usesSorry ? (
                        <circle
                          cx={x}
                          cy={y}
                          r={dot + 3.5}
                          className="fill-none stroke-amber-600 dark:stroke-amber-400"
                          strokeWidth={2}
                          strokeDasharray="2 2"
                        />
                      ) : null}
                      {item.moduleName === null ? (
                        <rect
                          x={x - dot}
                          y={y - dot}
                          width={dot * 2}
                          height={dot * 2}
                          rx={2}
                          className={`${tone.fill} stroke-white dark:stroke-slate-900`}
                          strokeWidth={1.5}
                        />
                      ) : (
                        <circle
                          cx={x}
                          cy={y}
                          r={dot}
                          className={`${tone.fill} stroke-white dark:stroke-slate-900`}
                          strokeWidth={1.5}
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={dot + 5}
                        className={
                          isSelected
                            ? 'fill-none stroke-blue-600 dark:stroke-blue-400'
                            : 'fill-none stroke-transparent group-hover:stroke-slate-400 group-focus-visible:stroke-blue-600'
                        }
                        strokeWidth={2}
                      />
                    </g>
                  );
                })}
              </svg>
            )}
            <ul
              className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400"
              aria-hidden="true"
            >
              <li className="inline-flex items-center gap-1.5">
                <span className="w-5 border-t-2 border-slate-400" /> {d.legendProof}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="w-5 border-t-2 border-dashed border-slate-400" />{' '}
                {d.legendStatement}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" /> {d.local}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-dashed border-amber-600" />{' '}
                {d.legendSorry}
              </li>
            </ul>
          </div>

          <div className="min-w-0 space-y-4">
            <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              {[
                { value: overview.total ?? 0, label: d.direct },
                { value: overview.local.length, label: d.local },
                { value: overview.withSorry.length, label: d.withSorry },
                { value: overview.sorryUnknown.length, label: d.sorryUnknown },
              ].map((entry) => (
                <li
                  key={entry.label}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 px-2 py-2"
                >
                  <span className="block text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {entry.value}
                  </span>
                  <span className="block text-[11px] leading-tight text-slate-600 dark:text-slate-400">
                    {entry.label}
                  </span>
                </li>
              ))}
            </ul>
            {overview.shown !== null &&
            overview.total !== null &&
            overview.shown < overview.total ? (
              <p className="text-xs text-amber-900 dark:text-amber-300">
                {fill(d.shown, { shown: overview.shown, total: overview.total })}
              </p>
            ) : null}
            {drawn.length < overview.direct.length ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {fill(t.cockpit.summary.more, { count: overview.direct.length - drawn.length })}
              </p>
            ) : null}

            {selected ? (
              <div
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 px-4 py-3"
                data-cockpit-dependency-detail
              >
                <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 break-all">
                  {selected.name}
                </p>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                  {t.flow.constantKinds[selected.constantKind]} ·{' '}
                  <span className="font-mono">{selected.moduleName ?? d.thisFile}</span> ·{' '}
                  {selected.inStatement && selected.inProof
                    ? t.flow.usages.both
                    : selected.inStatement
                      ? t.flow.usages.statement
                      : t.flow.usages.proof}
                </p>
                <p className={`mt-0.5 text-xs font-medium ${STATUS_TONES[selected.status].text}`}>
                  {t.flow.statuses[selected.status]}
                  {selected.usesSorry === true
                    ? ` — ${d.legendSorry}`
                    : selected.usesSorry === null
                      ? ` — ${d.sorryUnknown}`
                      : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {onShowNode ? (
                    <button
                      type="button"
                      onClick={() => onShowNode(selected.nodeId)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      {d.showInMap}
                    </button>
                  ) : null}
                  {selected.range && onShowInCode ? (
                    <button
                      type="button"
                      onClick={() => onShowInCode(selected.range!)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {d.showInCode}
                    </button>
                  ) : null}
                  {selected.moduleName === null && onOpenDeclaration ? (
                    <button
                      type="button"
                      onClick={() => onOpenDeclaration(selected.name)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      {d.open}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                {d.byModule}
              </h3>
              <ul className="mt-1.5 space-y-1">
                {overview.byModule.slice(0, 8).map((group) => (
                  <li
                    key={`${group.module}`}
                    className="grid grid-cols-[minmax(0,1fr)_6rem_2rem] items-center gap-2 text-xs"
                  >
                    <span
                      className="truncate font-mono text-slate-800 dark:text-slate-200"
                      title={group.module ?? d.thisFile}
                    >
                      {group.module ?? d.thisFile}
                    </span>
                    <span
                      className="h-2 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full bg-slate-600 dark:bg-slate-300"
                        style={{
                          width: `${(group.nodeIds.length / Math.max(1, overview.byModule[0]!.nodeIds.length)) * 100}%`,
                        }}
                      />
                    </span>
                    <span className="text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {group.nodeIds.length}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                {d.transitive} — {d.axioms}
              </h3>
              {overview.axioms && overview.axioms.length > 0 ? (
                <ul className="mt-1.5 flex flex-wrap gap-1 text-xs">
                  {overview.axioms.map((axiom) => (
                    <li
                      key={axiom.name}
                      className={`rounded border px-1.5 py-0.5 font-mono ${
                        axiom.standard
                          ? 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          : 'border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-300'
                      }`}
                    >
                      {axiom.name} ({axiom.standard ? d.standard : d.nonStandard})
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{d.noAxioms}</p>
              )}
              <p className="mt-1.5 text-xs italic text-slate-600 dark:text-slate-400">
                {d.transitiveNote}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
