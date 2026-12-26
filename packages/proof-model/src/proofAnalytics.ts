import type { GraphTarget, ProjectGraph } from './projectGraph';
import type { DocumentDeclaration, DocumentRange } from './types';
import {
  isProvableDeclaration,
  type FlowAxiom,
  type FlowGoalLifecycle,
  type FlowStage,
  type FlowStageId,
  type FlowStageReason,
  type FlowStatus,
  type FlowStatusReason,
  type FlowStepEffect,
  type LeanConstantKind,
  type ProofGoalNode,
  type ProofStepNode,
  type ValidationFlow,
  type ValidationNode,
} from './validationFlow';

/**
 * Proof Analytics: what the cockpit draws, derived from the maps Lean answered.
 *
 * Every figure here is counted on elements of a `ValidationFlow` or of a
 * `ProjectGraph` and keeps the ids of those elements, so that a chart can lead
 * back to them. Nothing is estimated: a figure the maps do not hold is `null`,
 * and the reason travels with it.
 */

// ── Pipeline ──────────────────────────────────────────────────────────────

/** States of a pipeline step as the cockpit shows them. */
export type PipelineState =
  | 'waiting'
  | 'running'
  | 'confirmed'
  | 'failed'
  | 'interrupted'
  | 'not-applicable'
  | 'not-observable'
  | 'incomplete';

/** Phase of the on-demand analysis (dependencies, term and kernel). */
export type AnalysisPhase = 'unavailable' | 'idle' | 'running' | 'done' | 'error';

export type PipelineStepId = Exclude<FlowStageId, 'diagnostics'> | 'dependencies';

/** Why the dependency step has its state (the stages carry their own reasons). */
export type DependencyStepReason =
  | 'dependencies-analysed'
  | 'dependencies-truncated'
  | 'dependencies-running'
  | 'dependencies-not-run'
  | 'dependencies-failed'
  | 'dependencies-cancelled'
  | 'dependencies-unavailable'
  | 'dependencies-stale';

export interface PipelineStep {
  id: PipelineStepId;
  state: PipelineState;
  reason: FlowStageReason | DependencyStepReason;
  /** The stage of Lean this step shows; null for the dependency analysis. */
  stage: FlowStage | null;
  /** The kernel: the only step whose confirmation makes a proof. */
  isFinal: boolean;
}

const PIPELINE_STAGES: readonly Exclude<FlowStageId, 'diagnostics'>[] = [
  'reading',
  'parsing',
  'resolution',
  'elaboration',
  'term',
  'kernel',
];

/** Reasons that only say the analysis has not told yet. */
const AWAITING_ANALYSIS: ReadonlySet<FlowStageReason> = new Set([
  'needs-analysis',
  'origin-needs-analysis',
]);

export function stageState(stage: FlowStage, analysisInterrupted = false): PipelineState {
  switch (stage.outcome) {
    case 'confirmed':
      return 'confirmed';
    case 'failed':
      return 'failed';
    case 'pending':
      return 'running';
    case 'not-applicable':
      return stage.reason === 'incomplete-proof' ? 'incomplete' : 'not-applicable';
    case 'not-observable':
      if (AWAITING_ANALYSIS.has(stage.reason)) {
        return analysisInterrupted ? 'interrupted' : 'waiting';
      }
      return 'not-observable';
  }
}

export interface PipelineInput {
  /** The stages to show: those of the flow, or those of a header failure. */
  stages: FlowStage[];
  flow: ValidationFlow | null;
  analysis: AnalysisPhase;
  /** The reader stopped the analysis of this version before it answered. */
  analysisCancelled: boolean;
}

