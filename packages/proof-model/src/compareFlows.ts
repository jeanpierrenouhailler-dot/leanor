import type {
  FlowNode,
  FlowOutcome,
  FlowStageId,
  FlowStatus,
  ProofGoalNode,
  ValidationFlow,
  ValidationNode,
} from './validationFlow';

/** Versions of one declaration kept to be compared. */
const MAX_VERSIONS = 8;

const rootOf = (flow: ValidationFlow) => flow.nodes.find((node) => node.id === flow.rootNodeId);
const verdictOf = (flow: ValidationFlow) =>
  flow.nodes.find((node): node is ValidationNode => node.kind === 'validation');
const dependenciesOf = (flow: ValidationFlow) =>
  flow.nodes.filter((node) => 'dependency' in node && node.dependency !== undefined);

/** Same text and same verdict: nothing a reader would compare. */
export const isSameVersion = (a: ValidationFlow, b: ValidationFlow): boolean =>
  rootOf(a)?.code === rootOf(b)?.code &&
  rootOf(a)?.status === rootOf(b)?.status &&
  rootOf(a)?.statusReason === rootOf(b)?.statusReason;

/**
 * Adds a version Lean has finished with. Returns the same list when there is nothing
 * new, so that it can be called at each render.
 */
export function recordVersion(
  versions: readonly ValidationFlow[],
  flow: ValidationFlow,
): readonly ValidationFlow[] {
  const last = versions.at(-1);
  if (last === flow || flow.freshness !== 'current' || flow.elaboration !== 'complete') {
    return versions;
  }
  if (last && rootOf(last)?.code === rootOf(flow)?.code) {
    if (last.dependencies && !flow.dependencies && rootOf(flow)?.status === 'validated') {
      // Read again without analysis: the analysed version says more, never less.
      return versions;
    }
    if (isSameVersion(last, flow)) {
      return [...versions.slice(0, -1), flow];
    }
    if (flow.dependencies && !last.dependencies && last.documentVersion === flow.documentVersion) {
      // The analysis revised the verdict of this very version.
      return [...versions.slice(0, -1), flow];
    }
  }
  return [...versions, flow].slice(-MAX_VERSIONS);
}

/** Earlier versions worth comparing with the displayed one, most recent first. */
export function earlierVersions(
  versions: readonly ValidationFlow[],
  flow: ValidationFlow,
): ValidationFlow[] {
  const code = rootOf(flow)?.code;
  return versions
    .filter((version, index) =>
      index === versions.length - 1 ? rootOf(version)?.code !== code : version !== flow,
    )
    .reverse();
}

export interface FlowChange {
  kind: 'added' | 'removed' | 'status';
  label: string;
  /** Element of the newer version, when it still exists. */
  nodeId: string | null;
  before: FlowStatus | null;
  after: FlowStatus | null;
}
export interface FlowChanges {
  changes: FlowChange[];
  unchanged: number;
}

export interface FlowComparison {
  status: { before: FlowStatus; after: FlowStatus };
  /** Null when Lean did not give both statements. */
  statementChanged: boolean | null;
  /** The text of both versions, line by line. */
  code: { kind: 'same' | 'added' | 'removed'; text: string }[];
  stages: { id: FlowStageId; before: FlowOutcome; after: FlowOutcome }[];
  steps: FlowChanges;
  goals: FlowChanges;
  /** Null unless both versions were analysed: an absence would prove nothing. */
  dependencies: FlowChanges | null;
  axioms: FlowChanges | null;
}

type Aligned<T> = { before: T | null; after: T | null };

/** Longest common subsequence: the order is kept, nothing is paired by guess. */
function align<T>(before: T[], after: T[], keyOf: (item: T) => string): Aligned<T>[] {
  const a = before.map(keyOf);
  const b = after.map(keyOf);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start += 1;
  }
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA -= 1;
    endB -= 1;
  }
  const rows = endA - start;
  const columns = endB - start;
  const lengths = Array.from({ length: rows + 1 }, () => new Uint32Array(columns + 1));
  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = columns - 1; j >= 0; j -= 1) {
      lengths[i]![j] =
        a[start + i] === b[start + j]
          ? lengths[i + 1]![j + 1]! + 1
          : Math.max(lengths[i + 1]![j]!, lengths[i]![j + 1]!);
    }
  }
  const result: Aligned<T>[] = [];
  const same = (i: number, j: number) => result.push({ before: before[i]!, after: after[j]! });
  for (let i = 0; i < start; i += 1) {
    same(i, i);
  }
  let i = 0;
  let j = 0;
  while (i < rows || j < columns) {
    if (i < rows && j < columns && a[start + i] === b[start + j]) {
      same(start + i, start + j);
      i += 1;
      j += 1;
    } else if (j >= columns || (i < rows && lengths[i + 1]![j]! >= lengths[i]![j + 1]!)) {
      result.push({ before: before[start + i]!, after: null });
      i += 1;
    } else {
      result.push({ before: null, after: after[start + j]! });
      j += 1;
    }
  }
  for (let k = 0; endA + k < a.length; k += 1) {
    same(endA + k, endB + k);
  }
  return result;
}

