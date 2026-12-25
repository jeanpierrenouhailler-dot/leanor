import type { DocumentRange } from './types';
import {
  mentionsSkipKernel,
  type AnalysisEnvironment,
  type KernelScope,
} from './analysisEnvironment';
import { sliceDocumentRange } from './buildValidationFlow';
import type {
  DependencyEdge,
  DependencyEdgeRelation,
  FlowElementBase,
  FlowNode,
  FlowNodeBase,
  FlowRule,
  FlowUsage,
  FlowLimitation,
  LeanConstantKind,
  ValidationFlow,
} from './validationFlow';
import {
  analysedStages,
  kernelResult,
  termResult,
  type CommandObservation,
  type KernelObservation,
  type TermObservation,
} from './validationStages';

/** One constant used by the analysed declaration, as read in Lean's environment. */
export interface ObservedDependency extends FlowUsage {
  name: string;
  kind: LeanConstantKind;
  /** Null for a constant declared in the analysed file. */
  module: string | null;
  usesSorry: boolean | null;
  /** The kernel refuses it, or something of the file it relies on. */
  refused: boolean;
  /** Only for constants of the analysed file. */
  range: DocumentRange | null;
  signature: string | null;
}

export interface DependencyObservation {
  leanVersion: string;
  /** Name of the constant, as Lean spells it. */
  name: string;
  kind: LeanConstantKind;
  /** False for constants without a body, such as axioms. */
  hasValue: boolean;
  /** The statement or the proof itself contains a `sorry`. */
  incomplete: boolean;
  kernel: KernelObservation;
  axioms: string[];
  /** Number of constants before the list was cut. */
  dependencyCount: number;
  dependencies: ObservedDependency[];
  capturedAt: string;
  /** How far the kernel check reached for imported constants; absent from older runs. */
  kernelScope?: KernelScope | null;
  /** What the run shares with the Lean session; absent from older runs. */
  environment?: AnalysisEnvironment;
}

/**
 * The observation as it may be presented. The kernel's acceptance only stands
 * when the run had the session's Lean and options: otherwise it is undecided. A
 * refusal stands: the term really fails for this Lean.
 */
export function trustedObservation(observation: DependencyObservation): DependencyObservation {
  const { environment, kernel } = observation;
  if (environment && environment.status !== 'equivalent' && kernel.verdict === 'accepted') {
    return { ...observation, kernel: { verdict: 'unknown' } };
  }
  return observation;
}

/** Limitations the run itself brings, whatever the declaration. */
export function analysisLimitations(
  environment: AnalysisEnvironment | undefined,
  scope: KernelScope | null | undefined,
): FlowLimitation[] {
  const out: FlowLimitation[] = [];
  if (
    environment?.differences.some((d) => d === 'project-config-changed' || d === 'sources-changed')
  ) {
    out.push('project-changed-since-open');
  }
  if (environment?.status === 'different') {
    out.push('environment-not-equivalent');
  } else if (environment?.status === 'unknown') {
    out.push('environment-unknown');
  }
  if (environment?.kernelSkippedByLake) {
    out.push('kernel-skipped-by-lake');
  }
  if (scope) {
    if (scope.libraryConstants > 0) {
      out.push('kernel-libraries-trusted');
    }
    if (scope.projectNotCheckedCount > 0 || scope.undecidedCount > 0) {
      out.push('kernel-imports-unchecked');
    }
  }
  return out;
}

/**
 * A declaration whose kernel check stayed undecided where the check may have been
 * turned off is not presented as accepted.
 */
export const kernelMayBeBypassed = (
  kernel: KernelObservation,
  documentText: string,
  environment: AnalysisEnvironment | undefined,
): boolean =>
  kernel.verdict === 'unknown' &&
  (mentionsSkipKernel(documentText) || environment?.kernelSkippedByLake === true);

export const SORRY_AXIOM = 'sorryAx';
export const STANDARD_AXIOMS: ReadonlySet<string> = new Set([
  'propext',
  'Classical.choice',
  'Quot.sound',
]);

