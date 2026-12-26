import type { ProjectCockpit } from './projectCockpit';
import type {
  AnalysisEvent,
  DependencyOverview,
  GoalEvolution,
  Indicator,
  PipelineStep,
  TacticStatistics,
  VerdictSummary,
} from './proofAnalytics';
import type { ValidationFlow } from './validationFlow';

/** Format of an exported cockpit; a reader checks it before anything else. */
export const COCKPIT_EXPORT_SCHEMA = 'lean-visual-lab/cockpit@1';

export interface DeclarationCockpitData {
  project: string | null;
  file: string | null;
  declaration: string | null;
  flow: ValidationFlow | null;
  verdict: VerdictSummary;
  pipeline: PipelineStep[];
  goals: GoalEvolution;
  tactics: TacticStatistics;
  dependencies: DependencyOverview;
  events: AnalysisEvent[];
  indicators: Indicator[];
  /** This run of the application: other events come from the kept journal. */
  session: string | null;
}

const eventOf = (event: AnalysisEvent, session: string | null) => ({
  kind: event.kind,
  origin: event.origin,
  at: event.at,
  documentVersion: event.documentVersion,
  detail: event.detail,
  run:
    session === null || (event.session ?? null) === null || event.session === session
      ? 'this-session'
      : 'earlier-session',
});

/** Everything the cockpit of a declaration shows, as plain data. Pure. */
export function declarationCockpitExport(data: DeclarationCockpitData, exportedAt: string) {
  const flow = data.flow;
  return {
    schema: COCKPIT_EXPORT_SCHEMA,
    scope: 'declaration' as const,
    exportedAt,
    source: 'lean' as const,
    subject: {
      project: data.project,
      file: data.file,
      declaration: data.declaration,
      documentVersion: flow?.documentVersion ?? null,
      freshness: flow?.freshness ?? null,
      capturedAt: flow?.capturedAt ?? null,
      leanVersion: flow?.dependencies?.leanVersion ?? null,
    },
    verdict: data.verdict,
    pipeline: data.pipeline,
    goals: data.goals,
    tactics: data.tactics,
    dependencies: data.dependencies,
    chronology: data.events.map((event) => eventOf(event, data.session)),
    indicators: data.indicators.map(({ id, scope, state, value, total, items }) => ({
      id,
      scope,
      state,
      value,
      total,
      items: items.map(({ label, status }) => ({ label, status })),
    })),
  };
}

/** Everything the cockpit of a project shows, as plain data. Pure. */
export function projectCockpitExport(
  data: ProjectCockpit,
  project: string | null,
  exportedAt: string,
) {
  return {
    schema: COCKPIT_EXPORT_SCHEMA,
    scope: 'project' as const,
    exportedAt,
    source: 'lean' as const,
    subject: {
      project,
      leanVersion: data.leanVersion,
      mapFreshness: data.mapFreshness,
    },
    totals: data.totals,
    layers: data.layers,
    current: data.current,
    olderFiles: data.olderFiles,
    files: data.files.map((row) => ({
      relativePath: row.relativePath,
      header: row.header,
      imports: row.imports,
      importedBy: row.importedBy,
      depth: row.depth,
      libraries: row.libraries,
      observation: row.observation
        ? {
            freshness: row.observation.freshness,
            capturedAt: row.observation.capturedAt,
            leanVersion: row.observation.leanVersion,
            counts: row.counts,
            declarations: row.observation.declarations,
          }
        : null,
    })),
    followed: data.followed.map(({ key: _key, ...rest }) => rest),
  };
}

/** A file name for an export: readable, without characters a disk refuses. Pure. */
export function cockpitFileName(name: string, extension: string, now: Date): string {
  const safe =
    name
      .normalize('NFKD')
      .replace(/[^\w.-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'cockpit';
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
    now.getHours(),
  )}${pad(now.getMinutes())}`;
  return `cockpit-${safe}-${stamp}.${extension}`;
}
