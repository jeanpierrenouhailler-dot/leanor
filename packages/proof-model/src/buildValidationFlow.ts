import type {
  Diagnostic,
  DocumentDeclaration,
  DocumentPosition,
  DocumentRange,
  Goal,
} from './types';
import type {
  FlowCheck,
  FlowElaboration,
  FlowElementBase,
  FlowGoalLifecycle,
  FlowLimitation,
  FlowNode,
  FlowProvenance,
  FlowRule,
  FlowSource,
  FlowStatus,
  FlowStatusReason,
  FlowStepEffect,
  ProofEdge,
  ProofEdgeRelation,
  ProofGoalNode,
  ProofStepNode,
  ValidationFlow,
} from './validationFlow';
import { isProvableDeclaration, isSorryWarning } from './validationFlow';
import { serverStages } from './validationStages';

/** One tactic occurrence, exactly as Lean answered about it. */
export interface TacticObservation {
  keyword: string;
  range: DocumentRange;
  /** False when Lean returned no syntax range: `range` is then the keyword only. */
  rangeIsExact: boolean;
  documentation: string | null;
  /** Goals before/after the tactic; null when Lean reported no tactic state there. */
  before: Goal[] | null;
  after: Goal[] | null;
  isSorry: boolean;
}

/** One outermost `by` block and the goals Lean reports on entering it. */
export interface TacticBlockObservation {
  range: DocumentRange;
  initialGoals: Goal[] | null;
}

export interface ValidationFlowObservation {
  documentUri: string;
  relativePath: string;
  documentVersion: number;
  documentText: string;
  declaration: DocumentDeclaration;
  occurrence: number;
  /** Hover on the declaration name; null when Lean does not know the constant. */
  signatureText: string | null;
  /** Lean tokenized a `sorry` inside the declaration. */
  containsSorryToken: boolean;
  blocks: TacticBlockObservation[];
  tactics: TacticObservation[];
  /** False when the Lean RPC goal request is not usable in this session. */
  goalsAvailable: boolean;
  truncated: boolean;
  /** Every diagnostic Lean published for this document version. */
  diagnostics: Diagnostic[];
  elaboration: FlowElaboration;
  capturedAt: string;
}

export function comparePositions(a: DocumentPosition, b: DocumentPosition): number {
  return a.line - b.line || a.character - b.character;
}

export function rangeContains(outer: DocumentRange, inner: DocumentRange): boolean {
  return (
    comparePositions(outer.start, inner.start) <= 0 && comparePositions(outer.end, inner.end) >= 0
  );
}

function containsPosition(range: DocumentRange, position: DocumentPosition): boolean {
  return comparePositions(range.start, position) <= 0 && comparePositions(range.end, position) >= 0;
}

export function sliceDocumentRange(lines: string[], range: DocumentRange): string {
  if (range.start.line === range.end.line) {
    return (lines[range.start.line] ?? '').slice(range.start.character, range.end.character);
  }
  const parts = [(lines[range.start.line] ?? '').slice(range.start.character)];
  for (let line = range.start.line + 1; line < range.end.line; line += 1) {
    parts.push(lines[line] ?? '');
  }
  parts.push((lines[range.end.line] ?? '').slice(0, range.end.character));
  return parts.join('\n');
}

