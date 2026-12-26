import type { GraphTarget, ProjectGraph } from './projectGraph';
import type { StoredJournal } from './proofAnalytics';
import type { FlowStatus } from './validationFlow';

/**
 * What the application knows of the declarations of one file, read from the map of
 * that file. `current`: the map of the text Lean holds now; `stale`: a map of an
 * older version of this run; `earlier`: kept from an earlier run of the application.
 */
export type ObservedFileFreshness = 'current' | 'stale' | 'earlier';

export interface ObservedDeclaration {
  label: string;
  kind: 'theorem' | 'definition';
  status: FlowStatus;
}

export interface ObservedFile {
  relativePath: string;
  capturedAt: string;
  leanVersion: string;
  freshness: ObservedFileFreshness;
  declarations: ObservedDeclaration[];
}

/** The declarations a map of a file shows, with the status Lean gave them. Pure. */
export function observedFileOf(
  graph: ProjectGraph,
  freshness: Exclude<ObservedFileFreshness, 'earlier'> = graph.freshness,
): ObservedFile | null {
  if (graph.scope !== 'file' || !graph.relativePath) return null;
  return {
    relativePath: graph.relativePath,
    capturedAt: graph.capturedAt,
    leanVersion: graph.leanVersion,
    freshness,
    declarations: graph.nodes
      .filter(
        (node): node is typeof node & { kind: 'theorem' | 'definition' } =>
          (node.kind === 'theorem' || node.kind === 'definition') &&
          node.filePath === graph.relativePath,
      )
      .map((node) => ({ label: node.label, kind: node.kind, status: node.status })),
  };
}

/** Buckets of the declaration bar; green only for what Lean accepted without reserve. */
export type DeclarationBucket = 'validated' | 'warning' | 'error' | 'in-progress' | 'unverified';

export const DECLARATION_BUCKETS: readonly DeclarationBucket[] = [
  'validated',
  'warning',
  'error',
  'in-progress',
  'unverified',
];

const bucketOf = (status: FlowStatus): DeclarationBucket =>
  status === 'validated' || status === 'warning' || status === 'error' || status === 'in-progress'
    ? status
    : 'unverified';

export type FileHeaderState = 'ok' | 'header-error' | 'missing-imports' | 'unreadable';

export interface ProjectFileRow {
  relativePath: string;
  header: FileHeaderState;
  /** Files of the project this file imports. */
  imports: number;
  /** Files of the project that import this one. */
  importedBy: number;
  /** Longest chain of project imports below this file (0: it imports none). */
  depth: number;
  /** Libraries (Mathlib, Init…) this file imports, grouped by their first name. */
  libraries: string[];
  observation: ObservedFile | null;
  counts: Record<DeclarationBucket, number> | null;
  target: GraphTarget | null;
}

export interface FollowedDeclaration {
  key: string;
  relativePath: string;
  name: string;
  occurrence: number;
  lastAt: string;
  events: number;
  analyses: number;
  /** Runs of the application that saw it. */
  sessions: number;
}

export interface ProjectCockpit {
  /** The project map was read from Lean in this session. */
  hasMap: boolean;
  mapFreshness: 'current' | 'stale' | null;
  leanVersion: string | null;
  files: ProjectFileRow[];
  totals: {
    files: number;
    /** Files the map leaves out (too many to show). */
    filesHidden: number;
    importEdges: number;
    headerErrors: number;
    unreadable: number;
    missingModules: string[];
  };
  /** Files per import depth, from 0 up. */
  layers: number[];
  /** Declarations of the files analysed for the text Lean holds now. */
  current: { files: number; declarations: number; counts: Record<DeclarationBucket, number> };
  /** Files whose only observation is older (stale or from an earlier run). */
  olderFiles: number;
  followed: FollowedDeclaration[];
}

const emptyCounts = (): Record<DeclarationBucket, number> => ({
  validated: 0,
  warning: 0,
  error: 0,
  'in-progress': 0,
  unverified: 0,
});

const countsOf = (observation: ObservedFile): Record<DeclarationBucket, number> => {
  const counts = emptyCounts();
  for (const declaration of observation.declarations) counts[bucketOf(declaration.status)] += 1;
  return counts;
};

const FRESHNESS_RANK: Record<ObservedFileFreshness, number> = {
  current: 0,
  stale: 1,
  earlier: 2,
};