/** Steps of the validation pipeline, in Lean's (simplified) order. Pure. */
export function buildPipeline(input: PipelineInput): PipelineStep[] {
  const interrupted = input.analysis === 'error' || input.analysisCancelled;
  const byId = new Map(input.stages.map((stage) => [stage.id, stage]));
  const steps: PipelineStep[] = [];
  for (const id of PIPELINE_STAGES) {
    const stage = byId.get(id);
    if (stage) {
      steps.push({
        id,
        state: stageState(stage, interrupted),
        reason: stage.reason,
        stage,
        isFinal: id === 'kernel',
      });
    }
  }
  const { flow } = input;
  const dependencies = ((): Pick<PipelineStep, 'state' | 'reason'> => {
    if (flow?.freshness === 'stale') {
      return { state: 'not-observable', reason: 'dependencies-stale' };
    }
    if (flow?.dependencies) {
      return flow.dependencies.shown < flow.dependencies.total
        ? { state: 'incomplete', reason: 'dependencies-truncated' }
        : { state: 'confirmed', reason: 'dependencies-analysed' };
    }
    switch (input.analysis) {
      case 'running':
        return { state: 'running', reason: 'dependencies-running' };
      case 'error':
        return { state: 'interrupted', reason: 'dependencies-failed' };
      case 'unavailable':
        return { state: 'not-observable', reason: 'dependencies-unavailable' };
      default:
        return input.analysisCancelled
          ? { state: 'interrupted', reason: 'dependencies-cancelled' }
          : { state: 'waiting', reason: 'dependencies-not-run' };
    }
  })();
  // A file Lean could not open has no declaration to analyse.
  if (!flow && input.stages.length > 0) {
    steps.push({
      id: 'dependencies',
      state: 'not-applicable',
      reason: 'dependencies-unavailable',
      stage: null,
      isFinal: false,
    });
  } else {
    steps.push({ id: 'dependencies', ...dependencies, stage: null, isFinal: false });
  }
  return steps;
}

/** Where the treatment stands: the first step that is not settled. */
export function pipelineFocus(steps: PipelineStep[]): PipelineStep | null {
  return (
    steps.find((step) => step.state === 'failed') ??
    steps.find((step) => step.state === 'running') ??
    steps.find((step) => step.state === 'interrupted') ??
    steps.find((step) => step.state === 'waiting') ??
    null
  );
}

// ── Verdict ───────────────────────────────────────────────────────────────

/**
 * - `kernel-validated`: no error, and the kernel accepted the term (the only green);
 * - `accepted-unconfirmed`: no error reported, the kernel has not answered;
 * - `reservations`: accepted, but with `sorry` or axioms beyond the standard ones;
 * - `failed`: Lean or its kernel reported an error;
 * - `in-progress`: Lean is still checking the file;
 * - `stale`: the text changed since Lean answered;
 * - `header-failed`: Lean never reached the declaration;
 * - `not-a-proof`: a definition, not a statement to prove;
 * - `unknown`: nothing was observed yet.
 */
export type CockpitVerdict =
  | 'kernel-validated'
  | 'accepted-unconfirmed'
  | 'reservations'
  | 'failed'
  | 'in-progress'
  | 'stale'
  | 'header-failed'
  | 'not-a-proof'
  | 'unknown';

export interface VerdictSummary {
  verdict: CockpitVerdict;
  /** Status reason of the validation node, when there is one. */
  statusReason: FlowStatusReason | null;
  errorCount: number | null;
  warningCount: number | null;
  /** Transitive axioms; null until the dependencies were analysed. */
  axioms: FlowAxiom[] | null;
  validationNodeId: string | null;
}

export function validationNodeOf(flow: ValidationFlow): ValidationNode | null {
  return (flow.nodes.find((node) => node.kind === 'validation') as ValidationNode) ?? null;
}

export function verdictOf(
  flow: ValidationFlow | null,
  options: { headerFailed?: boolean } = {},
): VerdictSummary {
  const empty: VerdictSummary = {
    verdict: options.headerFailed ? 'header-failed' : 'unknown',
    statusReason: null,
    errorCount: null,
    warningCount: null,
    axioms: null,
    validationNodeId: null,
  };
  if (options.headerFailed || !flow) {
    return empty;
  }
  const node = validationNodeOf(flow);
  const summary: VerdictSummary = {
    ...empty,
    statusReason: node?.statusReason ?? null,
    errorCount: node?.errorCount ?? null,
    warningCount: node?.warningCount ?? null,
    axioms: node?.axioms ?? null,
    validationNodeId: node?.id ?? null,
  };
  const kernel = flow.stages.find((stage) => stage.id === 'kernel');
  const failed = flow.stages.some((stage) => stage.outcome === 'failed');
  const verdict = ((): CockpitVerdict => {
    if (flow.freshness === 'stale') return 'stale';
    if (flow.declaration.keyword && !isProvableDeclaration(flow.declaration)) return 'not-a-proof';
    if (node?.status === 'error' || failed) return 'failed';
    if (flow.elaboration === 'in-progress' || node?.status === 'in-progress') return 'in-progress';
    if (node?.status === 'warning' || kernel?.reason === 'incomplete-proof') return 'reservations';
    if (node?.status === 'validated' && kernel?.outcome === 'confirmed') return 'kernel-validated';
    if (node?.status === 'validated' || node?.status === 'unverified') {
      return 'accepted-unconfirmed';
    }
    return 'unknown';
  })();
  return { ...summary, verdict };
}

