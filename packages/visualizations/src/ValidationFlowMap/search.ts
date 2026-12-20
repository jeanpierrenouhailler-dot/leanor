import type { FlowDictionary } from '@lvl/i18n';
import type { FlowNode, FlowStatus, FlowProvenanceCategory } from '@lvl/proof-model';
import { dependencyOf, isGroup, kindLabel, nodeSummary, nodeTitle } from './presentation';

/** Families of elements a reader may want to isolate. */
export type FlowFamily = 'declaration' | 'goal' | 'step' | 'validation' | 'dependency' | 'group';

/** An empty list of values means "no restriction", never "nothing". */
export interface FlowFilters {
  query: string;
  families: ReadonlySet<FlowFamily>;
  statuses: ReadonlySet<FlowStatus>;
  provenances: ReadonlySet<FlowProvenanceCategory>;
}

export const NO_FILTERS: FlowFilters = {
  query: '',
  families: new Set(),
  statuses: new Set(),
  provenances: new Set(),
};

export const hasFilters = (filters: FlowFilters): boolean =>
  filters.query.trim() !== '' ||
  filters.families.size + filters.statuses.size + filters.provenances.size > 0;

export function familyOf(node: FlowNode): FlowFamily {
  if (isGroup(node)) {
    return 'group';
  }
  if (dependencyOf(node)) {
    return 'dependency';
  }
  return node.kind === 'goal' || node.kind === 'step' || node.kind === 'validation'
    ? node.kind
    : 'declaration';
}

/** Ignores case and the accents of Latin letters, but keeps `≠` apart from `=`. */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\u00c0-\u024f]/g, (letter) =>
      letter.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
    );

/** What the reader can see of an element, on the map or in its details. */
function textOf(node: FlowNode, t: FlowDictionary): string {
  const parts = [kindLabel(node, t), nodeTitle(node, t), node.label, nodeSummary(node, t)];
  if (node.kind === 'goal') {
    parts.push(...node.hypotheses.map((h) => `${h.names.join(' ')} : ${h.typeText}`));
  } else if (node.kind === 'step') {
    parts.push(node.code ?? '');
  } else if ('signatureText' in node) {
    // Not the code: that of a theorem holds its whole proof and would always match.
    parts.push(node.signatureText ?? '');
  }
  return normalize(parts.join('\n'));
}

/** Elements meeting every criterion, in the given order. */
export function matchNodes(
  nodes: readonly FlowNode[],
  filters: FlowFilters,
  t: FlowDictionary,
): FlowNode[] {
  const words = normalize(filters.query).split(/\s+/).filter(Boolean);
  const allows = <T>(allowed: ReadonlySet<T>, value: T) => allowed.size === 0 || allowed.has(value);
  return nodes.filter((node) => {
    if (
      !allows(filters.families, familyOf(node)) ||
      !allows(filters.statuses, node.status) ||
      !allows(filters.provenances, node.provenance.category)
    ) {
      return false;
    }
    if (words.length === 0) {
      return true;
    }
    const text = textOf(node, t);
    return words.every((word) => text.includes(word));
  });
}
