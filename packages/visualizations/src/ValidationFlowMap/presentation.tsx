import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Box,
  CheckCircle2,
  CircleDashed,
  EyeOff,
  FileCode2,
  FunctionSquare,
  HelpCircle,
  Library,
  MinusCircle,
  Package,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Target,
  Wrench,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import type {
  FlowDependencyInfo,
  FlowEdge,
  FlowNode,
  FlowOutcome,
  FlowStatus,
  ProjectGraph,
  ValidationFlow,
} from '@lvl/proof-model';

interface StatusStyle {
  icon: LucideIcon;
  text: string;
  border: string;
}

/** Every status has its own icon and wording: colour is never the only cue. */
export const STATUS_STYLES: Record<FlowStatus, StatusStyle> = {
  validated: {
    icon: CheckCircle2,
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-l-emerald-600 dark:border-l-emerald-400',
  },
  'in-progress': {
    icon: CircleDashed,
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-l-blue-600 dark:border-l-blue-400',
  },
  error: {
    icon: XCircle,
    text: 'text-red-700 dark:text-red-300',
    border: 'border-l-red-600 dark:border-l-red-400',
  },
  warning: {
    icon: AlertTriangle,
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-l-amber-500 dark:border-l-amber-400',
  },
  unverified: {
    icon: HelpCircle,
    text: 'text-slate-600 dark:text-slate-300',
    border: 'border-l-slate-400 dark:border-l-slate-500',
  },
  'not-applicable': {
    icon: MinusCircle,
    text: 'text-slate-600 dark:text-slate-300',
    border: 'border-l-slate-300 dark:border-l-slate-600',
  },
  pedagogical: {
    icon: BookOpen,
    text: 'text-violet-700 dark:text-violet-300',
    border: 'border-l-violet-500 dark:border-l-violet-400',
  },
  ai: {
    icon: Sparkles,
    text: 'text-fuchsia-700 dark:text-fuchsia-300',
    border: 'border-l-fuchsia-500 dark:border-l-fuchsia-400',
  },
};

/** Outcome of a stage or of a check. */
export const OUTCOME_STYLES: Record<FlowOutcome, StatusStyle> = {
  confirmed: STATUS_STYLES.validated,
  pending: STATUS_STYLES['in-progress'],
  failed: STATUS_STYLES.error,
  'not-observable': { ...STATUS_STYLES.unverified, icon: EyeOff },
  'not-applicable': STATUS_STYLES['not-applicable'],
};

export const KIND_ICONS: Record<FlowNode['kind'], LucideIcon> = {
  library: Library,
  module: Package,
  file: FileCode2,
  theorem: ScrollText,
  function: FunctionSquare,
  definition: Box,
  goal: Target,
  step: Wrench,
  validation: ShieldCheck,
};

export const FlowStatusBadge: React.FC<{ status: FlowStatus; t: FlowDictionary }> = ({
  status,
  t,
}) => {
  const { icon: Icon, text } = STATUS_STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${text}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {t.statuses[status]}
    </span>
  );
};

export function dependencyOf(node: FlowNode): FlowDependencyInfo | undefined {
  return node.kind === 'theorem' || node.kind === 'definition' ? node.dependency : undefined;
}

/** Nodes that only gather dependencies. */
export const isGroup = (node: FlowNode): boolean =>
  node.kind === 'library' || node.kind === 'module' || node.kind === 'file';

export function relationLabel(edge: FlowEdge, t: FlowDictionary): string {
  return edge.kind === 'proof' || edge.kind === 'dependency'
    ? t.relations[edge.relation]
    : edge.kind === 'import'
      ? t.relations.imports
      : t.kinds.relation;
}

export function usageLabel(dependency: FlowDependencyInfo, t: FlowDictionary): string {
  return t.usages[!dependency.inProof ? 'statement' : dependency.inStatement ? 'both' : 'proof'];
}

export function kindLabel(node: FlowNode, t: FlowDictionary): string {
  const dependency = dependencyOf(node);
  if (dependency) {
    return t.constantKinds[dependency.constantKind];
  }
  return node.kind === 'goal' && node.isInitial ? t.kinds.initialGoal : t.kinds[node.kind];
}

export function nodeTitle(node: FlowNode, t: FlowDictionary): string {
  return node.kind === 'validation'
    ? t.statuses[node.status]
    : node.kind === 'goal'
      ? `⊢ ${node.targetText}`
      : node.label;
}

/** Explanation of an element, which depends on the map it is on. */
export function readingOf(
  map: ValidationFlow | ProjectGraph,
  node: FlowNode | undefined,
  t: FlowDictionary,
): string {
  const { reading } = t;
  if (!node) {
    return reading.edge;
  }
  switch (node.kind) {
    case 'file':
      return 'scope' in map
        ? map.scope === 'project'
          ? reading.projectFile
          : reading.otherFile
        : reading.group;
    case 'library':
      return 'scope' in map ? reading.library : reading.group;
    case 'module':
      return 'scope' in map ? reading.missingModule : reading.group;
    case 'theorem':
    case 'definition':
      return 'scope' in map
        ? reading.declaration
        : node.dependency
          ? reading.dependency
          : reading[node.kind];
    case 'function':
      return '';
    default:
      return reading[node.kind];
  }
}

/** One line telling what happened to the element. */
export function nodeSummary(node: FlowNode, t: FlowDictionary): string {
  switch (node.kind) {
    case 'goal':
      // Sibling goals often share their statement: Lean's case name tells them apart.
      return node.userName
        ? `${node.userName} · ${t.lifecycles[node.lifecycle]}`
        : t.lifecycles[node.lifecycle];
    case 'step':
      return t.effects[node.effect];
    case 'theorem':
    case 'definition':
      return node.dependency
        ? `${node.dependency.moduleName ?? t.inspector.thisFile}`
        : (node.keyword ?? '');
    case 'validation':
      return node.label;
    default:
      return '';
  }
}

export const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