// ── Goals ─────────────────────────────────────────────────────────────────

export interface GoalPoint {
  stepId: string;
  label: string;
  keyword: string;
  /** Zero-based line of the tactic. */
  line: number | null;
  range: DocumentRange | null;
  /** Goals Lean reported just before and just after the tactic; null if unobserved. */
  before: number | null;
  after: number | null;
  /** Goals this step produced, as the map links them. */
  produced: string[];
  status: FlowStatus;
  effect: FlowStepEffect;
  /** Nested in a structuring tactic (`first`, `case`…). */
  nested: boolean;
}

export type GoalLifecycleCounts = Record<FlowGoalLifecycle, string[]>;

export type GoalEvolutionGap = 'no-flow' | 'term-proof' | 'goals-unavailable' | 'no-steps';

export interface GoalEvolution {
  /** Null when there is a series to draw. */
  gap: GoalEvolutionGap | null;
  points: GoalPoint[];
  /** Goals of the statement, before any tactic. */
  initial: string[];
  /** Goals that appeared after a tactic. */
  created: string[];
  lifecycles: GoalLifecycleCounts;
  /** Steps that left more goals than they found: the proof branches there. */
  branchings: string[];
  /** Largest number of goals Lean reported at one point. */
  peak: number | null;
  /** Steps whose goals Lean did not report. */
  unobservedSteps: string[];
}

const LIFECYCLES: readonly FlowGoalLifecycle[] = [
  'transformed',
  'closed',
  'open',
  'admitted',
  'abandoned',
  'unobserved',
];

const byPosition = (a: ProofStepNode, b: ProofStepNode) => {
  const x = a.range?.start;
  const y = b.range?.start;
  if (!x || !y) return 0;
  return x.line - y.line || x.character - y.character;
};

/**
 * Goals before and after each tactic, in the order of the text. These are the
 * counts Lean's `getInteractiveGoals` gave at both ends of each tactic: Lean keeps
 * no history of the run, so the series follows the text, not the clock.
 */
export function goalEvolution(flow: ValidationFlow | null): GoalEvolution {
  const empty = (gap: GoalEvolutionGap): GoalEvolution => ({
    gap,
    points: [],
    initial: [],
    created: [],
    lifecycles: Object.fromEntries(
      LIFECYCLES.map((x) => [x, []]),
    ) as unknown as GoalLifecycleCounts,
    branchings: [],
    peak: null,
    unobservedSteps: [],
  });
  if (!flow) {
    return empty('no-flow');
  }
  const goals = flow.nodes.filter((node): node is ProofGoalNode => node.kind === 'goal');
  const steps = flow.nodes
    .filter((node): node is ProofStepNode => node.kind === 'step')
    .sort(byPosition);
  const result = empty('no-steps');
  for (const goal of goals) {
    (goal.isInitial ? result.initial : result.created).push(goal.id);
    result.lifecycles[goal.lifecycle].push(goal.id);
  }
  const produced = new Map<string, string[]>();
  for (const edge of flow.edges) {
    if (edge.kind === 'proof' && edge.relation === 'produces') {
      produced.set(edge.from, [...(produced.get(edge.from) ?? []), edge.to]);
    }
  }
  result.points = steps.map((step) => ({
    stepId: step.id,
    label: step.label,
    keyword: step.keyword,
    line: step.range?.start.line ?? null,
    range: step.range,
    before: step.goalsBefore,
    after: step.goalsAfter,
    produced: produced.get(step.id) ?? [],
    status: step.status,
    effect: step.effect,
    nested: step.enclosing.length > 0,
  }));
  result.branchings = result.points
    .filter(
      (point) =>
        point.produced.length >= 2 ||
        (point.before !== null && point.after !== null && point.after > point.before),
    )
    .map((point) => point.stepId);
  result.unobservedSteps = result.points
    .filter((point) => point.before === null || point.after === null)
    .map((point) => point.stepId);
  const counts = result.points.flatMap((point) =>
    [point.before, point.after].filter((value): value is number => value !== null),
  );
  result.peak = counts.length > 0 ? Math.max(...counts) : null;
  const root = flow.nodes.find((node) => node.id === flow.rootNodeId);
  if (result.points.length > 0) {
    result.gap = counts.length === 0 ? 'goals-unavailable' : null;
  } else if (root?.kind === 'theorem' && root.proofStyle === 'term') {
    result.gap = 'term-proof';
  } else if (flow.limitations.includes('goals-unavailable')) {
    result.gap = 'goals-unavailable';
  }
  return result;
}

