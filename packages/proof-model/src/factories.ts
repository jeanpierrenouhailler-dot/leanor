import type {
  DataOrigin,
  Dependency,
  Diagnostic,
  DocumentPosition,
  Explanation,
  Goal,
  Hypothesis,
  ProofGoalBranch,
  ProofGraph,
  ProofGraphBranchGoal,
  ProofGraphEdge,
  ProofGraphEdgeKind,
  ProofGraphNode,
  ProofSnapshot,
  ProofTimeline,
  ProofTimelineStep,
  StepContextDiff,
  VerificationResult,
} from './types';
import type { FlowElaboration } from './validationFlow';

export function isAuthoritativeLeanOrigin(origin: DataOrigin): boolean {
  return origin === 'lean-lsp' || origin === 'lean-rpc' || origin === 'lean-cli';
}

/** The reason the bridge gives when Lean has no goal at the cursor: the interface translates it. */
export const NO_GOAL_AT_CURSOR =
  'Lean 4 server returned no tactic or term goal at the selected cursor position.';

export function createUnavailableProofSnapshot(params: {
  documentUri: string;
  documentVersion: number;
  position: DocumentPosition;
  reason?: string;
}): ProofSnapshot {
  return {
    id: `snapshot-unavail-${Date.now()}`,
    documentUri: params.documentUri,
    documentVersion: params.documentVersion,
    position: params.position,
    availability: 'unavailable',
    goals: [],
    termGoalText: null,
    rawPlainGoal: null,
    errorMessage: params.reason ?? null,
    origin: 'app-derived',
    capturedAt: new Date().toISOString(),
  };
}

