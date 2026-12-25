import type {
  ConfidenceLevel,
  DataOrigin,
  Diagnostic,
  DocumentDeclaration,
  DocumentPosition,
  DocumentRange,
} from './types';
import { staleStages } from './validationStages';

/**
 * Typed model of the Validation Flow Map.
 *
 * `buildValidationFlow` emits theorem/definition, goal, step and validation nodes
 * joined by `ProofEdge`s. `attachDependencies` adds, on demand, the constants Lean
 * reports as used, grouped by file or library and module. `buildProjectGraph` and
 * `buildFileGraph` make the maps of a whole project and of a whole file. Function
 * nodes and pedagogical edges are only declared: nothing fabricates them.
 */

/** The five provenance families. They are never merged with one another. */
export type FlowProvenanceCategory =
  'lean-direct' | 'lean-computed' | 'pedagogical' | 'unavailable' | 'ai-proposal';

/** Lean request an element was read from. */
export type FlowSource =
  | 'documentSymbol'
  | 'semanticTokens'
  | 'hover'
  | 'interactiveGoals'
  | 'diagnostics'
  | 'fileProgress'
  | 'documentText'
  | 'leanEnvironment'
  | 'commandMessages'
  | 'kernelReplay'
  | 'fileHeader'
  | 'projectFiles';

/** Deterministic rule turning Lean answers into an element (localized in the UI). */
export type FlowRule =
  | 'reported-by-lean'
  | 'block-initial-goal'
  | 'goal-removed-by-step'
  | 'goal-added-by-step'
  | 'goal-first-seen-after-step'
  | 'goal-first-seen-inside-step'
  | 'goal-unchanged-by-step'
  | 'step-inside-declaration'
  | 'goal-origin-unobserved'
  | 'diagnostics-verdict'
  | 'environment-verdict'
  | 'constant-in-term'
  | 'constants-grouped'
  | 'module-membership'
  | 'file-in-project'
  | 'import-in-header'
  | 'imports-grouped'
  | 'module-lookup'
  | 'constant-in-declaration'
  | 'reference-in-source'
  | 'stage-from-server'
  | 'stage-from-analysis'
  | 'stage-from-kernel'
  | 'stage-unobserved';

export interface FlowProvenance {
  category: FlowProvenanceCategory;
  origin: DataOrigin;
  sources: FlowSource[];
  rule: FlowRule;
}

export type FlowStatus =
  | 'validated'
  | 'in-progress'
  | 'error'
  | 'warning'
  | 'unverified'
  | 'not-applicable'
  | 'pedagogical'
  | 'ai';

/** Why an element carries its status (localized in the UI). */
export type FlowStatusReason =
  | 'accepted-by-lean'
  | 'accepted-with-warnings'
  | 'elaborating'
  | 'elaboration-failed'
  | 'errors-in-declaration'
  | 'not-elaborated'
  | 'uses-sorry'
  | 'prior-problems'
  | 'adjacent-error'
  | 'lean-error-here'
  | 'lean-warning-here'
  | 'observed-state'
  | 'goal-open'
  | 'goal-admitted'
  | 'goal-abandoned'
  | 'closure-unobserved'
  | 'step-unobserved'
  | 'step-after-error'
  | 'stale'
  | 'not-a-proof'
  | 'accepted-despite-neighbours'
  | 'sorry-in-dependency'
  | 'non-standard-axioms'
  | 'accepted-dependency'
  | 'dependency-uses-sorry'
  | 'dependency-sorry-unknown'
  | 'dependency-refused-by-kernel'
  | 'kernel-refused'
  | 'kernel-refused-dependency'
  | 'kernel-bypass-undecided'
  | 'kernel-refused-unlocated'
  | 'non-standard-axiom'
  | 'grouping'
  | 'grouping-reservation'
  | 'no-constant'
  | 'file-not-checked'
  | 'file-unreadable'
  | 'header-error'
  | 'imports-missing-module'
  | 'module-not-found'
  | 'import-resolved';