/** Only blanks and comments (and optionally `;`) between two positions. */
function isBlankBetween(
  lines: string[],
  start: DocumentPosition,
  end: DocumentPosition,
  allowSemicolon = false,
): boolean {
  const gap = sliceDocumentRange(lines, { start, end })
    .replace(/\/-[\s\S]*?-\//g, '')
    .replace(/--.*$/gm, '');
  return (allowSemicolon ? /^[\s;]*$/ : /^\s*$/).test(gap);
}

function firstLine(text: string): string {
  return (text.split('\n')[0] ?? '').trim();
}

function hashText(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

interface Step {
  id: string;
  raw: TacticObservation;
  code: string;
  parent: Step | null;
  children: Step[];
  before: string[];
  after: string[];
  consumed: Set<string>;
  produced: Map<string, FlowRule>;
  /** Folded in its enclosing tactic (`repeat`…): not a node of its own. */
  folded: boolean;
  /** Pure structure (`first`, `case`…): its nested steps carry the relations. */
  structural: boolean;
}

const goalKeys = (goals: Goal[] | null): string[] =>
  Array.from(new Set((goals ?? []).map((goal) => goal.mvarId).filter((id): id is string => !!id)));

function buildStepForest(tactics: TacticObservation[], lines: string[]): Step[] {
  const sorted = [...tactics].sort(
    (a, b) =>
      comparePositions(a.range.start, b.range.start) || comparePositions(b.range.end, a.range.end),
  );
  const occurrences = new Map<string, number>();
  const roots: Step[] = [];
  const stack: Step[] = [];
  for (const raw of sorted) {
    const code = sliceDocumentRange(lines, raw.range);
    // Ids derive from the code, not from line numbers, so that an edit
    // elsewhere in the file keeps the reader's selection and folded branches.
    const hash = hashText(code);
    const occurrence = occurrences.get(hash) ?? 0;
    occurrences.set(hash, occurrence + 1);
    while (stack.length > 0 && !rangeContains(stack[stack.length - 1]!.raw.range, raw.range)) {
      stack.pop();
    }
    const parent = stack[stack.length - 1] ?? null;
    const step: Step = {
      id: `step:${hash}:${occurrence}`,
      raw,
      code,
      parent,
      children: [],
      before: goalKeys(raw.before),
      after: goalKeys(raw.after),
      consumed: new Set(),
      produced: new Map(),
      folded: false,
      structural: false,
    };
    (parent ? parent.children : roots).push(step);
    stack.push(step);
  }
  return roots;
}

function descendants(step: Step): Step[] {
  return step.children.flatMap((child) => [child, ...descendants(child)]);
}

/**
 * Two sibling tactics are consecutive in one tactic sequence when only blanks,
 * `;` and comments separate the syntax ranges Lean gave for them. The state
 * before the second one is then the state after the first one.
 */
function areSequential(lines: string[], previous: Step, next: Step): boolean {
  if (!previous.raw.rangeIsExact) {
    return false;
  }
  return isBlankBetween(lines, previous.raw.range.end, next.raw.range.start, true);
}

/**
 * Relates goals and tactics by comparing the goal identifiers (`mvarId`) Lean
 * reports before and after each tactic. Never looks at names or goal texts.
 * Returns the goals whose origin no observation explains.
 */
function relateGoals(roots: Step[], initial: string[], lines: string[]): Set<string> {
  const known = new Set(initial);
  const orphans = new Set<string>();

  const visit = (siblings: Step[], enclosing: Step | null): void => {
    siblings.forEach((step, index) => {
      const previous = siblings[index - 1] ?? null;
      const next = siblings[index + 1] ?? null;
      for (const goal of step.before) {
        if (known.has(goal)) {
          continue;
        }
        known.add(goal);
        if (
          previous &&
          previous.children.length > 0 &&
          !previous.structural &&
          areSequential(lines, previous, step)
        ) {
          previous.produced.set(goal, 'goal-first-seen-after-step');
        } else if (enclosing) {
          enclosing.produced.set(goal, 'goal-first-seen-inside-step');
        } else {
          orphans.add(goal);
        }
      }

      // The cursor-based state at the end of a tactic with nested tactics may be
      // the nested one; the state before the next tactic of the sequence is exact.
      const nextState = next?.raw.before && areSequential(lines, step, next) ? next.before : null;

      if (step.children.length > 0) {
        const nested = descendants(step);
        const sharesEntryGoal = nested.some((n) => n.before.some((g) => step.before.includes(g)));
        const knownBefore = new Set(known);
        const orphansBefore = new Set(orphans);
        visit(step.children, step);

        if (sharesEntryGoal && step.produced.size === 0) {
          step.structural = true;
          return;
        }
        if (!sharesEntryGoal) {
          for (const goal of step.after) {
            if (!known.has(goal) && !step.before.includes(goal)) {
              known.add(goal);
              step.produced.set(goal, 'goal-added-by-step');
            }
          }
          if (nextState) {
            step.before
              .filter((goal) => !nextState.includes(goal))
              .forEach((g) => step.consumed.add(g));
          } else if (step.before[0]) {
            step.consumed.add(step.before[0]);
          }
          return;
        }
        // Iterating tactic (`repeat`…): Lean merges the states of every run, so
        // nested steps cannot be told apart. Keep the outer tactic only.
        for (const n of nested) {
          n.folded = true;
          n.consumed.clear();
          n.produced.clear();
        }
        known.clear();
        knownBefore.forEach((g) => known.add(g));
        orphans.clear();
        orphansBefore.forEach((g) => orphans.add(g));
        step.produced.clear();
      }

      if (!step.raw.after && !nextState) {
        return;
      }
      const end = step.children.length > 0 && nextState ? nextState : step.after;
      for (const goal of step.before) {
        if (!end.includes(goal)) {
          step.consumed.add(goal);
        }
      }
      for (const goal of end) {
        if (!step.before.includes(goal) && !known.has(goal)) {
          known.add(goal);
          step.produced.set(goal, 'goal-added-by-step');
        }
      }
    });
  };
  visit(roots, null);
  return orphans;
}

interface Verdict {
  status: FlowStatus;
  reason: FlowStatusReason;
  errors: Diagnostic[];
  warnings: Diagnostic[];
  usesSorry: boolean;
  priorProblems: boolean;
  /** Lean reports an error right after the declaration. */
  hasAdjacentError: boolean;
}

function computeVerdict(input: ValidationFlowObservation, lines: string[]): Verdict {
  const { range } = input.declaration;
  const own = input.diagnostics.filter(
    (d) =>
      comparePositions(d.range.start, range.start) >= 0 &&
      comparePositions(d.range.start, range.end) < 0,
  );
  // Lean reports a missing body (`theorem t : 1 = 2 :=`) on the next token, or
  // at the end of the file, hence outside the declaration. Such an error must
  // never leave the truncated declaration looking accepted.
  const boundaryErrors = input.diagnostics.filter(
    (d) =>
      d.severity === 'error' &&
      comparePositions(d.range.start, range.end) >= 0 &&
      isBlankBetween(lines, range.end, d.range.start),
  );
  const parseErrors = boundaryErrors.filter((d) => /^(unexpected|expected)\b/i.test(d.message));
  own.push(...parseErrors);
  const errors = own.filter((d) => d.severity === 'error');
  const warnings = own.filter((d) => d.severity === 'warning');
  const usesSorry = input.containsSorryToken || warnings.some(isSorryWarning);
  // Lean elaborates top to bottom: an earlier failed or `sorry`-based
  // declaration may be used here without any diagnostic on this one.
  const priorProblems = input.diagnostics.some(
    (d) =>
      comparePositions(d.range.start, range.start) < 0 &&
      (d.severity === 'error' || isSorryWarning(d)),
  );
  const hasAdjacentError = boundaryErrors.length > 0;
  const base = { errors, warnings, usesSorry, priorProblems, hasAdjacentError };
  const verdict = (status: FlowStatus, reason: FlowStatusReason): Verdict => ({
    status,
    reason,
    ...base,
  });
  if (input.elaboration === 'failed') return verdict('error', 'elaboration-failed');
  if (errors.length > 0) return verdict('error', 'errors-in-declaration');
  if (input.elaboration !== 'complete') return verdict('in-progress', 'elaborating');
  if (input.signatureText === null) return verdict('unverified', 'not-elaborated');
  if (usesSorry) return verdict('warning', 'uses-sorry');
  if (priorProblems) return verdict('warning', 'prior-problems');
  if (hasAdjacentError) return verdict('warning', 'adjacent-error');
  if (input.declaration.keyword === 'axiom') return verdict('not-applicable', 'not-a-proof');
  return verdict('validated', warnings.length > 0 ? 'accepted-with-warnings' : 'accepted-by-lean');
}

const provenance = (
  category: 'lean-direct' | 'lean-computed' | 'unavailable',
  sources: FlowSource[],
  rule: FlowRule,
): FlowProvenance => ({
  category,
  origin:
    category === 'lean-direct'
      ? sources.includes('interactiveGoals')
        ? 'lean-rpc'
        : 'lean-lsp'
      : 'app-derived',
  sources,
  rule,
});

/** Builds the Flow Map of one declaration. Pure: adds nothing Lean did not report. */
export function buildValidationFlow(input: ValidationFlowObservation): ValidationFlow {
  const lines = input.documentText.split('\n');
  const { declaration } = input;
  const limitations = new Set<FlowLimitation>();
  const nodes: FlowNode[] = [];
  const edges: ProofEdge[] = [];
  const verdict = computeVerdict(input, lines);
  const rootNodeId = 'declaration';
  const provable = isProvableDeclaration(declaration);

  const element = (
    id: string,
    label: string,
    status: FlowStatus,
    statusReason: FlowStatusReason,
    source: FlowProvenance,
  ): FlowElementBase => ({
    id,
    label,
    status,
    statusReason,
    provenance: source,
    confidence:
      source.category === 'lean-direct'
        ? 'formal-lean'
        : source.category === 'lean-computed'
          ? 'high'
          : 'unverified',
    documentVersion: input.documentVersion,
    capturedAt: input.capturedAt,
  });
  const link = (
    from: string,
    to: string,
    relation: ProofEdgeRelation,
    source: FlowProvenance,
    target: Pick<FlowElementBase, 'status' | 'statusReason'>,
  ) => {
    edges.push({
      ...element(
        `edge:${relation}:${from}>${to}`,
        relation,
        target.status,
        target.statusReason,
        source,
      ),
      kind: 'proof',
      relation,
      from,
      to,
    });
  };

  const symbolSource = provenance(
    'lean-direct',
    ['documentSymbol', 'semanticTokens', 'hover', 'diagnostics'],
    'reported-by-lean',
  );
  const declarationBase = {
    ...element(rootNodeId, declaration.name, verdict.status, verdict.reason, symbolSource),
    filePath: input.relativePath,
    range: declaration.range,
    code: sliceDocumentRange(lines, declaration.range),
    diagnosticIds: [...verdict.errors, ...verdict.warnings].map((d) => d.id),
    qualifiedName: declaration.name,
    signatureText: input.signatureText,
  };
  nodes.push(
    provable
      ? {
          ...declarationBase,
          kind: 'theorem',
          keyword: declaration.keyword!,
          proofStyle:
            input.blocks.length > 0
              ? 'tactic'
              : input.elaboration === 'complete' && verdict.errors.length === 0
                ? 'term'
                : 'unknown',
        }
      : { ...declarationBase, kind: 'definition', keyword: declaration.keyword ?? null },
  );

  const checks: FlowCheck[] = [
    {
      id: 'elaboration',
      outcome:
        input.elaboration === 'complete'
          ? input.signatureText === null
            ? 'failed'
            : 'confirmed'
          : input.elaboration === 'failed'
            ? 'failed'
            : 'pending',
    },
    {
      id: 'diagnostics',
      outcome:
        verdict.errors.length > 0
          ? 'failed'
          : input.elaboration === 'complete'
            ? 'confirmed'
            : 'pending',
    },
    {
      id: 'sorry',
      outcome: verdict.usesSorry
        ? 'failed'
        : input.elaboration === 'complete'
          ? 'confirmed'
          : 'pending',
    },
    {
      id: 'prior-declarations',
      outcome: verdict.priorProblems
        ? 'failed'
        : input.elaboration === 'complete'
          ? 'confirmed'
          : 'pending',
    },
    // The language server reports none of these separately.
    { id: 'proof-term', outcome: 'not-observable' },
    { id: 'kernel', outcome: 'not-observable' },
    { id: 'transitive-axioms', outcome: 'not-observable' },
  ];
  const verdictSource = provenance(
    'lean-computed',
    ['fileProgress', 'diagnostics', 'hover', 'semanticTokens'],
    'diagnostics-verdict',
  );
  nodes.push({
    ...element('validation', declaration.name, verdict.status, verdict.reason, verdictSource),
    kind: 'validation',
    filePath: input.relativePath,
    range: declaration.selectionRange,
    code: null,
    diagnosticIds: declarationBase.diagnosticIds,
    errorCount: verdict.errors.length,
    warningCount: verdict.warnings.length,
    checks,
  });
  link(rootNodeId, 'validation', 'verdict', verdictSource, {
    status: verdict.status,
    statusReason: verdict.reason,
  });

  const finish = (): ValidationFlow => ({
    schemaVersion: 1,
    id: `flow:${input.relativePath}:${declaration.name}:${input.occurrence}`,
    documentUri: input.documentUri,
    relativePath: input.relativePath,
    documentVersion: input.documentVersion,
    declaration,
    occurrence: input.occurrence,
    elaboration: input.elaboration,
    stages: serverStages({
      elaboration: input.elaboration,
      errors: verdict.errors,
      warnings: verdict.warnings,
      hasAdjacentError: verdict.hasAdjacentError,
      isKnown: input.signatureText !== null,
    }),
    freshness: 'current',
    rootNodeId,
    nodes,
    edges,
    diagnostics: [...verdict.errors, ...verdict.warnings].concat(
      input.diagnostics.filter(
        (d) =>
          (d.severity === 'information' || d.severity === 'hint') &&
          containsPosition(declaration.range, d.range.start),
      ),
    ),
    limitations: Array.from(limitations),
    capturedAt: input.capturedAt,
  });

  if (!provable) {
    return finish();
  }
  if (input.blocks.length === 0) {
    if (input.elaboration === 'complete' && verdict.errors.length === 0) {
      limitations.add('term-proof');
    }
    return finish();
  }
  if (!input.goalsAvailable) {
    limitations.add('goals-unavailable');
  }
  if (input.truncated) {
    limitations.add('tactics-truncated');
  }

  // ── Steps and relations ─────────────────────────────────────────────────
  const goalById = new Map<string, { goal: Goal; seenAt: DocumentRange }>();
  const remember = (goals: Goal[] | null, seenAt: DocumentRange) => {
    for (const goal of goals ?? []) {
      if (goal.mvarId && !goalById.has(goal.mvarId)) {
        goalById.set(goal.mvarId, { goal, seenAt });
      }
    }
  };
  const initialGoals: string[] = [];
  for (const block of input.blocks) {
    remember(block.initialGoals, block.range);
    initialGoals.push(...goalKeys(block.initialGoals));
  }
  const roots = buildStepForest(input.tactics, lines);
  const orphans = relateGoals(roots, initialGoals, lines);
  const allSteps = roots.flatMap((root) => [root, ...descendants(root)]);
  for (const step of allSteps) {
    remember(step.raw.before, step.raw.range);
    remember(step.raw.after, step.raw.range);
  }

  // A diagnostic belongs to the innermost tactic whose Lean range holds it.
  const diagnosticsByStep = new Map<Step, Diagnostic[]>();
  for (const diagnostic of [...verdict.errors, ...verdict.warnings]) {
    const holder = allSteps
      .filter((s) => !s.folded && containsPosition(s.raw.range, diagnostic.range.start))
      .pop();
    // "unsolved goals" on `by`, and errors past the end of a step, stay on the
    // declaration.
    if (holder && comparePositions(diagnostic.range.start, holder.raw.range.end) < 0) {
      diagnosticsByStep.set(holder, [...(diagnosticsByStep.get(holder) ?? []), diagnostic]);
    }
  }
  const hasError = (step: Step) =>
    (diagnosticsByStep.get(step) ?? []).some((d) => d.severity === 'error');
  // After a failed tactic Lean may skip the rest of the sequence while still
  // reporting the unchanged state: never claim those steps were run.
  const followsError = (step: Step) =>
    (step.parent?.children ?? roots).some(
      (s) => hasError(s) && comparePositions(s.raw.range.start, step.raw.range.start) < 0,
    );
  const visibleSteps = allSteps.filter(
    (step) => !step.folded && !(step.structural && !diagnosticsByStep.has(step)),
  );
  if (allSteps.some((step) => step.folded)) {
    // `repeat`, `all_goals`…: Lean merges the states of every run.
    limitations.add('iterations-merged');
  }

  const observedStatus: Pick<FlowElementBase, 'status' | 'statusReason'> =
    verdict.status === 'validated'
      ? { status: 'validated', statusReason: 'accepted-by-lean' }
      : { status: 'in-progress', statusReason: 'observed-state' };

  const stepNodes = new Map<string, ProofStepNode>();
  for (const step of visibleSteps) {
    const own = diagnosticsByStep.get(step) ?? [];
    const observed = step.raw.before !== null;
    let effect: FlowStepEffect = 'no-change';
    if (!observed || step.raw.after === null) {
      effect = 'unobserved';
    } else if (step.produced.size > 0) {
      effect = 'transforms';
    } else if (step.consumed.size > 0) {
      effect = 'closes';
    }
    if (!step.raw.rangeIsExact) {
      limitations.add('approximate-ranges');
    }
    const status: Pick<FlowElementBase, 'status' | 'statusReason'> = hasError(step)
      ? { status: 'error', statusReason: 'lean-error-here' }
      : step.raw.isSorry
        ? { status: 'warning', statusReason: 'uses-sorry' }
        : !observed
          ? { status: 'unverified', statusReason: 'step-unobserved' }
          : own.length > 0
            ? { status: 'warning', statusReason: 'lean-warning-here' }
            : effect === 'no-change' && followsError(step)
              ? { status: 'unverified', statusReason: 'step-after-error' }
              : observedStatus;
    if (!observed) {
      limitations.add('unobserved-steps');
    }
    const enclosing: string[] = [];
    for (let p = step.parent; p; p = p.parent) {
      if (p.structural) {
        enclosing.unshift(firstLine(p.code));
      }
    }
    const node: ProofStepNode = {
      ...element(
        step.id,
        firstLine(step.code),
        status.status,
        status.statusReason,
        observed
          ? provenance(
              'lean-direct',
              ['semanticTokens', 'hover', 'interactiveGoals'],
              'reported-by-lean',
            )
          : provenance('unavailable', ['semanticTokens', 'hover'], 'step-inside-declaration'),
      ),
      kind: 'step',
      filePath: input.relativePath,
      range: step.raw.range,
      code: step.code,
      diagnosticIds: own.map((d) => d.id),
      keyword: step.raw.keyword,
      leanDocumentation: step.raw.documentation,
      goalsBefore: step.raw.before?.length ?? null,
      goalsAfter: step.raw.after?.length ?? null,
      effect,
      enclosing,
      rangeIsExact: step.raw.rangeIsExact,
    };
    stepNodes.set(step.id, node);
  }

  // ── Goals ───────────────────────────────────────────────────────────────
  const consumers = new Map<string, Step[]>();
  const goalNodeIds = new Map<string, string>();
  initialGoals.forEach((g, i) => goalNodeIds.set(g, `goal:initial:${i}`));
  for (const step of visibleSteps) {
    Array.from(step.produced.keys()).forEach((g, i) => goalNodeIds.set(g, `goal:${step.id}:${i}`));
    for (const g of step.consumed) {
      consumers.set(g, [...(consumers.get(g) ?? []), step]);
    }
  }
  Array.from(orphans).forEach((g, i) => {
    if (!goalNodeIds.has(g)) {
      goalNodeIds.set(g, `goal:unexplained:${i}`);
    }
  });

  for (const [key, id] of goalNodeIds) {
    const seen = goalById.get(key);
    if (!seen) {
      continue;
    }
    const by = consumers.get(key) ?? [];
    let lifecycle: FlowGoalLifecycle;
    if (by.length === 0) {
      lifecycle =
        verdict.errors.length > 0 || input.elaboration !== 'complete' ? 'open' : 'unobserved';
    } else if (by.some(hasError)) {
      lifecycle = 'abandoned';
    } else if (by.some((s) => s.raw.isSorry)) {
      lifecycle = 'admitted';
    } else {
      lifecycle = by.some((s) => s.produced.size > 0) ? 'transformed' : 'closed';
    }
    const status: Pick<FlowElementBase, 'status' | 'statusReason'> =
      lifecycle === 'open'
        ? { status: 'in-progress', statusReason: 'goal-open' }
        : lifecycle === 'unobserved'
          ? { status: 'unverified', statusReason: 'closure-unobserved' }
          : lifecycle === 'abandoned'
            ? { status: 'error', statusReason: 'goal-abandoned' }
            : lifecycle === 'admitted'
              ? { status: 'warning', statusReason: 'goal-admitted' }
              : observedStatus;
    if (lifecycle === 'unobserved') {
      limitations.add('unobserved-closure');
    }
    const { goal, seenAt } = seen;
    const node: ProofGoalNode = {
      ...element(
        id,
        goal.targetTypeText,
        status.status,
        status.statusReason,
        provenance('lean-direct', ['interactiveGoals'], 'reported-by-lean'),
      ),
      kind: 'goal',
      filePath: input.relativePath,
      range: seenAt,
      code: sliceDocumentRange(lines, seenAt),
      diagnosticIds: [],
      mvarId: key,
      userName: goal.userName,
      hypotheses: goal.hypotheses.map((h) => ({
        names: h.names,
        typeText: h.typeText,
        valueText: h.valueText,
        isInstance: h.isInstance,
      })),
      targetText: goal.targetTypeText,
      lifecycle,
      isInitial: initialGoals.includes(key),
    };
    nodes.push(node);
    if (node.isInitial) {
      link(
        rootNodeId,
        id,
        'states',
        provenance('lean-direct', ['semanticTokens', 'interactiveGoals'], 'block-initial-goal'),
        node,
      );
    } else if (orphans.has(key)) {
      limitations.add('unobserved-goal-origin');
      link(
        rootNodeId,
        id,
        'contains',
        provenance('unavailable', ['interactiveGoals'], 'goal-origin-unobserved'),
        node,
      );
    }
  }

  // ── Step relations ──────────────────────────────────────────────────────
  const relationSources: FlowSource[] = ['hover', 'interactiveGoals'];
  for (const step of visibleSteps) {
    const node = stepNodes.get(step.id)!;
    nodes.push(node);
    const linked = Array.from(step.consumed).filter((g) => goalNodeIds.has(g));
    for (const g of linked) {
      link(
        goalNodeIds.get(g)!,
        step.id,
        'consumes',
        provenance('lean-computed', relationSources, 'goal-removed-by-step'),
        node,
      );
    }
    if (linked.length === 0) {
      const focus = step.before[0] ? goalNodeIds.get(step.before[0]) : undefined;
      if (focus) {
        link(
          focus,
          step.id,
          'applies-to',
          provenance('lean-computed', relationSources, 'goal-unchanged-by-step'),
          node,
        );
      } else {
        link(
          rootNodeId,
          step.id,
          'contains',
          provenance('lean-direct', ['semanticTokens', 'hover'], 'step-inside-declaration'),
          node,
        );
      }
    }
    for (const [g, rule] of step.produced) {
      const id = goalNodeIds.get(g);
      const target = id ? nodes.find((n) => n.id === id) : undefined;
      if (id && target) {
        link(
          step.id,
          id,
          'produces',
          provenance(
            'lean-computed',
            rule === 'goal-first-seen-after-step'
              ? [...relationSources, 'documentText']
              : relationSources,
            rule,
          ),
          target,
        );
      }
    }
  }
  return finish();
}
