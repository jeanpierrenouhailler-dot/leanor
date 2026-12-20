import type { FlowEdge, FlowNode, ProjectGraph, ValidationFlow } from '@lvl/proof-model';
import type { FlowSelection } from './types';

export const FLOW_NODE_WIDTH = 232;
export const FLOW_NODE_HEIGHT = 92;
const GAP_X = 28;
const GAP_Y = 52;
/** Wider: relations of a graph cross each other. */
const GRAPH_GAP_Y = 84;

/** Above this many nodes, deep branches start collapsed. */
export const AUTO_COLLAPSE_THRESHOLD = 200;
const AUTO_COLLAPSE_TARGET = 120;

export interface FlowLayoutNode {
  node: FlowNode;
  x: number;
  y: number;
  depth: number;
  parentId: string | null;
  /** Spanning-tree children, including the hidden ones. */
  childIds: string[];
  collapsed: boolean;
  /** Nodes hidden below this one when it is collapsed. */
  hiddenCount: number;
}

export interface FlowLayout {
  /** `tree`: one proof, read from its root. `layers`: users above what they use. */
  mode: 'tree' | 'layers';
  /** Visible nodes in reading order (parents before children). */
  nodes: FlowLayoutNode[];
  byId: ReadonlyMap<string, FlowLayoutNode>;
  edges: FlowEdge[];
  width: number;
  height: number;
}

interface FlowTree {
  roots: string[];
  parents: Map<string, string | null>;
  children: Map<string, string[]>;
  depths: Map<string, number>;
  /** Parents before children. */
  order: string[];
}

/**
 * Spanning tree used for placement and navigation only: the first relation
 * reaching a node gives its parent. Every relation is still drawn. Iterative,
 * since the depth grows with the length of the proof.
 */
function buildTree(flow: ValidationFlow): FlowTree {
  const ids = new Set(flow.nodes.map((node) => node.id));
  const outgoing = new Map<string, string[]>();
  for (const edge of flow.edges) {
    if (ids.has(edge.from) && ids.has(edge.to)) {
      outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge.to]);
    }
  }
  const tree: FlowTree = {
    roots: [],
    parents: new Map(),
    children: new Map(),
    depths: new Map(),
    order: [],
  };
  const explore = (root: string) => {
    if (tree.parents.has(root)) {
      return;
    }
    tree.roots.push(root);
    tree.parents.set(root, null);
    tree.depths.set(root, 0);
    const stack = [root];
    while (stack.length > 0) {
      const id = stack.pop()!;
      tree.order.push(id);
      const children: string[] = [];
      for (const child of outgoing.get(id) ?? []) {
        if (!tree.parents.has(child)) {
          tree.parents.set(child, id);
          tree.depths.set(child, tree.depths.get(id)! + 1);
          children.push(child);
        }
      }
      // The verdict closes the reading of the proof: keep it last.
      children.sort((a, b) => Number(a === 'validation') - Number(b === 'validation'));
      tree.children.set(id, children);
      for (let i = children.length - 1; i >= 0; i -= 1) {
        stack.push(children[i]!);
      }
    }
  };
  if (ids.has(flow.rootNodeId)) {
    explore(flow.rootNodeId);
  }
  // Never drop a node: anything unreachable is laid out next to the root.
  flow.nodes.forEach((node) => explore(node.id));
  return tree;
}

/** Every node in reading order, and the collapsed branches hiding one of them. */
export function readingOrder(flow: ValidationFlow): {
  ids: string[];
  ancestorsOf: (id: string) => string[];
} {
  const tree = buildTree(flow);
  return {
    ids: tree.order,
    ancestorsOf: (id) => {
      const ancestors: string[] = [];
      for (let up = tree.parents.get(id) ?? null; up !== null; up = tree.parents.get(up) ?? null) {
        ancestors.push(up);
      }
      return ancestors;
    },
  };
}

/** Branches collapsed at first so that a large proof stays readable. */
export function initialCollapsedNodes(flow: ValidationFlow): string[] {
  if (flow.nodes.length <= AUTO_COLLAPSE_THRESHOLD) {
    return [];
  }
  const tree = buildTree(flow);
  const perDepth: number[] = [];
  for (const depth of tree.depths.values()) {
    perDepth[depth] = (perDepth[depth] ?? 0) + 1;
  }
  let shown = 0;
  let limit = 0;
  while (limit < perDepth.length && shown + perDepth[limit]! <= AUTO_COLLAPSE_TARGET) {
    shown += perDepth[limit]!;
    limit += 1;
  }
  const cut = Math.max(1, limit - 1);
  return tree.order.filter(
    (id) => tree.depths.get(id) === cut && (tree.children.get(id) ?? []).length > 0,
  );
}