export function deriveVerificationResultFromDiagnostics(params: {
  documentUri: string;
  documentVersion: number;
  diagnostics: Diagnostic[];
  leanConnected: boolean;
  hasReceivedLspDiagnostics: boolean;
  /**
   * Whether Lean finished processing exactly `documentVersion`. Without it the
   * absence of errors means nothing: Lean publishes an empty batch first.
   */
  elaboration?: FlowElaboration;
  documentDirty?: boolean;
  diagnosticVersion?: number | null;
}): VerificationResult {
  const now = new Date().toISOString();

  if (!params.leanConnected) {
    return {
      id: `verify-${params.documentVersion}-${Date.now()}`,
      documentUri: params.documentUri,
      documentVersion: params.documentVersion,
      status: 'engine_unavailable',
      authority: 'none',
      errorCount: 0,
      warningCount: 0,
      infoCount: 0,
      checkedAt: now,
      summary: 'Lean 4 engine is not connected; formal verification cannot be performed.',
      origin: 'app-derived',
    };
  }

  if (params.documentDirty) {
    return {
      id: `verify-${params.documentVersion}-${Date.now()}`,
      documentUri: params.documentUri,
      documentVersion: params.documentVersion,
      status: 'not_verified',
      authority: 'none',
      errorCount: 0,
      warningCount: 0,
      infoCount: 0,
      checkedAt: now,
      summary: 'Document has unsynchronized local edits; synchronize with Lean 4 to verify.',
      origin: 'app-derived',
    };
  }

  const versionMismatchFromParam =
    params.diagnosticVersion !== undefined &&
    params.diagnosticVersion !== null &&
    params.diagnosticVersion !== params.documentVersion;

  const hasMismatchedDiagnosticItem = params.diagnostics.some(
    (d) =>
      isAuthoritativeLeanOrigin(d.origin) &&
      d.documentVersion !== null &&
      d.documentVersion !== params.documentVersion,
  );

  const authoritativeDiagnostics = params.diagnostics.filter(
    (d) =>
      isAuthoritativeLeanOrigin(d.origin) &&
      (d.documentVersion === null || d.documentVersion === params.documentVersion),
  );
  const errorCount = authoritativeDiagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = authoritativeDiagnostics.filter((d) => d.severity === 'warning').length;
  const infoCount = authoritativeDiagnostics.filter((d) => d.severity === 'information').length;

  if (
    !params.hasReceivedLspDiagnostics ||
    versionMismatchFromParam ||
    hasMismatchedDiagnosticItem
  ) {
    return {
      id: `verify-${params.documentVersion}-${Date.now()}`,
      documentUri: params.documentUri,
      documentVersion: params.documentVersion,
      status: 'checking',
      authority: 'none',
      errorCount,
      warningCount,
      infoCount,
      checkedAt: now,
      summary:
        versionMismatchFromParam || hasMismatchedDiagnosticItem
          ? 'Diagnostics belong to a different document version; waiting for current Lean 4 LSP result.'
          : 'Waiting for Lean 4 LSP publishDiagnostics result.',
      origin: 'lean-lsp',
    };
  }

  if (errorCount > 0) {
    return {
      id: `verify-${params.documentVersion}-${Date.now()}`,
      documentUri: params.documentUri,
      documentVersion: params.documentVersion,
      status: 'failed_in_lean',
      authority: 'lean-4',
      errorCount,
      warningCount,
      infoCount,
      checkedAt: now,
      summary: `Lean 4 reported ${errorCount} error(s).`,
      origin: 'lean-lsp',
    };
  }

  if (params.elaboration !== 'complete') {
    const stopped = params.elaboration === 'failed';
    return {
      id: `verify-${params.documentVersion}-${Date.now()}`,
      documentUri: params.documentUri,
      documentVersion: params.documentVersion,
      status: stopped ? 'not_verified' : 'checking',
      authority: 'none',
      errorCount,
      warningCount,
      infoCount,
      checkedAt: now,
      summary: stopped
        ? 'Lean 4 stopped before it finished processing this document version.'
        : 'Lean 4 is still processing this document version.',
      origin: 'lean-lsp',
    };
  }

  return {
    id: `verify-${params.documentVersion}-${Date.now()}`,
    documentUri: params.documentUri,
    documentVersion: params.documentVersion,
    status: 'verified_by_lean',
    authority: 'lean-4',
    errorCount: 0,
    warningCount,
    infoCount,
    checkedAt: now,
    summary: 'Lean 4 LSP reported 0 errors for this document version.',
    origin: 'lean-lsp',
  };
}

export function createStaticPedagogicalExplanation(params: {
  id: string;
  targetId: string;
  language: 'fr' | 'en';
  title: string;
  body: string;
}): Explanation {
  return {
    id: params.id,
    targetId: params.targetId,
    kind: 'static-annotation',
    language: params.language,
    title: params.title,
    body: params.body,
    isFormalProof: false,
    confidence: 'unverified',
    origin: 'static-example',
    createdAt: new Date().toISOString(),
  };
}

/**
 * Wraps an AI-generated (OpenRouter) pedagogical explanation. By Rule 1 an AI
 * proposal NEVER confers formal validity: `isFormalProof` stays false and the
 * origin is always 'ai-proposal'.
 */
export function createAiSuggestionExplanation(params: {
  id: string;
  targetId: string;
  language: 'fr' | 'en';
  title: string;
  body: string;
}): Explanation {
  return {
    id: params.id,
    targetId: params.targetId,
    kind: 'ai-suggestion',
    language: params.language,
    title: params.title,
    body: params.body,
    isFormalProof: false,
    confidence: 'unverified',
    origin: 'ai-proposal',
    createdAt: new Date().toISOString(),
  };
}

export function createUnavailableProofTimeline(params: {
  documentUri: string;
  documentVersion: number;
  theoremName?: string | null;
}): ProofTimeline {
  return {
    id: `timeline-unavail-${params.documentVersion}-${Date.now()}`,
    documentUri: params.documentUri,
    documentVersion: params.documentVersion,
    theoremName: params.theoremName ?? null,
    steps: [],
    dependencies: [],
    availability: 'unavailable',
    origin: 'app-derived',
    capturedAt: new Date().toISOString(),
  };
}