/** Where the analysed declaration uses a constant. The two are never merged. */
export interface FlowUsage {
  inStatement: boolean;
  inProof: boolean;
}

/** Present on the nodes of constants the analysed declaration uses. */
export interface FlowDependencyInfo extends FlowUsage {
  constantKind: LeanConstantKind;
  /** Null for a constant declared in the analysed file. */
  moduleName: string | null;
  /** Null when it was not determined in time. */
  usesSorry: boolean | null;
}

export type LeanConstantKind =
  | 'theorem'
  | 'def'
  | 'axiom'
  | 'inductive'
  | 'constructor'
  | 'recursor'
  | 'opaque'
  | 'quotient'
  | 'unknown';

export interface FlowElementBase {
  /** Stable across re-synchronizations as long as the element itself survives. */
  id: string;
  label: string;
  status: FlowStatus;
  statusReason: FlowStatusReason;
  provenance: FlowProvenance;
  confidence: ConfidenceLevel;
  documentVersion: number;
  capturedAt: string;
}

export interface FlowNodeBase extends FlowElementBase {
  filePath: string | null;
  range: DocumentRange | null;
  /** Exact source slice of the analysed document version. */
  code: string | null;
  diagnosticIds: string[];
}

export interface LibraryNode extends FlowNodeBase {
  kind: 'library';
}
export interface ModuleNode extends FlowNodeBase {
  kind: 'module';
  moduleName: string;
}
export interface FileNode extends FlowNodeBase {
  kind: 'file';
}
export interface TheoremNode extends FlowNodeBase {
  kind: 'theorem';
  qualifiedName: string;
  keyword: string;
  dependency?: FlowDependencyInfo;
  signatureText: string | null;
  proofStyle: 'tactic' | 'term' | 'unknown';
}
export interface FunctionNode extends FlowNodeBase {
  kind: 'function';
  qualifiedName: string;
  signatureText: string | null;
}
export interface DefinitionNode extends FlowNodeBase {
  kind: 'definition';
  qualifiedName: string;
  keyword: string | null;
  dependency?: FlowDependencyInfo;
  signatureText: string | null;
}

export interface FlowHypothesis {
  names: string[];
  typeText: string;
  valueText: string | null;
  isInstance: boolean;
}

/**
 * - `transformed`: a step replaced it by other goals.
 * - `closed`: a step removed it and left nothing behind.
 * - `open`: still reported by Lean, no step removed it.
 * - `admitted`: removed by `sorry`.
 * - `abandoned`: removed while Lean reported an error on the step.
 * - `unobserved`: its closure could not be observed.
 */
export type FlowGoalLifecycle =
  'transformed' | 'closed' | 'open' | 'admitted' | 'abandoned' | 'unobserved';

export interface ProofGoalNode extends FlowNodeBase {
  kind: 'goal';
  mvarId: string;
  userName: string | null;
  hypotheses: FlowHypothesis[];
  targetText: string;
  lifecycle: FlowGoalLifecycle;
  isInitial: boolean;
}

export type FlowStepEffect = 'transforms' | 'closes' | 'no-change' | 'unobserved';

export interface ProofStepNode extends FlowNodeBase {
  kind: 'step';
  keyword: string;
  /** Tactic documentation returned by Lean's hover (not written by this app). */
  leanDocumentation: string | null;
  goalsBefore: number | null;
  goalsAfter: number | null;
  effect: FlowStepEffect;
  /** First line of the structuring tactics (`first`, `case`…) around this step. */
  enclosing: string[];
  /** False when Lean gave no syntax range and only the keyword is located. */
  rangeIsExact: boolean;
}

export type FlowOutcome = 'confirmed' | 'pending' | 'failed' | 'not-observable' | 'not-applicable';

/**
 * Stages a declaration goes through in Lean. Their order is a simplification: Lean
 * parses and elaborates command by command, and resolves names while elaborating.
 */
export type FlowStageId =
  'reading' | 'parsing' | 'resolution' | 'elaboration' | 'term' | 'kernel' | 'diagnostics';

