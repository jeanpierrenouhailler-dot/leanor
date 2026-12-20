import React from 'react';
import type { FlowDictionary } from '@lvl/i18n';
import type { FlowEdge } from '@lvl/proof-model';
import { relationLabel } from './presentation';
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, type FlowLayoutNode } from './layout';

export interface FlowEdgePathProps {
  edge: FlowEdge;
  from: FlowLayoutNode;
  to: FlowLayoutNode;
  selected: boolean;
  onPath: boolean;
  dimmed: boolean;
  showLabel: boolean;
  onSelect: (id: string) => void;
  t: FlowDictionary;
}

export const FlowEdgePath = React.memo<FlowEdgePathProps>(function FlowEdgePath({
  edge,
  from,
  to,
  selected,
  onPath,
  dimmed,
  showLabel,
  onSelect,
  t,
}) {
  const x1 = from.x + FLOW_NODE_WIDTH / 2;
  const y1 = from.y + FLOW_NODE_HEIGHT;
  const x2 = to.x + FLOW_NODE_WIDTH / 2;
  const y2 = to.y - 3;
  const bend = Math.max(24, (y2 - y1) / 2);
  const path = `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${y2 - bend}, ${x2} ${y2}`;
  const active = selected || onPath;
  const label = relationLabel(edge, t);
  const color = active
    ? 'stroke-blue-600 dark:stroke-blue-400'
    : 'stroke-slate-400 dark:stroke-slate-500';
  return (
    <g data-flow-edge={edge.id} opacity={dimmed && !active ? 0.3 : undefined}>
      <path
        d={path}
        fill="none"
        className={color}
        strokeWidth={selected ? 4 : onPath ? 3 : 1.75}
        // Dashed: the relation is only an unexplained containment.
        strokeDasharray={edge.provenance.category === 'unavailable' ? '6 5' : undefined}
        markerEnd={`url(#flow-arrow${active ? '-active' : ''})`}
      />
      {showLabel ? (
        <text
          x={(x1 + x2) / 2}
          y={(y1 + y2) / 2 + 4}
          textAnchor="middle"
          className="text-[12px] font-medium fill-slate-800 dark:fill-slate-100 stroke-slate-50 dark:stroke-slate-950 pointer-events-none select-none"
          strokeWidth={5}
          paintOrder="stroke"
        >
          {label}
        </text>
      ) : null}
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        className="cursor-pointer"
        pointerEvents="stroke"
        data-flow-edge-hit={edge.id}
        onClick={() => onSelect(edge.id)}
      >
        <title>{label}</title>
      </path>
    </g>
  );
});