interface Item {
  key: string;
  label: string;
  nodeId: string | null;
  status: FlowStatus | null;
}

function changesOf(before: Item[], after: Item[]): FlowChanges {
  const changes: FlowChange[] = [];
  let unchanged = 0;
  for (const pair of align(before, after, (item) => item.key)) {
    if (pair.before && pair.after && pair.before.status === pair.after.status) {
      unchanged += 1;
      continue;
    }
    changes.push({
      kind: !pair.before ? 'added' : !pair.after ? 'removed' : 'status',
      label: (pair.after ?? pair.before)!.label,
      nodeId: pair.after?.nodeId ?? null,
      before: pair.before?.status ?? null,
      after: pair.after?.status ?? null,
    });
  }
  return { changes, unchanged };
}

const itemOf = (node: FlowNode, key = node.label, label = node.label): Item => ({
  key,
  label,
  nodeId: node.id,
  status: node.status,
});
/** Goal identifiers of Lean differ at each run: only what the goal says is compared. */
const goalItem = (goal: ProofGoalNode): Item =>
  itemOf(
    goal,
    JSON.stringify([
      goal.targetText,
      goal.hypotheses.map((h) => [h.names.join(' '), h.typeText, h.valueText]),
    ]),
    `⊢ ${goal.targetText}`,
  );
const byKey = (a: Item, b: Item) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * Differences between two versions, computed by the app from what Lean reported for
 * each of them. Says nothing about which one is right: each keeps its own verdict.
 */
export function compareFlows(before: ValidationFlow, after: ValidationFlow): FlowComparison {
  const items = (flow: ValidationFlow) => ({
    steps: flow.nodes.filter((node) => node.kind === 'step').map((node) => itemOf(node)),
    goals: flow.nodes.filter((node): node is ProofGoalNode => node.kind === 'goal').map(goalItem),
    dependencies: dependenciesOf(flow)
      .map((node) => itemOf(node))
      .sort(byKey),
    axioms: (verdictOf(flow)?.axioms ?? [])
      .map(({ name }): Item => ({ key: name, label: name, nodeId: null, status: null }))
      .sort(byKey),
  });
  const [a, b] = [items(before), items(after)];
  // A list cut at its display limit proves no absence either.
  const complete = (flow: ValidationFlow) =>
    flow.dependencies !== undefined && flow.dependencies.shown === flow.dependencies.total;
  const analysed = complete(before) && complete(after);
  const [rootA, rootB] = [rootOf(before), rootOf(after)];
  const signature = (node: FlowNode | undefined) =>
    node && 'signatureText' in node ? node.signatureText : null;
  const [statementA, statementB] = [signature(rootA), signature(rootB)];
  const lines = (node: FlowNode | undefined) => (node?.code ?? '').split('\n');
  return {
    status: { before: rootA?.status ?? 'unverified', after: rootB?.status ?? 'unverified' },
    statementChanged: statementA === null || statementB === null ? null : statementA !== statementB,
    code: align(lines(rootA), lines(rootB), (line) => line).map((pair) => ({
      kind: pair.before === null ? 'added' : pair.after === null ? 'removed' : 'same',
      text: (pair.after ?? pair.before)!,
    })),
    stages: after.stages.flatMap((stage) => {
      const previous = before.stages.find((item) => item.id === stage.id);
      return previous && previous.outcome !== stage.outcome
        ? [{ id: stage.id, before: previous.outcome, after: stage.outcome }]
        : [];
    }),
    steps: changesOf(a.steps, b.steps),
    goals: changesOf(a.goals, b.goals),
    dependencies: analysed ? changesOf(a.dependencies, b.dependencies) : null,
    axioms: analysed ? changesOf(a.axioms, b.axioms) : null,
  };
}