/** Why a stage has its outcome (localized in the UI). */
export type FlowStageReason =
  | 'imports-loaded'
  | 'header-failed'
  | 'stopped-before'
  | 'elaborating'
  | 'no-error-reported'
  | 'errors-reported'
  | 'needs-analysis'
  | 'origin-needs-analysis'
  | 'analysing'
  | 'not-located'
  | 'parsed'
  | 'syntax-errors'
  | 'partial-syntax'
  | 'names-resolved'
  | 'unknown-names'
  | 'names-after-error'
  | 'names-not-marked'
  | 'elaborated'
  | 'elaboration-errors'
  | 'elaboration-unknown-names'
  | 'term-complete'
  | 'term-with-hole'
  | 'no-body'
  | 'no-term-after-error'
  | 'no-constant'
  | 'kernel-accepted'
  | 'kernel-refused'
  | 'kernel-refused-dependency'
  | 'kernel-undecided'
  | 'incomplete-proof'
  | 'stale';

/** Message of Lean explaining a stage, never rewritten. */
export interface FlowStageMessage {
  /** Null for the kernel, which knows terms and not their source. */
  position: DocumentPosition | null;
  text: string;
  severity: 'error' | 'warning';
}

export interface FlowStage {
  id: FlowStageId;
  outcome: FlowOutcome;
  reason: FlowStageReason;
  provenance: FlowProvenance;
  messages: FlowStageMessage[];
  /** Constant the kernel refused, when there is one. */
  constantName: string | null;
}

export type FlowCheckId =
  | 'elaboration'
  | 'diagnostics'
  | 'sorry'
  | 'prior-declarations'
  | 'proof-term'
  | 'kernel'
  | 'transitive-axioms';

export interface FlowCheck {
  id: FlowCheckId;
  outcome: FlowOutcome;
}

export interface FlowAxiom {
  name: string;
  /** One of the three axioms Lean's own library is built on. */
  standard: boolean;
}

export interface ValidationNode extends FlowNodeBase {
  kind: 'validation';
  errorCount: number;
  warningCount: number;
  checks: FlowCheck[];
  /** Transitive axioms; absent as long as the dependencies were not analysed. */
  axioms?: FlowAxiom[];
}

export type FlowNode =
  | LibraryNode
  | ModuleNode
  | FileNode
  | TheoremNode
  | FunctionNode
  | DefinitionNode
  | ProofGoalNode
  | ProofStepNode
  | ValidationNode;

export interface FlowEdgeBase extends FlowElementBase {
  from: string;
  to: string;
  /** Modules or constants this relation stands for, on the maps that group them. */
  names?: string[];
}
export type ProofEdgeRelation =
  'states' | 'consumes' | 'produces' | 'applies-to' | 'contains' | 'verdict';
export interface ProofEdge extends FlowEdgeBase {
  kind: 'proof';
  relation: ProofEdgeRelation;
}
export type DependencyEdgeRelation =
  | 'used-in-statement'
  | 'used-in-proof'
  | 'used-in-both'
  /** Named in the source of a mutual member, not in its compiled term. */
  | 'called-in-source'
  | 'groups';
export interface DependencyEdge extends FlowEdgeBase {
  kind: 'dependency';
  relation: DependencyEdgeRelation;
}
export interface ImportEdge extends FlowEdgeBase {
  kind: 'import';
}
export interface PedagogicalEdge extends FlowEdgeBase {
  kind: 'pedagogical';
}
export type FlowEdge = ProofEdge | DependencyEdge | ImportEdge | PedagogicalEdge;

export type FlowElaboration = 'complete' | 'in-progress' | 'failed';