export interface ProjectCockpitInput {
  projectGraph: ProjectGraph | null;
  /** Every observation known for the project; the freshest one per file is kept. */
  observations: readonly ObservedFile[];
  /** Journals of every declaration; only those of this project are kept. */
  journals: readonly StoredJournal[];
  projectRoot: string | null;
}

/**
 * The project seen as a whole, built only from what Lean answered: the files and
 * imports of the project map, and the declarations of the files whose map was
 * read. A file never analysed is counted as such, never as valid. Pure.
 */
export function projectCockpit(input: ProjectCockpitInput): ProjectCockpit {
  const graph = input.projectGraph;
  const best = new Map<string, ObservedFile>();
  for (const observation of input.observations) {
    const known = best.get(observation.relativePath);
    if (
      !known ||
      FRESHNESS_RANK[observation.freshness] < FRESHNESS_RANK[known.freshness] ||
      (FRESHNESS_RANK[observation.freshness] === FRESHNESS_RANK[known.freshness] &&
        observation.capturedAt > known.capturedAt)
    ) {
      best.set(observation.relativePath, observation);
    }
  }

  const fileNodes = graph?.nodes.filter((node) => node.kind === 'file') ?? [];
  const idOf = (path: string) => `file:${path}`;
  const paths = new Set(fileNodes.map((node) => node.label));
  const importsOf = new Map<string, string[]>();
  const librariesOf = new Map<string, Set<string>>();
  const missing = new Set<string>();
  let importEdges = 0;
  for (const edge of graph?.edges ?? []) {
    if (edge.kind !== 'import') continue;
    const from = edge.from.replace(/^file:/, '');
    if (edge.to.startsWith('file:')) {
      const to = edge.to.slice('file:'.length);
      if (paths.has(to)) {
        importEdges += 1;
        importsOf.set(from, [...(importsOf.get(from) ?? []), to]);
      }
    } else {
      const name = edge.to.replace(/^(library|missing):/, '');
      if (edge.to.startsWith('missing:')) missing.add(name);
      else librariesOf.set(from, new Set([...(librariesOf.get(from) ?? []), name]));
    }
  }

  const depthCache = new Map<string, number>();
  const depthOf = (path: string, visiting: Set<string>): number => {
    const cached = depthCache.get(path);
    if (cached !== undefined) return cached;
    if (visiting.has(path)) return 0; // Lean refuses import cycles; never loop here.
    visiting.add(path);
    const below = (importsOf.get(path) ?? []).map((next) => depthOf(next, visiting) + 1);
    visiting.delete(path);
    const depth = below.length > 0 ? Math.max(...below) : 0;
    depthCache.set(path, depth);
    return depth;
  };

  const rows: ProjectFileRow[] = fileNodes.map((node) => {
    const path = node.label;
    const observation = best.get(path) ?? null;
    return {
      relativePath: path,
      header:
        node.statusReason === 'file-unreadable'
          ? 'unreadable'
          : node.statusReason === 'header-error'
            ? 'header-error'
            : node.statusReason === 'imports-missing-module'
              ? 'missing-imports'
              : 'ok',
      imports: importsOf.get(path)?.length ?? 0,
      importedBy: [...importsOf.values()].filter((targets) => targets.includes(path)).length,
      depth: depthOf(path, new Set()),
      libraries: [...(librariesOf.get(path) ?? [])].sort(),
      observation,
      counts: observation ? countsOf(observation) : null,
      target: graph?.targets[idOf(path)] ?? { relativePath: path },
    };
  });
  // Files analysed but absent from the map (no map yet, or a map that hides them).
  for (const observation of best.values()) {
    if (!paths.has(observation.relativePath)) {
      rows.push({
        relativePath: observation.relativePath,
        header: 'ok',
        imports: 0,
        importedBy: 0,
        depth: 0,
        libraries: [],
        observation,
        counts: countsOf(observation),
        target: { relativePath: observation.relativePath },
      });
    }
  }
  rows.sort((a, b) => a.relativePath.localeCompare(b.relativePath));

  const layers: number[] = [];
  if (graph) {
    for (const row of rows) {
      if (!paths.has(row.relativePath)) continue;
      layers[row.depth] = (layers[row.depth] ?? 0) + 1;
    }
    for (let index = 0; index < layers.length; index += 1) layers[index] ??= 0;
  }

  const current = { files: 0, declarations: 0, counts: emptyCounts() };
  let olderFiles = 0;
  for (const row of rows) {
    if (!row.observation || !row.counts) continue;
    if (row.observation.freshness === 'current') {
      current.files += 1;
      current.declarations += row.observation.declarations.length;
      for (const bucket of DECLARATION_BUCKETS) current.counts[bucket] += row.counts[bucket];
    } else {
      olderFiles += 1;
    }
  }

  const coverage = graph?.coverage?.find((entry) => entry.id === 'files-shown');
  const followed: FollowedDeclaration[] = [];
  for (const journal of input.journals) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(journal.key);
    } catch {
      continue;
    }
    if (!Array.isArray(parsed) || parsed.length !== 4) continue;
    const [root, relativePath, name, occurrence] = parsed as unknown[];
    if (
      root !== input.projectRoot ||
      typeof relativePath !== 'string' ||
      typeof name !== 'string' ||
      typeof occurrence !== 'number' ||
      journal.events.length === 0
    ) {
      continue;
    }
    const dated = journal.events.map((event) => event.at).filter((at): at is string => !!at);
    followed.push({
      key: journal.key,
      relativePath,
      name,
      occurrence,
      lastAt: dated.sort().at(-1) ?? journal.updatedAt,
      events: journal.events.length,
      analyses: journal.events.filter((event) => event.kind === 'analysis-started').length,
      sessions: new Set(journal.events.map((event) => event.session ?? null)).size,
    });
  }
  followed.sort((a, b) => b.lastAt.localeCompare(a.lastAt));

  return {
    hasMap: graph !== null,
    mapFreshness: graph ? graph.freshness : null,
    leanVersion: graph?.leanVersion ?? null,
    files: rows,
    totals: {
      files: fileNodes.length,
      filesHidden: coverage?.total !== undefined ? Math.max(coverage.total - coverage.count, 0) : 0,
      importEdges,
      headerErrors: rows.filter((row) => row.header === 'header-error').length,
      unreadable: rows.filter((row) => row.header === 'unreadable').length,
      missingModules: [...missing].sort(),
    },
    layers,
    current,
    olderFiles,
    followed,
  };
}