// ── Tactics ───────────────────────────────────────────────────────────────

export interface TacticGroup {
  keyword: string;
  stepIds: string[];
  failed: string[];
  admitted: string[];
}

export type TacticOutcome = 'succeeded' | 'failed' | 'admitted' | 'warning' | 'unverified';

export interface TacticStatistics {
  total: number;
  /** By tactic, the most used first. */
  byKeyword: TacticGroup[];
  byOutcome: Record<TacticOutcome, string[]>;
  byEffect: Record<FlowStepEffect, string[]>;
}

const outcomeOf = (step: ProofStepNode): TacticOutcome =>
  step.status === 'error'
    ? 'failed'
    : step.statusReason === 'uses-sorry'
      ? 'admitted'
      : step.status === 'warning'
        ? 'warning'
        : step.status === 'validated' || step.status === 'in-progress'
          ? 'succeeded'
          : 'unverified';

/** What the tactics of the proof did, as Lean reported it. Counts, not difficulty. */
export function tacticStatistics(flow: ValidationFlow | null): TacticStatistics {
  const steps = (flow?.nodes ?? []).filter((node): node is ProofStepNode => node.kind === 'step');
  const groups = new Map<string, TacticGroup>();
  const byOutcome: TacticStatistics['byOutcome'] = {
    succeeded: [],
    failed: [],
    admitted: [],
    warning: [],
    unverified: [],
  };
  const byEffect: TacticStatistics['byEffect'] = {
    transforms: [],
    closes: [],
    'no-change': [],
    unobserved: [],
  };
  for (const step of steps) {
    const group = groups.get(step.keyword) ?? {
      keyword: step.keyword,
      stepIds: [],
      failed: [],
      admitted: [],
    };
    group.stepIds.push(step.id);
    const outcome = outcomeOf(step);
    if (outcome === 'failed') group.failed.push(step.id);
    if (outcome === 'admitted') group.admitted.push(step.id);
    groups.set(step.keyword, group);
    byOutcome[outcome].push(step.id);
    byEffect[step.effect].push(step.id);
  }
  return {
    total: steps.length,
    byKeyword: Array.from(groups.values()).sort(
      (a, b) => b.stepIds.length - a.stepIds.length || a.keyword.localeCompare(b.keyword),
    ),
    byOutcome,
    byEffect,
  };
}

// ── Dependencies ──────────────────────────────────────────────────────────

export interface DependencyItem {
  nodeId: string;
  name: string;
  constantKind: LeanConstantKind;
  /** Null for a constant of the analysed file. */
  moduleName: string | null;
  inStatement: boolean;
  inProof: boolean;
  /** Null when Lean did not determine it in time. */
  usesSorry: boolean | null;
  status: FlowStatus;
  range: DocumentRange | null;
}

export interface DependencyOverview {
  /** False until the analysis of this version answered. */
  analysed: boolean;
  /** Constants Lean reports as used, and how many the map holds. */
  total: number | null;
  shown: number | null;
  /** Direct dependencies: the constants the term of the declaration names. */
  direct: DependencyItem[];
  /** Transitive facts Lean gives: the axioms reached, no list of constants. */
  axioms: FlowAxiom[] | null;
  withSorry: string[];
  sorryUnknown: string[];
  local: string[];
  byKind: Array<{ kind: LeanConstantKind; nodeIds: string[] }>;
  /** Library or module, with its constants, the largest first. */
  byModule: Array<{ module: string | null; nodeIds: string[] }>;
}