export type FlowLimitation =
  | 'term-proof'
  | 'goals-unavailable'
  | 'tactics-truncated'
  | 'unobserved-steps'
  | 'unobserved-goal-origin'
  | 'unobserved-closure'
  | 'iterations-merged'
  | 'approximate-ranges'
  | 'dependencies-truncated'
  | 'sorry-origin-unknown'
  | 'init-hidden'
  | 'files-truncated'
  | 'libraries-hidden'
  | 'declarations-without-constant'
  | 'declarations-truncated'
  | 'declarations-outside-outline'
  | 'kernel-undecided'
  | 'environment-not-equivalent'
  | 'environment-unknown'
  | 'project-changed-since-open'
  | 'kernel-skipped-by-lake'
  | 'kernel-libraries-trusted'
  | 'kernel-imports-unchecked'
  | 'kernel-project-modules-unknown'
  | 'kernel-refused-unlocated';

/** What a map counts, so that the reader knows what it does and does not show. */
export type CoverageItem =
  /** Files of the project shown, out of those found. */
  | 'files-shown'
  | 'files-unreadable'
  | 'files-header-error'
  /** Declarations of the file shown, out of those Lean or its outline reported. */
  | 'declarations-shown'
  | 'declarations-without-constant'
  /** Declarations whose kernel check: accepted, refused, undecided. */
  | 'kernel-accepted'
  | 'kernel-refused'
  | 'kernel-undecided'
  /** Constants used by the declaration shown, out of those found. */
  | 'dependencies-shown'
  | 'dependencies-sorry-unknown';

export interface CoverageEntry {
  id: CoverageItem;
  count: number;
  /** For "count out of total". */
  total?: number;
}

/** What every map has in common, whatever its scope. */
export interface FlowGraph {
  freshness: 'current' | 'stale';
  nodes: FlowNode[];
  edges: FlowEdge[];
  diagnostics: Diagnostic[];
  limitations: FlowLimitation[];
  /** What the map counts; absent until something was analysed. */
  coverage?: CoverageEntry[];
  /** Only on the map of one declaration. */
  stages?: FlowStage[];
}

export interface ValidationFlow extends FlowGraph {
  schemaVersion: 1;
  id: string;
  documentUri: string;
  relativePath: string;
  documentVersion: number;
  declaration: DocumentDeclaration;
  /** Index among the declarations of the file sharing this name (`example`…). */
  occurrence: number;
  elaboration: FlowElaboration;
  stages: FlowStage[];
  rootNodeId: string;
  /** Present once the dependencies of this version were analysed. */
  dependencies?: { total: number; shown: number; leanVersion: string };
  capturedAt: string;
}

/** Keywords that introduce a statement to prove. */
const PROVABLE_KEYWORDS: ReadonlySet<string> = new Set(['theorem', 'lemma', 'example']);

/** Only Lean-tokenized `theorem`/`lemma`/`example` declarations are proofs. */
export function isProvableDeclaration(decl: Pick<DocumentDeclaration, 'keyword'>): boolean {
  return Boolean(decl.keyword && PROVABLE_KEYWORDS.has(decl.keyword));
}

export function isSorryWarning(diagnostic: Pick<Diagnostic, 'severity' | 'message'>): boolean {
  return (
    diagnostic.severity === 'warning' && /declaration uses ['`‘]sorry['`’]/.test(diagnostic.message)
  );
}

/**
 * Downgrades a flow whose source changed. The graph stays readable, but nothing
 * keeps a status Lean has not confirmed for the new content.
 */
export function markFlowStale<T extends FlowGraph>(flow: T): T {
  if (flow.freshness === 'stale') {
    return flow;
  }
  const downgrade = <E extends FlowElementBase>(element: E): E =>
    element.status === 'not-applicable' ||
    element.status === 'pedagogical' ||
    element.status === 'ai'
      ? element
      : { ...element, status: 'unverified', statusReason: 'stale' };
  return {
    ...flow,
    ...(flow.stages ? { stages: staleStages(flow.stages) } : {}),
    freshness: 'stale',
    nodes: flow.nodes.map((node) =>
      node.kind === 'validation'
        ? {
            ...downgrade(node),
            checks: node.checks.map((check) =>
              check.outcome === 'not-observable' || check.outcome === 'not-applicable'
                ? check
                : { ...check, outcome: 'pending' as const },
            ),
          }
        : downgrade(node),
    ),
    edges: flow.edges.map(downgrade),
  };
}