function collectHypLabels(goal: Goal | undefined): string[] {
  if (!goal) {
    return [];
  }
  return goal.hypotheses.map((h) => `${h.names.join(' ')} : ${h.typeText}`);
}

/**
 * Explicit record for a token that the Lean LSP failed to resolve (timeout,
 * transport error) on a tactic line. This is NOT an invented dependency: it
 * honestly marks the resolution as unavailable instead of staying silent.
 */
export function createUnresolvedDependency(params: {
  id: string;
  name: string;
  stepIndices: number[];
}): Dependency {
  return {
    id: params.id,
    name: params.name,
    kind: 'unknown',
    moduleName: null,
    range: null,
    availability: 'unavailable',
    origin: 'lean-lsp',
    stepIndices: Array.from(new Set(params.stepIndices)).sort((a, b) => a - b),
    signatureText: null,
  };
}

export function computeStepContextDiff(
  prevSnapshot: ProofSnapshot | null,
  currSnapshot: ProofSnapshot,
): StepContextDiff {
  const prevAvailable = prevSnapshot && prevSnapshot.availability === 'available';
  const currAvailable = currSnapshot.availability === 'available';
  const prevLabels = prevAvailable ? collectHypLabels(prevSnapshot.goals[0]) : [];
  const currLabels = currAvailable ? collectHypLabels(currSnapshot.goals[0]) : [];

  const prevSet = new Set(prevLabels);
  const currSet = new Set(currLabels);

  return {
    addedHypotheses: currAvailable ? currLabels.filter((l) => !prevSet.has(l)) : [],
    removedHypotheses: prevAvailable ? prevLabels.filter((l) => !currSet.has(l)) : [],
    goalsBefore: prevAvailable ? prevSnapshot.goals.length : null,
    goalsAfter: currAvailable ? currSnapshot.goals.length : null,
  };
}

function resolveGoalBranchKey(
  goal: Goal,
  index: number,
  stepIndex: number,
  previousFocusedKey: string | null,
  previousGoals: Goal[],
  currentGoals: Goal[],
): string {
  if (goal.mvarId && goal.mvarId.trim().length > 0) {
    return goal.mvarId;
  }
  if (goal.userName && goal.userName.trim().length > 0) {
    return `case:${goal.userName}`;
  }
  // Single anonymous goal continuing from a previous single anonymous goal keeps its linear key
  if (
    currentGoals.length === 1 &&
    previousGoals.length === 1 &&
    !previousGoals[0]?.mvarId &&
    !previousGoals[0]?.userName &&
    previousFocusedKey
  ) {
    return previousFocusedKey;
  }
  return `goal:${stepIndex}:${index}`;
}

