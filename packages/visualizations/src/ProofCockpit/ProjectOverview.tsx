import React, { useId } from 'react';
import { FileWarning, FolderTree, GitBranch, Layers, PackageX } from 'lucide-react';
import type { CockpitDictionary } from '@lvl/i18n';
import {
  DECLARATION_BUCKETS,
  type DeclarationBucket,
  type FileHeaderState,
  type FollowedDeclaration,
  type GraphTarget,
  type ProjectCockpit,
} from '@lvl/proof-model';
import { Button } from '@lvl/ui';
import { CARD, STATUS_TONES, fill } from './styles';

export interface ProjectOverviewProps {
  data: ProjectCockpit;
  projectName: string | null;
  mapPhase: 'unavailable' | 'idle' | 'running' | 'done' | 'error';
  onLoadMap: () => void;
  onOpenFile: (target: GraphTarget) => void;
  onOpenDeclaration: (declaration: FollowedDeclaration) => void;
  onForget?: () => void;
  locale: 'fr' | 'en';
  /** Export menu, given by the page. */
  exportMenu?: React.ReactNode;
  t: { cockpit: CockpitDictionary };
}

/** Bar colours: green only for what Lean accepted; every bucket also has a word. */
const BUCKET_FILL: Record<DeclarationBucket, string> = {
  validated: 'bg-emerald-600 dark:bg-emerald-400',
  warning: 'bg-amber-500 dark:bg-amber-400',
  error: 'bg-red-600 dark:bg-red-400',
  'in-progress': 'bg-blue-600 dark:bg-blue-400',
  unverified: 'bg-slate-400 dark:bg-slate-500',
};
const BUCKET_STATUS = {
  validated: 'validated',
  warning: 'warning',
  error: 'error',
  'in-progress': 'in-progress',
  unverified: 'unverified',
} as const;
const HEADER_TONE: Record<FileHeaderState, string> = {
  ok: 'text-slate-700 dark:text-slate-300',
  'header-error': 'text-red-800 dark:text-red-300',
  'missing-imports': 'text-amber-900 dark:text-amber-300',
  unreadable: 'text-slate-600 dark:text-slate-400',
};

const MAX_FILES = 200;