type Status = Pick<FlowElementBase, 'status' | 'statusReason'>;

const termOf = (observation: DependencyObservation): TermObservation => ({
  ...observation,
  reliesOnSorry: observation.axioms.includes(SORRY_AXIOM),
});

function dependencyStatus(dependency: ObservedDependency): Status {
  if (dependency.refused) {
    return { status: 'error', statusReason: 'dependency-refused-by-kernel' };
  }
  if (dependency.usesSorry) {
    return { status: 'warning', statusReason: 'dependency-uses-sorry' };
  }
  if (dependency.kind === 'axiom') {
    return STANDARD_AXIOMS.has(dependency.name)
      ? { status: 'not-applicable', statusReason: 'not-a-proof' }
      : { status: 'warning', statusReason: 'non-standard-axiom' };
  }
  return dependency.usesSorry === null
    ? { status: 'unverified', statusReason: 'dependency-sorry-unknown' }
    : { status: 'validated', statusReason: 'accepted-dependency' };
}

/**
 * Verdict once the axioms and the answer of the kernel are known. A refusal of the
 * kernel prevails over everything but an error already reported. Otherwise only
 * acceptances are revised: an error, a local `sorry` or an unfinished elaboration
 * says the same with or without the axioms.
 */
function revisedVerdict(
  current: Status,
  observation: DependencyObservation,
  documentText: string,
): Status {
  const { axioms, kernel, name } = observation;
  if (kernel.verdict === 'refused' && current.status !== 'error') {
    return {
      status: 'error',
      statusReason: kernel.constant === name ? 'kernel-refused' : 'kernel-refused-dependency',
    };
  }
  if (
    current.status === 'validated' &&
    kernelMayBeBypassed(kernel, documentText, observation.environment)
  ) {
    return { status: 'unverified', statusReason: 'kernel-bypass-undecided' };
  }
  const neighbours =
    current.statusReason === 'prior-problems' || current.statusReason === 'adjacent-error';
  if (current.status !== 'validated' && !neighbours) {
    return current;
  }
  if (axioms.includes(SORRY_AXIOM)) {
    return { status: 'warning', statusReason: 'sorry-in-dependency' };
  }
  if (axioms.some((name) => !STANDARD_AXIOMS.has(name))) {
    return { status: 'warning', statusReason: 'non-standard-axioms' };
  }
  // A declaration that failed, was cut short or relies on a failed one would
  // depend on `sorryAx`: the problems reported around it are not its own.
  return neighbours
    ? { status: 'validated', statusReason: 'accepted-despite-neighbours' }
    : current;
}

const relationOf = (usages: FlowUsage[]): DependencyEdgeRelation => {
  const inStatement = usages.some((usage) => usage.inStatement);
  const inProof = usages.some((usage) => usage.inProof);
  return inStatement && inProof ? 'used-in-both' : inProof ? 'used-in-proof' : 'used-in-statement';
};

/**
 * Adds the constants a declaration uses and its transitive axioms to its flow.
 * Both must describe the same document version. Pure.
 */