export function deriveProofGraphFromTimeline(
  steps: ProofTimelineStep[],
  origin: DataOrigin,
): ProofGraph {
  let maxBranchWidth = 1;
  const nodes: ProofGraphNode[] = [];
  const edges: ProofGraphEdge[] = [];
  const branchMap = new Map<string, ProofGoalBranch>();

  let previousGoals: Goal[] = [];
  let previousKeys: string[] = [];
  let previousFocusedKey: string | null = null;

  for (let idx = 0; idx < steps.length; idx += 1) {
    const entry = steps[idx]!;
    const prev = idx > 0 ? steps[idx - 1]!.snapshot : null;
    const diff = entry.diff ?? computeStepContextDiff(prev, entry.snapshot);
    const available = entry.snapshot.availability === 'available';
    const currGoals = available ? entry.snapshot.goals : [];
    const goalsCount = available ? currGoals.length : null;
    if (goalsCount !== null && goalsCount > maxBranchWidth) {
      maxBranchWidth = goalsCount;
    }

    const currKeys = currGoals.map((goal, gIdx) =>
      resolveGoalBranchKey(goal, gIdx, idx, previousFocusedKey, previousGoals, currGoals),
    );
    const currKeySet = new Set(currKeys);
    const prevKeySet = new Set(previousKeys);

    const spawnedGoalKeys = available ? currKeys.filter((k) => !prevKeySet.has(k)) : [];
    const closedGoalKeys = available ? previousKeys.filter((k) => !currKeySet.has(k)) : [];

    // Update lifecycle records for goals closed before/at this step
    for (const closedKey of closedGoalKeys) {
      const rec = branchMap.get(closedKey);
      if (rec && rec.status === 'open') {
        rec.status = 'closed';
        rec.closedAtStepIndex = idx;
      }
    }

    // Determine parent branch when new subgoals spawn (usually the focused goal just resolved/refined)
    const parentForSpawned = closedGoalKeys[0] ?? previousFocusedKey ?? null;

    const stepBranches: ProofGraphBranchGoal[] = currGoals.map((goal, gIdx) => {
      const goalKey = currKeys[gIdx]!;
      const isSpawned = !prevKeySet.has(goalKey);
      let rec = branchMap.get(goalKey);
      if (!rec) {
        rec = {
          goalKey,
          mvarId: goal.mvarId ?? null,
          userName: goal.userName ?? null,
          parentGoalKey: idx === 0 ? null : parentForSpawned,
          targetTypeText: goal.targetTypeText,
          bornAtStepIndex: idx,
          closedAtStepIndex: null,
          stepIndices: [idx],
          status: 'open',
        };
        branchMap.set(goalKey, rec);
      } else {
        rec.targetTypeText = goal.targetTypeText;
        if (!rec.stepIndices.includes(idx)) {
          rec.stepIndices.push(idx);
        }
      }

      return {
        goalKey,
        mvarId: goal.mvarId ?? null,
        userName: goal.userName ?? null,
        targetTypeText: goal.targetTypeText,
        state: gIdx === 0 ? 'focused' : isSpawned ? 'spawned' : 'open',
      };
    });

    const status: ProofGraphNode['status'] =
      goalsCount === null
        ? 'unavailable'
        : goalsCount === 0
          ? 'closed'
          : goalsCount > 1
            ? 'branched'
            : 'open';

    const activeGoalKey = currKeys[0] ?? previousFocusedKey ?? null;
    const activeGoalUserName =
      currGoals[0]?.userName ??
      (activeGoalKey ? (branchMap.get(activeGoalKey)?.userName ?? null) : null);

    const nodeId = `graph-node-${entry.step.id}`;
    nodes.push({
      id: nodeId,
      stepIndex: idx,
      label: entry.step.tacticSource,
      line: entry.step.range.start.line,
      goalsCount,
      primaryTargetText: currGoals[0]?.targetTypeText ?? null,
      status,
      addedHypotheses: diff.addedHypotheses,
      removedHypotheses: diff.removedHypotheses,
      activeGoalKey,
      activeGoalUserName,
      branches: stepBranches,
      spawnedGoalKeys,
      closedGoalKeys,
      origin,
    });

    if (idx > 0) {
      const prevNodeId = `graph-node-${steps[idx - 1]!.step.id}`;
      let edgeKind: ProofGraphEdgeKind = 'linear';
      if (
        spawnedGoalKeys.length > 1 ||
        (goalsCount !== null && goalsCount > previousGoals.length)
      ) {
        edgeKind = 'branch-spawn';
      } else if (status === 'closed' || closedGoalKeys.length > 0) {
        edgeKind = 'branch-close';
      } else if (currKeys.length > 1) {
        edgeKind = 'branch-continue';
      }

      edges.push({
        id: `graph-edge-${idx - 1}-${idx}`,
        fromNodeId: prevNodeId,
        toNodeId: nodeId,
        label: entry.step.tacticSource,
        kind: edgeKind,
        goalKey: activeGoalKey,
        userName: activeGoalUserName,
      });
    }

    if (available) {
      previousGoals = currGoals;
      previousKeys = currKeys;
      previousFocusedKey = currKeys[0] ?? null;
    }
  }

  return {
    nodes,
    edges,
    branches: Array.from(branchMap.values()),
    maxBranchWidth,
    origin,
  };
}