export function dependencyOverview(flow: ValidationFlow | null): DependencyOverview {
  const direct: DependencyItem[] = [];
  for (const node of flow?.nodes ?? []) {
    if ((node.kind === 'theorem' || node.kind === 'definition') && node.dependency) {
      direct.push({
        nodeId: node.id,
        name: node.label,
        constantKind: node.dependency.constantKind,
        moduleName: node.dependency.moduleName,
        inStatement: node.dependency.inStatement,
        inProof: node.dependency.inProof,
        usesSorry: node.dependency.usesSorry,
        status: node.status,
        range: node.range,
      });
    }
  }
  const group = <K>(key: (item: DependencyItem) => K) => {
    const map = new Map<K, string[]>();
    for (const item of direct) {
      map.set(key(item), [...(map.get(key(item)) ?? []), item.nodeId]);
    }
    return Array.from(map).sort(([, a], [, b]) => b.length - a.length);
  };
  return {
    analysed: Boolean(flow?.dependencies),
    total: flow?.dependencies?.total ?? null,
    shown: flow?.dependencies?.shown ?? null,
    direct,
    axioms: flow ? (validationNodeOf(flow)?.axioms ?? null) : null,
    withSorry: direct.filter((item) => item.usesSorry === true).map((item) => item.nodeId),
    sorryUnknown: direct.filter((item) => item.usesSorry === null).map((item) => item.nodeId),
    local: direct.filter((item) => item.moduleName === null).map((item) => item.nodeId),
    byKind: group((item) => item.constantKind).map(([kind, nodeIds]) => ({ kind, nodeIds })),
    byModule: group((item) => item.moduleName).map(([module, nodeIds]) => ({ module, nodeIds })),
  };
}

// ── Project and file ──────────────────────────────────────────────────────

/** What a figure is counted on. Figures of different scopes are never added. */
export type IndicatorScope = 'project' | 'file' | 'declaration';

/**
 * - `available`: counted on an answer of Lean for the current text;
 * - `stale`: counted on an answer for an earlier text;
 * - `not-analysed`: the map that holds it was not asked for;
 * - `unavailable`: no map of the application holds it.
 */
export type IndicatorState = 'available' | 'stale' | 'not-analysed' | 'unavailable';

export type IndicatorId =
  | 'files'
  | 'declarations'
  | 'theorems'
  | 'validated'
  | 'failed'
  | 'reservations'
  | 'unconfirmed'
  | 'dependencies'
  | 'sorry-or-axioms';

export interface IndicatorItem {
  id: string;
  label: string;
  status: FlowStatus | null;
  /** What opening it leads to, when it leads somewhere. */
  target: GraphTarget | null;
}

export interface Indicator {
  id: IndicatorId;
  scope: IndicatorScope;
  state: IndicatorState;
  value: number | null;
  /** For "value out of total", on the same scope. */
  total: number | null;
  /** The elements counted, so that the figure can be opened. */
  items: IndicatorItem[];
}

export interface SummaryInput {
  relativePath: string | null;
  /** Outline of the open file (Lean's document symbols). */
  declarations: DocumentDeclaration[] | null;
  projectGraph: ProjectGraph | null;
  fileGraph: ProjectGraph | null;
  flow: ValidationFlow | null;
}

const SORRY_OR_AXIOM_REASONS: ReadonlySet<FlowStatusReason> = new Set([
  'uses-sorry',
  'sorry-in-dependency',
  'non-standard-axiom',
  'non-standard-axioms',
]);

const stateOf = (graph: ProjectGraph | ValidationFlow | null): IndicatorState =>
  !graph ? 'not-analysed' : graph.freshness === 'stale' ? 'stale' : 'available';