/** The project as a whole: structure from the map, declarations from analysed files. */
export const ProjectOverview: React.FC<ProjectOverviewProps> = ({
  data,
  projectName,
  mapPhase,
  onLoadMap,
  onOpenFile,
  onOpenDeclaration,
  onForget,
  locale,
  exportMenu,
  t,
}) => {
  const c = t.cockpit.project;
  const titleId = useId();
  const declarationsId = useId();
  const layersId = useId();
  const tableId = useId();
  const followedId = useId();
  const dateOf = (at: string) =>
    new Date(at).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  const total = data.current.declarations;
  const maxLayer = Math.max(1, ...data.layers);

  const figures: Array<{
    id: string;
    icon: typeof FolderTree;
    label: string;
    value: number | null;
    tone: string;
    note?: string;
  }> = [
    {
      id: 'files',
      icon: FolderTree,
      label: c.figures.files,
      value: data.hasMap ? data.totals.files : null,
      tone: 'text-slate-900 dark:text-slate-100',
      note:
        data.totals.filesHidden > 0
          ? fill(c.figures.hidden, { count: data.totals.filesHidden })
          : undefined,
    },
    {
      id: 'imports',
      icon: GitBranch,
      label: c.figures.imports,
      value: data.hasMap ? data.totals.importEdges : null,
      tone: 'text-slate-900 dark:text-slate-100',
    },
    {
      id: 'header-errors',
      icon: FileWarning,
      label: c.figures.headerErrors,
      value: data.hasMap ? data.totals.headerErrors : null,
      tone:
        data.totals.headerErrors > 0
          ? 'text-red-800 dark:text-red-300'
          : 'text-slate-900 dark:text-slate-100',
    },
    {
      id: 'missing',
      icon: PackageX,
      label: c.figures.missingModules,
      value: data.hasMap ? data.totals.missingModules.length : null,
      tone:
        data.totals.missingModules.length > 0
          ? 'text-amber-900 dark:text-amber-300'
          : 'text-slate-900 dark:text-slate-100',
      note:
        data.totals.missingModules.length > 0 ? data.totals.missingModules.join(', ') : undefined,
    },
    {
      id: 'analysed',
      icon: Layers,
      label: c.figures.analysed,
      value: data.current.files,
      tone: 'text-slate-900 dark:text-slate-100',
      note: data.hasMap ? fill(t.cockpit.outOf, { total: data.totals.files }) : undefined,
    },
  ];

  return (
    <div className="space-y-4" data-project-cockpit>
      <section aria-labelledby={titleId} className={`${CARD} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-3xl">
            <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {c.title}
              {projectName ? (
                <span className="ml-2 font-mono text-sm font-normal text-slate-600 dark:text-slate-400">
                  {projectName}
                </span>
              ) : null}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {c.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {exportMenu}
            <Button
              size="sm"
              variant={data.hasMap ? 'secondary' : 'primary'}
              disabled={mapPhase === 'running' || mapPhase === 'unavailable'}
              onClick={onLoadMap}
            >
              {mapPhase === 'running' ? c.loadingMap : c.loadMap}
            </Button>
          </div>
        </div>
        {!data.hasMap ? (
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">{c.noMap}</p>
        ) : data.mapFreshness === 'stale' ? (
          <p className="mt-3 text-xs text-amber-900 dark:text-amber-300">{c.staleMap}</p>
        ) : null}
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {figures.map((figure) => (
            <li
              key={figure.id}
              data-figure={figure.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2"
            >
              <span className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                <figure.icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {figure.label}
              </span>
              <span
                className={`block text-2xl font-bold tabular-nums ${
                  figure.value === null ? 'text-slate-400 dark:text-slate-500' : figure.tone
                }`}
              >
                {figure.value === null ? '—' : figure.value}
              </span>
              {figure.note ? (
                <span
                  className="block truncate text-[11px] text-slate-600 dark:text-slate-400"
                  title={figure.note}
                >
                  {figure.note}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby={declarationsId} className={`${CARD} p-4 sm:p-5`}>
          <h2
            id={declarationsId}
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {c.declarations.title}
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {c.declarations.subtitle}
          </p>
          {total === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-6 text-center text-sm text-slate-600 dark:text-slate-400">
              {c.declarations.empty}
            </p>
          ) : (
            <>
              <div
                role="img"
                aria-label={`${c.declarations.chart} : ${DECLARATION_BUCKETS.filter(
                  (bucket) => data.current.counts[bucket] > 0,
                )
                  .map(
                    (bucket) => `${data.current.counts[bucket]} ${c.declarations.buckets[bucket]}`,
                  )
                  .join(', ')}`}
                className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                data-project-bar
              >
                {DECLARATION_BUCKETS.map((bucket) =>
                  data.current.counts[bucket] > 0 ? (
                    <span
                      key={bucket}
                      className={`${BUCKET_FILL[bucket]} h-full border-r-2 border-white dark:border-slate-900 last:border-r-0`}
                      style={{ width: `${(data.current.counts[bucket] / total) * 100}%` }}
                    />
                  ) : null,
                )}
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {DECLARATION_BUCKETS.map((bucket) => {
                  const Icon = STATUS_TONES[BUCKET_STATUS[bucket]].icon;
                  return (
                    <li
                      key={bucket}
                      data-bucket={bucket}
                      className={`inline-flex items-center gap-1.5 ${
                        data.current.counts[bucket] > 0
                          ? STATUS_TONES[BUCKET_STATUS[bucket]].text
                          : 'text-slate-500 dark:text-slate-500'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="font-semibold tabular-nums">
                        {data.current.counts[bucket]}
                      </span>
                      {c.declarations.buckets[bucket]}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {data.olderFiles > 0 ? (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              {fill(c.declarations.older, { count: data.olderFiles })}
            </p>
          ) : null}
        </section>

        <section aria-labelledby={layersId} className={`${CARD} p-4 sm:p-5`}>
          <h2 id={layersId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {c.layers.title}
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {c.layers.subtitle}
          </p>
          {data.layers.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">{c.layers.empty}</p>
          ) : (
            <ol className="mt-3 space-y-1.5" aria-label={c.layers.chart} data-project-layers>
              {data.layers.map((count, level) => (
                <li
                  key={level}
                  className="grid grid-cols-[5rem_minmax(0,1fr)_2rem] items-center gap-2"
                >
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    {fill(c.layers.level, { level })}
                  </span>
                  <span className="h-3 rounded-full bg-slate-100 dark:bg-slate-800">
                    <span
                      className="block h-full rounded-full bg-slate-600 dark:bg-slate-300"
                      style={{ width: `${(count / maxLayer) * 100}%` }}
                    />
                  </span>
                  <span className="text-right text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {count}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section aria-labelledby={tableId} className={`${CARD} p-4 sm:p-5`}>
        <h2 id={tableId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {c.table.title}
        </h2>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {c.table.subtitle}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-xs" data-project-files>
            <thead className="text-[11px] uppercase tracking-wide text-slate-600 dark:text-slate-400">
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {c.table.file}
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {c.table.header}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">
                  {c.table.imports}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">
                  {c.table.importedBy}
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {c.table.declarations}
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {c.table.observed}
                </th>
                <th scope="col" className="py-2 font-semibold">
                  <span className="sr-only">{c.table.open}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.files.slice(0, MAX_FILES).map((row) => (
                <tr
                  key={row.relativePath}
                  data-file={row.relativePath}
                  className="border-b border-slate-100 dark:border-slate-800/70 align-top"
                >
                  <td className="py-2 pr-3">
                    <span className="block break-all font-mono text-slate-900 dark:text-slate-100">
                      {row.relativePath}
                    </span>
                    {row.libraries.length > 0 ? (
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {fill(c.table.libraries, { names: row.libraries.join(', ') })}
                      </span>
                    ) : null}
                  </td>
                  <td className={`py-2 pr-3 ${HEADER_TONE[row.header]}`}>
                    {c.table.headerStates[row.header]}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{row.imports}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{row.importedBy}</td>
                  <td className="py-2 pr-3">
                    {row.counts ? (
                      <span className="flex flex-wrap gap-x-2 gap-y-0.5">
                        {DECLARATION_BUCKETS.filter((bucket) => row.counts![bucket] > 0).map(
                          (bucket) => (
                            <span
                              key={bucket}
                              className={`inline-flex items-center gap-1 ${STATUS_TONES[BUCKET_STATUS[bucket]].text}`}
                            >
                              <span
                                className={`inline-block w-2 h-2 rounded-full ${BUCKET_FILL[bucket]}`}
                                aria-hidden="true"
                              />
                              {row.counts![bucket]} {c.declarations.buckets[bucket]}
                            </span>
                          ),
                        )}
                        {row.observation?.declarations.length === 0 ? '0' : null}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">—</span>
                    )}
                  </td>
                  <td
                    className={`py-2 pr-3 ${
                      row.observation?.freshness === 'current'
                        ? 'text-slate-700 dark:text-slate-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                    data-freshness={row.observation?.freshness ?? 'never'}
                  >
                    {row.observation
                      ? row.observation.freshness === 'earlier'
                        ? fill(c.table.freshness.earlier, {
                            date: dateOf(row.observation.capturedAt),
                          })
                        : c.table.freshness[row.observation.freshness]
                      : c.table.freshness.never}
                  </td>
                  <td className="py-2 text-right">
                    {row.target ? (
                      <button
                        type="button"
                        onClick={() => onOpenFile(row.target!)}
                        className="rounded-md px-2 py-1 font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                      >
                        {c.table.open}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {onForget && data.files.some((row) => row.observation?.freshness === 'earlier') ? (
          <div className="mt-2 text-right">
            <button
              type="button"
              onClick={onForget}
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              {c.forget}
            </button>
          </div>
        ) : null}
      </section>

      <section aria-labelledby={followedId} className={`${CARD} p-4 sm:p-5`}>
        <h2 id={followedId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {c.followed.title}
        </h2>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {c.followed.subtitle}
        </p>
        {data.followed.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{c.followed.empty}</p>
        ) : (
          <ul
            className="mt-3 divide-y divide-slate-100 dark:divide-slate-800"
            data-project-followed
          >
            {data.followed.slice(0, 30).map((declaration) => (
              <li
                key={declaration.key}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="min-w-0">
                  <span className="block truncate font-mono text-sm text-slate-900 dark:text-slate-100">
                    {declaration.name}
                  </span>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                    {declaration.relativePath} · {dateOf(declaration.lastAt)} ·{' '}
                    {fill(c.followed.events, { count: declaration.events })} ·{' '}
                    {fill(c.followed.analyses, { count: declaration.analyses })} ·{' '}
                    {fill(c.followed.sessions, { count: declaration.sessions })}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDeclaration(declaration)}
                  className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  {c.followed.open}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