export function attachDependencies(
  flow: ValidationFlow,
  observed: DependencyObservation,
  documentText: string,
): ValidationFlow {
  const observation = trustedObservation(observed);
  const lines = documentText.split('\n');
  const root = flow.nodes.find((node) => node.id === flow.rootNodeId)!;
  const before: Status = { status: root.status, statusReason: root.statusReason };
  const verdict = revisedVerdict(before, observation, documentText);

  const element = (
    id: string,
    label: string,
    status: Status,
    rule: FlowRule,
    direct: boolean,
  ): FlowElementBase => ({
    id,
    label,
    status: status.status,
    statusReason: status.statusReason,
    provenance: {
      category: direct ? 'lean-direct' : 'lean-computed',
      origin: direct ? 'lean-cli' : 'app-derived',
      sources: ['leanEnvironment'],
      rule,
    },
    confidence: direct ? 'formal-lean' : 'high',
    documentVersion: flow.documentVersion,
    capturedAt: observation.capturedAt,
  });
  const nodeBase = (base: FlowElementBase): FlowNodeBase => ({
    ...base,
    filePath: null,
    range: null,
    code: null,
    diagnosticIds: [],
  });

  const nodes: FlowNode[] = [];
  const edges: DependencyEdge[] = [];
  const link = (
    from: string,
    to: FlowElementBase,
    relation: DependencyEdgeRelation,
    rule: FlowRule,
  ) =>
    edges.push({
      ...element(`edge:${relation}:${from}>${to.id}`, relation, to, rule, false),
      kind: 'dependency',
      relation,
      from,
      to: to.id,
    });
  const groupStatus = (members: ObservedDependency[]): Status =>
    members.some((member) => ['warning', 'error'].includes(dependencyStatus(member).status))
      ? { status: 'warning', statusReason: 'grouping-reservation' }
      : { status: 'not-applicable', statusReason: 'grouping' };

  const addConstants = (parentId: string, members: ObservedDependency[]) => {
    for (const member of members) {
      const base = {
        ...nodeBase(
          element(
            `dependency:${member.name}`,
            member.name,
            dependencyStatus(member),
            'constant-in-term',
            true,
          ),
        ),
        filePath: member.range ? flow.relativePath : null,
        range: member.range,
        code: member.range ? sliceDocumentRange(lines, member.range) : null,
        qualifiedName: member.name,
        keyword: member.kind,
        signatureText: member.signature,
        dependency: {
          constantKind: member.kind,
          moduleName: member.module,
          inStatement: member.inStatement,
          inProof: member.inProof,
          usesSorry: member.usesSorry,
        },
      };
      const node: FlowNode =
        member.kind === 'theorem'
          ? { ...base, kind: 'theorem', proofStyle: 'unknown' }
          : { ...base, kind: 'definition' };
      nodes.push(node);
      link(parentId, node, 'groups', 'module-membership');
    }
  };

  const local = observation.dependencies.filter((dependency) => dependency.module === null);
  if (local.length > 0) {
    const file: FlowNode = {
      ...nodeBase(
        element(
          'dependencies:file',
          flow.relativePath,
          groupStatus(local),
          'constants-grouped',
          false,
        ),
      ),
      kind: 'file',
      filePath: flow.relativePath,
    };
    nodes.push(file);
    link(flow.rootNodeId, file, relationOf(local), 'constants-grouped');
    addConstants(file.id, local);
  }

  const libraries = new Map<string, Map<string, ObservedDependency[]>>();
  for (const dependency of observation.dependencies) {
    if (dependency.module !== null) {
      const library = dependency.module.split('.')[0]!;
      const modules = libraries.get(library) ?? new Map<string, ObservedDependency[]>();
      modules.set(dependency.module, [...(modules.get(dependency.module) ?? []), dependency]);
      libraries.set(library, modules);
    }
  }
  for (const [library, modules] of Array.from(libraries).sort(([a], [b]) => a.localeCompare(b))) {
    const members = Array.from(modules.values()).flat();
    const libraryNode: FlowNode = {
      ...nodeBase(
        element(
          `dependencies:library:${library}`,
          library,
          groupStatus(members),
          'constants-grouped',
          false,
        ),
      ),
      kind: 'library',
    };
    nodes.push(libraryNode);
    link(flow.rootNodeId, libraryNode, relationOf(members), 'constants-grouped');
    for (const [moduleName, constants] of Array.from(modules).sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      const moduleNode: FlowNode = {
        ...nodeBase(
          element(
            `dependencies:module:${moduleName}`,
            moduleName,
            groupStatus(constants),
            'module-membership',
            true,
          ),
        ),
        kind: 'module',
        moduleName,
      };
      nodes.push(moduleNode);
      link(libraryNode.id, moduleNode, 'groups', 'module-membership');
      addConstants(moduleNode.id, constants);
    }
  }

  // Goals and steps follow the verdict, exactly as when the flow was built.
  const revise = <T extends FlowElementBase>(item: T): T => {
    if (item.status === before.status && item.statusReason === before.statusReason) {
      const isVerdict = item.id === flow.rootNodeId || item.id === 'validation';
      const isVerdictEdge = 'to' in item && item.to === 'validation';
      if (isVerdict || isVerdictEdge) {
        return { ...item, ...verdict };
      }
    }
    if (verdict.status !== 'validated' && item.status === 'validated') {
      return { ...item, status: 'in-progress', statusReason: 'observed-state' };
    }
    if (verdict.status === 'validated' && item.statusReason === 'observed-state') {
      return { ...item, status: 'validated', statusReason: 'accepted-by-lean' };
    }
    return item;
  };

  const axiomsAreSound = observation.axioms.every((name) => STANDARD_AXIOMS.has(name));
  const limitations = new Set(flow.limitations);
  if (observation.dependencyCount > observation.dependencies.length) {
    limitations.add('dependencies-truncated');
  }
  if (observation.dependencies.some((dependency) => dependency.usesSorry === null)) {
    limitations.add('sorry-origin-unknown');
  }
  for (const limitation of analysisLimitations(observation.environment, observation.kernelScope)) {
    limitations.add(limitation);
  }

  return {
    ...flow,
    nodes: [
      ...flow.nodes.map((node) => {
        const revised = revise(node);
        if (revised.kind !== 'validation') {
          return revised;
        }
        return {
          ...revised,
          provenance: {
            ...revised.provenance,
            sources: [...revised.provenance.sources, 'leanEnvironment' as const],
            rule: 'environment-verdict' as const,
          },
          axioms: observation.axioms.map((name) => ({
            name,
            standard: STANDARD_AXIOMS.has(name),
          })),
          checks: revised.checks.map((check) =>
            check.id === 'transitive-axioms'
              ? { ...check, outcome: axiomsAreSound ? ('confirmed' as const) : ('failed' as const) }
              : check.id === 'proof-term'
                ? { ...check, outcome: termResult(termOf(observation)).outcome }
                : check.id === 'kernel'
                  ? { ...check, outcome: kernelResult(termOf(observation)).outcome }
                  : check,
          ),
        };
      }),
      ...nodes,
    ],
    edges: [...flow.edges.map(revise), ...edges],
    limitations: Array.from(limitations),
    coverage: [
      {
        id: 'dependencies-shown',
        count: observation.dependencies.length,
        total: observation.dependencyCount,
      },
      {
        id: 'dependencies-sorry-unknown',
        count: observation.dependencies.filter((dependency) => dependency.usesSorry === null)
          .length,
      },
    ],
    dependencies: {
      total: observation.dependencyCount,
      shown: observation.dependencies.length,
      leanVersion: observation.leanVersion,
    },
  };
}

/**
 * Completes a flow with the analysis of its declaration: the stages in any case,
 * the dependencies when Lean's environment holds a constant for it.
 */
export function attachAnalysis(
  flow: ValidationFlow,
  analysis: { command: CommandObservation | null; observation: DependencyObservation | null },
  documentText: string,
): ValidationFlow {
  const { command, observation } = analysis;
  return {
    ...(observation ? attachDependencies(flow, observation, documentText) : flow),
    stages: analysedStages(
      flow.stages,
      command,
      observation ? termOf(trustedObservation(observation)) : null,
    ),
  };
}

/** Groups folded at first: libraries, their modules, and a crowded file. */
export function initialCollapsedDependencies(flow: ValidationFlow): string[] {
  const isCrowded = (id: string) => flow.edges.filter((edge) => edge.from === id).length > 8;
  return flow.nodes
    .filter(
      (node) =>
        node.kind === 'library' ||
        node.kind === 'module' ||
        (node.kind === 'file' && isCrowded(node.id)),
    )
    .map((node) => node.id);
}