/** The synthetic indicators of the cockpit, each on its own scope. Pure. */
export function projectSummary(input: SummaryInput): Indicator[] {
  const { projectGraph, fileGraph, flow } = input;
  const indicator = (
    id: IndicatorId,
    scope: IndicatorScope,
    state: IndicatorState,
    items: IndicatorItem[] | null,
    total: number | null = null,
  ): Indicator => ({
    id,
    scope,
    state,
    value: items && state !== 'not-analysed' && state !== 'unavailable' ? items.length : null,
    total: state === 'not-analysed' || state === 'unavailable' ? null : total,
    items: items ?? [],
  });

  const files = projectGraph?.nodes.filter((node) => node.kind === 'file') ?? null;
  const filesShown = projectGraph?.coverage?.find((entry) => entry.id === 'files-shown');
  const outline = input.declarations;
  const fileItems = (graph: ProjectGraph) =>
    graph.nodes.filter(
      (node) =>
        (node.kind === 'theorem' || node.kind === 'definition') &&
        node.filePath === input.relativePath,
    );
  const declarationsOnMap = fileGraph ? fileItems(fileGraph) : null;
  const theoremsOnMap = declarationsOnMap?.filter((node) => node.kind === 'theorem') ?? null;
  const itemOf = (node: { id: string; label: string; status: FlowStatus }): IndicatorItem => ({
    id: node.id,
    label: node.label,
    status: node.status,
    target: fileGraph?.targets[node.id] ?? null,
  });
  const theoremsWith = (
    keep: (node: { status: FlowStatus; statusReason: FlowStatusReason }) => boolean,
  ) => (theoremsOnMap ? theoremsOnMap.filter(keep).map(itemOf) : null);
  const fileState = stateOf(fileGraph);
  const theoremTotal = theoremsOnMap?.length ?? null;

  return [
    indicator(
      'files',
      'project',
      stateOf(projectGraph),
      files?.map((node) => ({
        id: node.id,
        label: node.label,
        status: node.status,
        target: projectGraph?.targets[node.id] ?? null,
      })) ?? null,
      filesShown?.total ?? null,
    ),
    indicator(
      'declarations',
      'file',
      outline ? 'available' : input.relativePath ? 'not-analysed' : 'unavailable',
      outline?.map((declaration, index) => ({
        id: `outline:${index}`,
        label: declaration.name,
        status: null,
        target: input.relativePath
          ? {
              relativePath: input.relativePath,
              declaration: {
                name: declaration.name,
                occurrence: outline
                  .slice(0, index)
                  .filter((other) => other.name === declaration.name).length,
              },
            }
          : null,
      })) ?? null,
    ),
    indicator(
      'theorems',
      'file',
      outline ? 'available' : input.relativePath ? 'not-analysed' : 'unavailable',
      outline
        ? outline.flatMap((declaration, index) =>
            isProvableDeclaration(declaration)
              ? [
                  {
                    id: `outline:${index}`,
                    label: declaration.name,
                    status: null,
                    target: input.relativePath
                      ? {
                          relativePath: input.relativePath,
                          declaration: {
                            name: declaration.name,
                            occurrence: outline
                              .slice(0, index)
                              .filter((other) => other.name === declaration.name).length,
                          },
                        }
                      : null,
                  },
                ]
              : [],
          )
        : null,
      outline?.length ?? null,
    ),
    indicator(
      'validated',
      'file',
      fileState,
      theoremsWith((n) => n.status === 'validated'),
      theoremTotal,
    ),
    indicator(
      'failed',
      'file',
      fileState,
      theoremsWith((n) => n.status === 'error'),
      theoremTotal,
    ),
    indicator(
      'reservations',
      'file',
      fileState,
      theoremsWith((n) => n.status === 'warning'),
      theoremTotal,
    ),
    indicator(
      'unconfirmed',
      'file',
      fileState,
      theoremsWith((n) => n.status === 'unverified' || n.status === 'in-progress'),
      theoremTotal,
    ),
    indicator(
      'sorry-or-axioms',
      'file',
      fileState,
      declarationsOnMap
        ? declarationsOnMap
            .filter((node) => SORRY_OR_AXIOM_REASONS.has(node.statusReason))
            .map(itemOf)
        : null,
      declarationsOnMap?.length ?? null,
    ),
    indicator(
      'dependencies',
      'declaration',
      flow?.dependencies ? stateOf(flow) : flow ? 'not-analysed' : 'unavailable',
      flow?.dependencies
        ? dependencyOverview(flow).direct.map((item) => ({
            id: item.nodeId,
            label: item.name,
            status: item.status,
            target: null,
          }))
        : null,
      flow?.dependencies?.total ?? null,
    ),
  ];
}

// ── Chronology ────────────────────────────────────────────────────────────