/** Places the visible nodes as a top-down tidy tree. */
export function layoutFlow(flow: ValidationFlow, collapsed: ReadonlySet<string>): FlowLayout {
  const tree = buildTree(flow);
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));

  const descendants = new Map<string, number>();
  for (let i = tree.order.length - 1; i >= 0; i -= 1) {
    const id = tree.order[i]!;
    descendants.set(
      id,
      tree.children.get(id)!.reduce((sum, child) => sum + 1 + descendants.get(child)!, 0),
    );
  }

  const hidden = new Set<string>();
  const visible: string[] = [];
  for (const id of tree.order) {
    const parent = tree.parents.get(id) ?? null;
    if (parent !== null && (hidden.has(parent) || collapsed.has(parent))) {
      hidden.add(id);
    } else {
      visible.push(id);
    }
  }

  // Leaves take the next free column; a parent is centred above its children.
  const column = new Map<string, number>();
  let nextColumn = 0;
  const isOpen = (id: string) => !collapsed.has(id) && tree.children.get(id)!.length > 0;
  for (const id of visible) {
    if (!isOpen(id)) {
      column.set(id, nextColumn);
      nextColumn += 1;
    }
  }
  for (let i = visible.length - 1; i >= 0; i -= 1) {
    const id = visible[i]!;
    if (isOpen(id)) {
      const children = tree.children.get(id)!;
      column.set(id, (column.get(children[0]!)! + column.get(children.at(-1)!)!) / 2);
    }
  }

  let maxDepth = 0;
  const nodes = visible.map((id): FlowLayoutNode => {
    const depth = tree.depths.get(id)!;
    maxDepth = Math.max(maxDepth, depth);
    const isCollapsed = collapsed.has(id) && tree.children.get(id)!.length > 0;
    return {
      node: nodeById.get(id)!,
      x: column.get(id)! * (FLOW_NODE_WIDTH + GAP_X),
      y: depth * (FLOW_NODE_HEIGHT + GAP_Y),
      depth,
      parentId: tree.parents.get(id) ?? null,
      childIds: tree.children.get(id)!,
      collapsed: isCollapsed,
      hiddenCount: isCollapsed ? descendants.get(id)! : 0,
    };
  });
  const byId = new Map(nodes.map((item) => [item.node.id, item]));
  return {
    mode: 'tree',
    nodes,
    byId,
    edges: flow.edges.filter((edge) => byId.has(edge.from) && byId.has(edge.to)),
    width: Math.max(1, nextColumn) * (FLOW_NODE_WIDTH + GAP_X) - GAP_X,
    height: (maxDepth + 1) * (FLOW_NODE_HEIGHT + GAP_Y) - GAP_Y,
  };
}

/** Keeps the map about as wide as the window, whatever the number of nodes. */
const rowSize = (count: number) => Math.max(4, Math.ceil(Math.sqrt(count * 1.5)));

/**
 * Places a graph without a root: every node stands below the ones that use it.
 * Isolated nodes come last. Relations closing a cycle (mutual declarations) are
 * drawn, but do not count for the placement.
 */