/** What is kept of the observations of files between two runs. */
export const STORED_OBSERVATION_LIMITS = { files: 200 } as const;

export interface StoredObservedFile extends Omit<ObservedFile, 'freshness'> {
  projectRoot: string;
}

const STATUSES: readonly FlowStatus[] = [
  'validated',
  'in-progress',
  'error',
  'warning',
  'unverified',
  'not-applicable',
  'pedagogical',
  'ai',
];

/** Reads saved observations of files; anything malformed is dropped. Pure. */
export function parseStoredObservations(raw: string | null): StoredObservedFile[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const entries = (data as { files?: unknown })?.files;
  if ((data as { version?: unknown })?.version !== 1 || !Array.isArray(entries)) return [];
  const result: StoredObservedFile[] = [];
  for (const entry of entries) {
    const value = (entry ?? {}) as Record<string, unknown>;
    if (
      typeof value.projectRoot !== 'string' ||
      typeof value.relativePath !== 'string' ||
      typeof value.capturedAt !== 'string' ||
      Number.isNaN(Date.parse(value.capturedAt)) ||
      typeof value.leanVersion !== 'string' ||
      !Array.isArray(value.declarations)
    ) {
      continue;
    }
    const declarations = (value.declarations as unknown[]).filter(
      (item): item is ObservedDeclaration => {
        const declaration = (item ?? {}) as Record<string, unknown>;
        return (
          typeof declaration.label === 'string' &&
          (declaration.kind === 'theorem' || declaration.kind === 'definition') &&
          STATUSES.includes(declaration.status as FlowStatus)
        );
      },
    );
    result.push({
      projectRoot: value.projectRoot,
      relativePath: value.relativePath,
      capturedAt: value.capturedAt,
      leanVersion: value.leanVersion,
      declarations,
    });
  }
  return result.slice(0, STORED_OBSERVATION_LIMITS.files);
}

/** Saves observations, the most recent first, one per file of a project. Pure. */
export function serializeObservations(observations: readonly StoredObservedFile[]): string {
  const seen = new Set<string>();
  const kept: StoredObservedFile[] = [];
  for (const observation of [...observations].sort((a, b) =>
    b.capturedAt.localeCompare(a.capturedAt),
  )) {
    const id = JSON.stringify([observation.projectRoot, observation.relativePath]);
    if (seen.has(id)) continue;
    seen.add(id);
    kept.push(observation);
    if (kept.length >= STORED_OBSERVATION_LIMITS.files) break;
  }
  return JSON.stringify({ version: 1, files: kept });
}