export type AnalysisEventKind =
  | 'sync-started'
  | 'elaborating'
  | 'flow-received'
  | 'analysis-started'
  | 'analysis-finished'
  | 'analysis-cancelled'
  | 'analysis-failed'
  | 'error-reported'
  | 'kernel-answered'
  | 'text-changed';

/**
 * - `observed`: the application saw it happen, at the time given;
 * - `reconstructed`: read from a final answer of Lean, at the time of that answer.
 */
export type EventOrigin = 'observed' | 'reconstructed';

export interface AnalysisEvent {
  id: string;
  kind: AnalysisEventKind;
  origin: EventOrigin;
  /** ISO time; null when nothing tells when it happened. */
  at: string | null;
  /** Version of the text the event is about. */
  documentVersion: number | null;
  /** Element of the map the event leads to. */
  nodeId: string | null;
  stageId: FlowStageId | null;
  detail: string | null;
  /**
   * Run of the application that saw the event. Events of an earlier run come from
   * the saved journal: their document versions belong to that run, not to this one.
   */
  session?: string | null;
}

/** Bound on a journal: old entries go first. */
export const MAX_JOURNAL_EVENTS = 200;

/** Adds an observed event, skipping a repeat of the last one. Pure. */
export function appendEvent(
  journal: readonly AnalysisEvent[],
  event: AnalysisEvent,
): AnalysisEvent[] {
  const last = journal[journal.length - 1];
  if (
    last &&
    last.kind === event.kind &&
    last.documentVersion === event.documentVersion &&
    last.detail === event.detail
  ) {
    return journal as AnalysisEvent[];
  }
  const next = [...journal, event];
  return next.length > MAX_JOURNAL_EVENTS ? next.slice(next.length - MAX_JOURNAL_EVENTS) : next;
}

/**
 * What a final answer of Lean says happened, dated at that answer: errors
 * located in the declaration and the kernel's verdict. Not a recording of the run.
 */
export function reconstructedEvents(
  flow: ValidationFlow | null,
  /**
   * When the answer carrying the kernel's verdict was seen to arrive. Lean does
   * not date the verdict itself: without that time, the event stays undated.
   */
  answeredAt: string | null = null,
): AnalysisEvent[] {
  if (!flow || flow.freshness === 'stale') {
    return [];
  }
  const events: AnalysisEvent[] = [];
  const errors = flow.diagnostics.filter((diagnostic) => diagnostic.severity === 'error');
  errors.forEach((diagnostic, index) => {
    const node = flow.nodes.find((candidate) => candidate.diagnosticIds.includes(diagnostic.id));
    events.push({
      id: `reconstructed:error:${flow.documentVersion}:${index}`,
      kind: 'error-reported',
      origin: 'reconstructed',
      at: diagnostic.receivedAt ?? flow.capturedAt,
      documentVersion: flow.documentVersion,
      nodeId: node?.id ?? null,
      stageId: null,
      detail: diagnostic.message.split('\n')[0] ?? null,
    });
  });
  const kernel = flow.stages.find((stage) => stage.id === 'kernel');
  if (kernel && (kernel.outcome === 'confirmed' || kernel.outcome === 'failed')) {
    events.push({
      id: `reconstructed:kernel:${flow.documentVersion}`,
      kind: 'kernel-answered',
      origin: 'reconstructed',
      at: answeredAt,
      documentVersion: flow.documentVersion,
      nodeId: validationNodeOf(flow)?.id ?? null,
      stageId: 'kernel',
      detail: kernel.outcome,
    });
  }
  return events;
}

/** The event was seen by this run of the application (or by an unknown one). */
export const inSession = (event: AnalysisEvent, session: string | null | undefined): boolean =>
  session === undefined || session === null || (event.session ?? null) === session;

/** Observed and reconstructed events, oldest first; undated ones last. Pure. */
export function chronology(
  observed: readonly AnalysisEvent[],
  flow: ValidationFlow | null,
  /** This run: only its events can describe the version Lean holds now. */
  session?: string | null,
): AnalysisEvent[] {
  const answer = flow
    ? [...observed]
        .reverse()
        .find(
          (event) =>
            inSession(event, session) &&
            event.kind === 'flow-received' &&
            event.detail === 'dependencies' &&
            event.documentVersion === flow.documentVersion,
        )
    : undefined;
  const reconstructed = reconstructedEvents(flow, answer?.at ?? null).map((event) =>
    session ? { ...event, session } : event,
  );
  const all = [...observed, ...reconstructed];
  return all
    .map((event, index) => ({ event, index }))
    .sort((a, b) => {
      if (a.event.at === null || b.event.at === null) {
        return a.event.at === b.event.at ? a.index - b.index : a.event.at === null ? 1 : -1;
      }
      return a.event.at.localeCompare(b.event.at) || a.index - b.index;
    })
    .map(({ event }) => event);
}

