import type { FlowHypothesis, FlowNode, ProofGoalNode, ValidationFlow } from './validationFlow';

/** Kind of element an AI explanation is about. Mirrors the bridge's `AI_FOCUS_KINDS`. */
export type FlowAiFocus = 'declaration' | 'constant' | 'goal' | 'step' | 'verdict';

/**
 * What the assistant receives about one element of a validation map: only data
 * Lean reported for that element, within the limits the bridge accepts.
 */
export interface FlowAiRequest {
  language: 'fr' | 'en';
  focus: FlowAiFocus;
  targetId: string;
  theoremName: string | null;
  tacticSource: string | null;
  goalText: string | null;
  hypotheses: string[];
  codeSnippet: string | null;
  diagnostics: string[];
  verificationStatus: string | null;
}

const LIMITS = {
  name: 200,
  tactic: 300,
  goal: 2000,
  code: 2500,
  status: 100,
  hypothesis: 300,
  hypotheses: 20,
  diagnostic: 400,
  diagnostics: 10,
  target: 300,
};

const cut = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

const hypothesisText = (h: FlowHypothesis) =>
  cut(
    `${h.names.join(' ')} : ${h.typeText}${h.valueText ? ` := ${h.valueText}` : ''}`,
    LIMITS.hypothesis,
  );

const goalText = (goal: ProofGoalNode) =>
  `${goal.userName ? `case ${goal.userName}\n` : ''}⊢ ${goal.targetText}`;

/** The kind of explanation an element allows; null for maps of files and projects. */
export function aiFocusOf(node: FlowNode, flow: ValidationFlow): FlowAiFocus | null {
  switch (node.kind) {
    case 'goal':
      return 'goal';
    case 'step':
      return 'step';
    case 'validation':
      return 'verdict';
    case 'theorem':
    case 'definition':
    case 'function':
      if (node.id === flow.rootNodeId) {
        return 'declaration';
      }
      return 'dependency' in node && node.dependency ? 'constant' : null;
    default:
      return null;
  }
}

/**
 * The request for an explanation of `nodeId`, or null when the element cannot
 * be explained: unknown, of a kind without Lean data, or on a stale map.
 */
export function buildFlowAiRequest(
  flow: ValidationFlow,
  nodeId: string,
  language: 'fr' | 'en',
): FlowAiRequest | null {
  const node = flow.nodes.find((candidate) => candidate.id === nodeId);
  const root = flow.nodes.find((candidate) => candidate.id === flow.rootNodeId);
  if (!node || flow.freshness !== 'current') {
    return null;
  }
  const focus = aiFocusOf(node, flow);
  if (!focus) {
    return null;
  }
  const rootName = root && 'qualifiedName' in root ? root.qualifiedName : (root?.label ?? null);

  // Goals tied to the element by a relation the map holds (from Lean's answers).
  const linkedGoals = flow.edges
    .filter((edge) => edge.kind === 'proof' && (edge.from === node.id || edge.to === node.id))
    .map((edge) => flow.nodes.find((n) => n.id === (edge.from === node.id ? edge.to : edge.from)))
    .filter((n): n is ProofGoalNode => n?.kind === 'goal');
  const goals = node.kind === 'goal' ? [node] : linkedGoals;
  const hypotheses = (node.kind === 'goal' ? node.hypotheses : (goals[0]?.hypotheses ?? []))
    .slice(0, LIMITS.hypotheses)
    .map(hypothesisText);

  let code = node.code;
  if (focus === 'constant' && 'signatureText' in node) {
    code = node.signatureText ? `${node.label} : ${node.signatureText}` : node.label;
  }
  if (focus === 'verdict' && node.kind === 'validation' && node.axioms) {
    code = `Axioms reported by Lean: ${node.axioms.map((a) => a.name).join(', ') || 'none'}`;
  }
  if (!code && root?.code && focus !== 'constant') {
    code = root.code;
  }

  const ownDiagnostics = new Set(node.diagnosticIds);
  const diagnostics = flow.diagnostics
    .filter((d) =>
      focus === 'declaration' || focus === 'verdict' ? true : ownDiagnostics.has(d.id),
    )
    .slice(0, LIMITS.diagnostics)
    .map((d) => cut(`${d.severity}: ${d.message}`, LIMITS.diagnostic));

  return {
    language,
    focus,
    targetId: cut(node.id, LIMITS.target),
    theoremName: rootName ? cut(rootName, LIMITS.name) : null,
    tacticSource:
      node.kind === 'step' && node.code ? cut(node.code.split('\n')[0]!, LIMITS.tactic) : null,
    goalText: goals.length > 0 ? cut(goals.map(goalText).join('\n\n'), LIMITS.goal) : null,
    hypotheses,
    codeSnippet: code ? cut(code, LIMITS.code) : null,
    diagnostics,
    verificationStatus: cut(`${node.status} (${node.statusReason})`, LIMITS.status),
  };
}