/**
 * Provides an explicitly marked static pedagogical showcase of the Phase 0 `implication_demo`
 * theorem for visual exploration when Lean 4 is offline. Never marks anything as verified.
 */
export function createStaticShowcaseProofTimeline(language: 'fr' | 'en'): ProofTimeline {
  const now = new Date().toISOString();
  const uri = 'static://phase0-demo/Phase0Demo/Basic.lean#implication_demo';
  const makeNote = (id: string, title: string, body: string): Explanation =>
    createStaticPedagogicalExplanation({
      id,
      targetId: uri,
      language,
      title,
      body,
    });

  const rawSteps: ProofTimelineStep[] = [
    {
      step: {
        id: 'static-step-0',
        index: 0,
        range: { start: { line: 9, character: 18 }, end: { line: 9, character: 20 } },
        tacticSource: 'by (initial goal)',
        goalsBeforeCount: 1,
        goalsAfterCount: 1,
        availability: 'available',
        origin: 'static-example',
      },
      snapshot: {
        id: 'static-snap-0',
        documentUri: uri,
        documentVersion: 1,
        position: { line: 9, character: 18 },
        availability: 'available',
        goals: [
          {
            id: 'static-g0',
            mvarId: null,
            userName: null,
            hypotheses: [
              {
                id: 'static-h-pq',
                fvarId: null,
                names: ['P', 'Q'],
                typeText: 'Prop',
                valueText: null,
                isInstance: false,
                isHidden: false,
                origin: 'static-example',
              },
            ],
            targetTypeText: 'P → Q → P',
            rawPrettyText: 'P Q : Prop\n⊢ P → Q → P',
            origin: 'static-example',
          },
        ],
        termGoalText: null,
        rawPlainGoal: 'P Q : Prop\n⊢ P → Q → P',
        errorMessage: null,
        origin: 'static-example',
        capturedAt: now,
      },
      pedagogicalNote: makeNote(
        'note-0',
        language === 'fr' ? 'État initial' : 'Initial goal',
        language === 'fr'
          ? 'Exemple statique : nous devons prouver une implication imbriquée P → Q → P.'
          : 'Static example: we need to prove a nested implication P → Q → P.',
      ),
    },
    {
      step: {
        id: 'static-step-1',
        index: 1,
        range: { start: { line: 10, character: 2 }, end: { line: 10, character: 10 } },
        tacticSource: 'intro hP',
        goalsBeforeCount: 1,
        goalsAfterCount: 1,
        availability: 'available',
        origin: 'static-example',
      },
      snapshot: {
        id: 'static-snap-1',
        documentUri: uri,
        documentVersion: 1,
        position: { line: 10, character: 10 },
        availability: 'available',
        goals: [
          {
            id: 'static-g1',
            mvarId: null,
            userName: null,
            hypotheses: [
              {
                id: 'static-h-pq-1',
                fvarId: null,
                names: ['P', 'Q'],
                typeText: 'Prop',
                valueText: null,
                isInstance: false,
                isHidden: false,
                origin: 'static-example',
              },
              {
                id: 'static-h-p-1',
                fvarId: null,
                names: ['hP'],
                typeText: 'P',
                valueText: null,
                isInstance: false,
                isHidden: false,
                origin: 'static-example',
              },
            ],
            targetTypeText: 'Q → P',
            rawPrettyText: 'P Q : Prop\nhP : P\n⊢ Q → P',
            origin: 'static-example',
          },
        ],
        termGoalText: null,
        rawPlainGoal: 'P Q : Prop\nhP : P\n⊢ Q → P',
        errorMessage: null,
        origin: 'static-example',
        capturedAt: now,
      },
      pedagogicalNote: makeNote(
        'note-1',
        language === 'fr' ? 'Introduction de hP' : 'Introduce hP',
        language === 'fr'
          ? 'Exemple statique : intro hP déplace l’antécédent P dans les hypothèses.'
          : 'Static example: intro hP moves the antecedent P into the local context.',
      ),
    },
    {
      step: {
        id: 'static-step-2',
        index: 2,
        range: { start: { line: 11, character: 2 }, end: { line: 11, character: 10 } },
        tacticSource: 'intro hQ',
        goalsBeforeCount: 1,
        goalsAfterCount: 1,
        availability: 'available',
        origin: 'static-example',
      },
      snapshot: {
        id: 'static-snap-2',
        documentUri: uri,
        documentVersion: 1,
        position: { line: 11, character: 10 },
        availability: 'available',
        goals: [
          {
            id: 'static-g2',
            mvarId: null,
            userName: null,
            hypotheses: [
              {
                id: 'static-h-pq-2',
                fvarId: null,
                names: ['P', 'Q'],
                typeText: 'Prop',
                valueText: null,
                isInstance: false,
                isHidden: false,
                origin: 'static-example',
              },
              {
                id: 'static-h-p-2',
                fvarId: null,
                names: ['hP'],
                typeText: 'P',
                valueText: null,
                isInstance: false,
                isHidden: false,
                origin: 'static-example',
              },
              {
                id: 'static-h-q-2',
                fvarId: null,
                names: ['hQ'],
                typeText: 'Q',
                valueText: null,
                isInstance: false,
                isHidden: false,
                origin: 'static-example',
              },
            ],
            targetTypeText: 'P',
            rawPrettyText: 'P Q : Prop\nhP : P\nhQ : Q\n⊢ P',
            origin: 'static-example',
          },
        ],
        termGoalText: null,
        rawPlainGoal: 'P Q : Prop\nhP : P\nhQ : Q\n⊢ P',
        errorMessage: null,
        origin: 'static-example',
        capturedAt: now,
      },
      pedagogicalNote: makeNote(
        'note-2',
        language === 'fr' ? 'Introduction de hQ' : 'Introduce hQ',
        language === 'fr'
          ? 'Exemple statique : hQ : Q est ajoutée au contexte ; le but se réduit à P.'
          : 'Static example: hQ : Q joins the context; the target reduces to P.',
      ),
    },
    {
      step: {
        id: 'static-step-3',
        index: 3,
        range: { start: { line: 12, character: 2 }, end: { line: 12, character: 10 } },
        tacticSource: 'exact hP',
        goalsBeforeCount: 1,
        goalsAfterCount: 0,
        availability: 'available',
        origin: 'static-example',
      },
      snapshot: {
        id: 'static-snap-3',
        documentUri: uri,
        documentVersion: 1,
        position: { line: 12, character: 10 },
        availability: 'available',
        goals: [],
        termGoalText: null,
        rawPlainGoal: 'no goals',
        errorMessage: null,
        origin: 'static-example',
        capturedAt: now,
      },
      pedagogicalNote: makeNote(
        'note-3',
        language === 'fr' ? 'Clôture par exact hP' : 'Closed via exact hP',
        language === 'fr'
          ? 'Exemple statique : l’hypothèse hP correspond exactement au but P (0 but restant dans l’illustration).'
          : 'Static example: hypothesis hP matches goal P directly (0 goals left in this illustration).',
      ),
    },
  ];

  const steps = rawSteps.map((entry, idx) => ({
    ...entry,
    diff: computeStepContextDiff(idx > 0 ? rawSteps[idx - 1]!.snapshot : null, entry.snapshot),
  }));

  return {
    id: 'static-showcase-implication-demo',
    documentUri: uri,
    documentVersion: 1,
    theoremName: 'Phase0Demo.implication_demo',
    availability: 'available',
    origin: 'static-example',
    capturedAt: now,
    dependencies: [
      {
        id: 'static-dep-prop',
        name: 'Prop',
        kind: 'unknown',
        moduleName: 'Init.Core',
        range: null,
        availability: 'partial',
        origin: 'static-example',
      },
    ],
    steps,
    graph: deriveProofGraphFromTimeline(steps, 'static-example'),
  };
}