export function layoutGraph(graph: Pick<ProjectGraph, 'nodes' | 'edges'>): FlowLayout {
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
  const edges = graph.edges.filter((edge) => nodeById.has(edge.from) && nodeById.has(edge.to));
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  for (const { from, to } of edges) {
    outgoing.set(from, [...(outgoing.get(from) ?? []), to]);
    incoming.set(to, [...(incoming.get(to) ?? []), from]);
  }

  // Depth-first search, iterative: a chain may be as long as the file.
  const state = new Map<string, 'open' | 'done'>();
  const order: string[] = [];
  const kept = new Map<string, string[]>();
  for (const start of graph.nodes) {
    const stack = state.has(start.id) ? [] : [{ id: start.id, next: 0 }];
    if (stack.length > 0) {
      state.set(start.id, 'open');
    }
    while (stack.length > 0) {
      const top = stack.at(-1)!;
      const child = outgoing.get(top.id)?.[top.next];
      if (child === undefined) {
        state.set(top.id, 'done');
        order.push(top.id);
        stack.pop();
        continue;
      }
      top.next += 1;
      if (state.get(child) !== 'open') {
        kept.set(top.id, [...(kept.get(top.id) ?? []), child]);
        if (!state.has(child)) {
          state.set(child, 'open');
          stack.push({ id: child, next: 0 });
        }
      }
    }
  }
  order.reverse();
  const layer = new Map<string, number>(order.map((id) => [id, 0]));
  for (const id of order) {
    for (const child of kept.get(id) ?? []) {
      layer.set(child, Math.max(layer.get(child)!, layer.get(id)! + 1));
    }
  }

  const layers: string[][] = [];
  const isolated: string[] = [];
  for (const { id } of graph.nodes) {
    if (!outgoing.has(id) && !incoming.has(id)) {
      isolated.push(id);
    } else {
      (layers[layer.get(id)!] ??= []).push(id);
    }
  }
  const rows: string[][] = [];
  const perRow = rowSize(graph.nodes.length);
  const column = new Map<string, number>();
  for (const ids of [...layers, isolated]) {
    // Under the middle of the nodes using them, to limit crossings.
    const rank = (id: string, fallback: number) => {
      const above = (incoming.get(id) ?? []).flatMap((user) => column.get(user) ?? []);
      return above.length > 0 ? above.reduce((a, b) => a + b, 0) / above.length : fallback;
    };
    const sorted = ids
      .map((id, index) => ({ id, index, rank: rank(id, index) }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index);
    for (let i = 0; i < sorted.length; i += perRow) {
      const row = sorted.slice(i, i + perRow).map((item) => item.id);
      row.forEach((id, index) => column.set(id, index - (row.length - 1) / 2));
      rows.push(row);
    }
  }

  const widest = Math.max(1, ...rows.map((row) => row.length));
  const nodes = rows.flatMap((row, depth) =>
    row.map((id): FlowLayoutNode => ({
      node: nodeById.get(id)!,
      x: (column.get(id)! + (widest - 1) / 2) * (FLOW_NODE_WIDTH + GAP_X),
      y: depth * (FLOW_NODE_HEIGHT + GRAPH_GAP_Y),
      depth,
      parentId: null,
      childIds: [],
      collapsed: false,
      hiddenCount: 0,
    })),
  );
  return {
    mode: 'layers',
    nodes,
    byId: new Map(nodes.map((item) => [item.node.id, item])),
    edges,
    width: widest * (FLOW_NODE_WIDTH + GAP_X) - GAP_X,
    height: Math.max(1, rows.length) * (FLOW_NODE_HEIGHT + GRAPH_GAP_Y) - GRAPH_GAP_Y,
  };
}

export interface FlowHighlight {
  nodes: ReadonlySet<string>;
  edges: ReadonlySet<string>;
}

/** Path from the root to the selection, or its direct relations in a graph. */
export function highlightOf(layout: FlowLayout, selection: FlowSelection | null): FlowHighlight {
  const edge =
    selection?.type === 'edge' ? layout.edges.find((item) => item.id === selection.id) : undefined;
  if (layout.mode === 'layers') {
    const edges = edge
      ? [edge]
      : layout.edges.filter((item) => item.from === selection?.id || item.to === selection?.id);
    return {
      nodes: new Set(edges.flatMap((item) => [item.from, item.to])),
      edges: new Set(edges.map((item) => item.id)),
    };
  }
  const end = selection?.type === 'node' ? selection.id : edge?.to;
  const nodes = end ? pathToNode(layout, end) : new Set<string>();
  return {
    nodes,
    edges: new Set(
      layout.edges
        .filter(
          (item) =>
            nodes.has(item.from) &&
            nodes.has(item.to) &&
            layout.byId.get(item.to)!.parentId === item.from,
        )
        .map((item) => item.id),
    ),
  };
}

/** Nodes from the root to `id`, both included. */
export function pathToNode(layout: FlowLayout, id: string): Set<string> {
  const path = new Set<string>();
  let current: string | null = id;
  while (current !== null && !path.has(current)) {
    const item = layout.byId.get(current);
    if (!item) {
      break;
    }
    path.add(current);
    current = item.parentId;
  }
  return path;
}

/** Closest node of the next or previous row, or neighbour on the same row. */
export function neighbourOf(
  layout: FlowLayout,
  id: string,
  direction: 'up' | 'down' | 'left' | 'right',
): string | null {
  const current = layout.byId.get(id);
  if (!current) {
    return layout.nodes[0]?.node.id ?? null;
  }
  if (layout.mode === 'layers' && (direction === 'up' || direction === 'down')) {
    const row = current.depth + (direction === 'up' ? -1 : 1);
    const distance = (item: FlowLayoutNode) => Math.abs(item.x - current.x);
    return (
      layout.nodes.filter((item) => item.depth === row).sort((a, b) => distance(a) - distance(b))[0]
        ?.node.id ?? null
    );
  }
  if (direction === 'up') {
    return current.parentId;
  }
  if (direction === 'down') {
    return current.collapsed ? null : (current.childIds[0] ?? null);
  }
  const sign = direction === 'left' ? -1 : 1;
  let best: FlowLayoutNode | null = null;
  for (const item of layout.nodes) {
    const delta = (item.x - current.x) * sign;
    if (item.depth === current.depth && delta > 0) {
      if (!best || delta < (best.x - current.x) * sign) {
        best = item;
      }
    }
  }
  return best?.node.id ?? null;
}