export interface SessionGroup {
  session: string | null;
  /** The events were seen by this run of the application. */
  current: boolean;
  events: AnalysisEvent[];
}

/**
 * Splits a chronology into runs of the application, earlier runs first, so that an
 * event of an earlier run is never read as part of what Lean is doing now. Pure.
 */
export function sessionGroups(
  events: readonly AnalysisEvent[],
  session: string | null,
): SessionGroup[] {
  const groups: SessionGroup[] = [];
  for (const event of events) {
    const id = event.session ?? null;
    const current = session === null || id === null || id === session;
    const key = current ? session : id;
    let group = groups.find((candidate) => candidate.session === key);
    if (!group) {
      group = { session: key, current, events: [] };
      groups.push(group);
    }
    group.events.push(event);
  }
  return groups.sort((a, b) => Number(a.current) - Number(b.current));
}

/** What is kept of the journals between two runs of the application. */
export const STORED_JOURNAL_LIMITS = { declarations: 40, events: 100 } as const;

export interface StoredJournal {
  /** The declaration followed (project, file, name, occurrence). */
  key: string;
  updatedAt: string;
  events: AnalysisEvent[];
}

const EVENT_KINDS: readonly AnalysisEventKind[] = [
  'sync-started',
  'elaborating',
  'flow-received',
  'analysis-started',
  'analysis-finished',
  'analysis-cancelled',
  'analysis-failed',
  'error-reported',
  'kernel-answered',
  'text-changed',
];

const isEvent = (value: unknown): value is AnalysisEvent => {
  if (!value || typeof value !== 'object') return false;
  const event = value as Record<string, unknown>;
  const nullableString = (field: unknown) => field === null || typeof field === 'string';
  return (
    typeof event.id === 'string' &&
    EVENT_KINDS.includes(event.kind as AnalysisEventKind) &&
    (event.origin === 'observed' || event.origin === 'reconstructed') &&
    nullableString(event.at) &&
    (event.at === null || !Number.isNaN(Date.parse(event.at as string))) &&
    (event.documentVersion === null || Number.isInteger(event.documentVersion)) &&
    nullableString(event.nodeId) &&
    nullableString(event.stageId) &&
    nullableString(event.detail) &&
    (event.session === undefined || nullableString(event.session))
  );
};

/** Reads saved journals, dropping anything that is not a well-formed event. Pure. */
export function parseStoredJournals(raw: string | null): StoredJournal[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const entries = (data as { version?: unknown; journals?: unknown })?.journals;
  if ((data as { version?: unknown })?.version !== 1 || !Array.isArray(entries)) return [];
  const journals: StoredJournal[] = [];
  for (const entry of entries) {
    const { key, updatedAt, events } = (entry ?? {}) as Record<string, unknown>;
    if (typeof key !== 'string' || typeof updatedAt !== 'string' || !Array.isArray(events)) {
      continue;
    }
    // Only observed events are kept: reconstructed ones are read again from Lean.
    const valid = events.filter(isEvent).filter((event) => event.origin === 'observed');
    if (valid.length > 0) {
      journals.push({
        key,
        updatedAt,
        events: valid.slice(-STORED_JOURNAL_LIMITS.events),
      });
    }
  }
  return journals.slice(0, STORED_JOURNAL_LIMITS.declarations);
}

/** Saves journals, the most recently updated first, within the limits. Pure. */
export function serializeJournals(journals: readonly StoredJournal[]): string {
  const kept = [...journals]
    .filter((journal) => journal.events.length > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, STORED_JOURNAL_LIMITS.declarations)
    .map((journal) => ({
      key: journal.key,
      updatedAt: journal.updatedAt,
      events: journal.events
        .filter((event) => event.origin === 'observed')
        .slice(-STORED_JOURNAL_LIMITS.events),
    }));
  return JSON.stringify({ version: 1, journals: kept });
}