/**
 * Static pedagogical showcase illustrating branching subgoals (`constructor` on P ∧ Q).
 * Explicitly marked `origin: 'static-example'` and `isFormalProof: false`.
 */
export function createStaticBranchingShowcaseProofTimeline(language: 'fr' | 'en'): ProofTimeline {
  const now = new Date().toISOString();
  const uri = 'static://phase2-showcase/conj_branching_demo';
  const makeNote = (id: string, title: string, body: string): Explanation =>
    createStaticPedagogicalExplanation({
      id,
      targetId: uri,
      language,
      title,
      body,
    });

  const baseHyps: Hypothesis[] = [
    {
      id: 'br-h-pq',
      fvarId: null,
      names: ['P', 'Q'],
      typeText: 'Prop',
      valueText: null,
      isInstance: false,
      isHidden: false,
      origin: 'static-example',
    },
    {
      id: 'br-h-p',
      fvarId: null,
      names: ['hP'],
      typeText: 'P',
      valueText: null,
      isInstance: false,
      isHidden: false,
      origin: 'static-example',
    },
    {
      id: 'br-h-q',
      fvarId: null,
      names: ['hQ'],
      typeText: 'Q',
      valueText: null,
      isInstance: false,
      isHidden: false,
      origin: 'static-example',
    },
  ];

  const rawSteps: ProofTimelineStep[] = [
    {
      step: {
        id: 'br-step-0',
        index: 0,
        range: { start: { line: 1, character: 0 }, end: { line: 1, character: 12 } },
        tacticSource: 'by (P ∧ Q)',
        goalsBeforeCount: 1,
        goalsAfterCount: 1,
        availability: 'available',
        origin: 'static-example',
      },
      snapshot: {
        id: 'br-snap-0',
        documentUri: uri,
        documentVersion: 1,
        position: { line: 1, character: 12 },
        availability: 'available',
        goals: [
          {
            id: 'br-g0',
            mvarId: null,
            userName: null,
            hypotheses: baseHyps,
            targetTypeText: 'P ∧ Q',
            rawPrettyText: 'P Q : Prop\nhP : P\nhQ : Q\n⊢ P ∧ Q',
            origin: 'static-example',
          },
        ],
        termGoalText: null,
        rawPlainGoal: '⊢ P ∧ Q',
        errorMessage: null,
        origin: 'static-example',
        capturedAt: now,
      },
      pedagogicalNote: makeNote(
        'br-n0',
        language === 'fr' ? 'Conjonction initiale' : 'Initial conjunction',
        language === 'fr'
          ? 'Exemple statique : le but est une conjonction P ∧ Q.'
          : 'Static example: the initial target is a conjunction P ∧ Q.',
      ),
    },
    {
      step: {
        id: 'br-step-1',
        index: 1,
        range: { start: { line: 2, character: 2 }, end: { line: 2, character: 13 } },
        tacticSource: 'constructor',
        goalsBeforeCount: 1,
        goalsAfterCount: 2,
        availability: 'available',
        origin: 'static-example',
      },
      snapshot: {
        id: 'br-snap-1',
        documentUri: uri,
        documentVersion: 1,
        position: { line: 2, character: 13 },
        availability: 'available',
        goals: [
          {
            id: 'br-g1-left',
            mvarId: null,
            userName: 'left',
            hypotheses: baseHyps,
            targetTypeText: 'P',
            rawPrettyText: 'case left\n⊢ P',
            origin: 'static-example',
          },
          {
            id: 'br-g1-right',
            mvarId: null,
            userName: 'right',
            hypotheses: baseHyps,
            targetTypeText: 'Q',
            rawPrettyText: 'case right\n⊢ Q',
            origin: 'static-example',
          },
        ],
        termGoalText: null,
        rawPlainGoal: 'case left\n⊢ P\n\ncase right\n⊢ Q',
        errorMessage: null,
        origin: 'static-example',
        capturedAt: now,
      },
      pedagogicalNote: makeNote(
        'br-n1',
        language === 'fr' ? 'Branchement en 2 sous-buts' : 'Branching into 2 subgoals',
        language === 'fr'
          ? 'Exemple statique : constructor divise la preuve en deux sous-buts (left : P, right : Q).'
          : 'Static example: constructor splits the proof into two subgoals (left: P, right: Q).',
      ),
    },
    {
      step: {
        id: 'br-step-2',
        index: 2,
        range: { start: { line: 3, character: 2 }, end: { line: 3, character: 12 } },
        tacticSource: 'exact hP',
        goalsBeforeCount: 2,
        goalsAfterCount: 1,
        availability: 'available',
        origin: 'static-example',
      },
      snapshot: {
        id: 'br-snap-2',
        documentUri: uri,
        documentVersion: 1,
        position: { line: 3, character: 12 },
        availability: 'available',
        goals: [
          {
            id: 'br-g2-right',
            mvarId: null,
            userName: 'right',
            hypotheses: baseHyps,
            targetTypeText: 'Q',
            rawPrettyText: 'case right\n⊢ Q',
            origin: 'static-example',
          },
        ],
        termGoalText: null,
        rawPlainGoal: 'case right\n⊢ Q',
        errorMessage: null,
        origin: 'static-example',
        capturedAt: now,
      },
      pedagogicalNote: makeNote(
        'br-n2',
        language === 'fr' ? 'Branche gauche résolue' : 'Left branch solved',
        language === 'fr'
          ? 'Exemple statique : exact hP ferme le sous-but gauche ; il reste ⊢ Q.'
          : 'Static example: exact hP closes the left subgoal; ⊢ Q remains.',
      ),
    },
    {
      step: {
        id: 'br-step-3',
        index: 3,
        range: { start: { line: 4, character: 2 }, end: { line: 4, character: 12 } },
        tacticSource: 'exact hQ',
        goalsBeforeCount: 1,
        goalsAfterCount: 0,
        availability: 'available',
        origin: 'static-example',
      },
      snapshot: {
        id: 'br-snap-3',
        documentUri: uri,
        documentVersion: 1,
        position: { line: 4, character: 12 },
        availability: 'available',
        goals: [],
        termGoalText: null,
        rawPlainGoal: 'no goals',
        errorMessage: null,
        origin: 'static-example',
        capturedAt: now,
      },
      pedagogicalNote: makeNote(
        'br-n3',
        language === 'fr' ? 'Toutes les branches fermées' : 'All branches closed',
        language === 'fr'
          ? 'Exemple statique : exact hQ clôture la seconde branche.'
          : 'Static example: exact hQ closes the second branch.',
      ),
    },
  ];

  const steps = rawSteps.map((entry, idx) => ({
    ...entry,
    diff: computeStepContextDiff(idx > 0 ? rawSteps[idx - 1]!.snapshot : null, entry.snapshot),
  }));

  return {
    id: 'static-showcase-conj-branching-demo',
    documentUri: uri,
    documentVersion: 1,
    theoremName: 'conj_branching_demo',
    availability: 'available',
    origin: 'static-example',
    capturedAt: now,
    dependencies: [],
    steps,
    graph: deriveProofGraphFromTimeline(steps, 'static-example'),
  };
}
