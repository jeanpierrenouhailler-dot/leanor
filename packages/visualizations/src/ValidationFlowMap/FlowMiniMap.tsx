import React, { useMemo, useRef } from 'react';
import type { FlowStatus } from '@lvl/proof-model';
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, type FlowLayout } from './layout';
import type { FlowSize, FlowViewport } from './viewport';

const MAX_WIDTH = 130;
const MAX_HEIGHT = 96;
/** Keeps the nodes of a very long map visible. */
const MIN_NODE = 2;

const FILLS: Record<FlowStatus, string> = {
  validated: 'fill-emerald-600 dark:fill-emerald-400',
  'in-progress': 'fill-blue-600 dark:fill-blue-400',
  error: 'fill-red-600 dark:fill-red-400',
  warning: 'fill-amber-500 dark:fill-amber-400',
  unverified: 'fill-slate-400 dark:fill-slate-500',
  'not-applicable': 'fill-slate-300 dark:fill-slate-600',
  pedagogical: 'fill-violet-500 dark:fill-violet-400',
  ai: 'fill-fuchsia-500 dark:fill-fuchsia-400',
};

export interface FlowMiniMapProps {
  layout: FlowLayout;
  view: FlowViewport;
  size: FlowSize;
  /** Results of the search; null when nothing is searched. */
  matches: ReadonlySet<string> | null;
  /** Brings a point of the map to the centre of the window. */
  onCenter: (point: { x: number; y: number }) => void;
  title: string;
}

/**
 * Overview of the whole map with the visible part. A pointer shortcut only, hidden
 * from assistive technologies: the keyboard already reaches every element.
 */
export const FlowMiniMap: React.FC<FlowMiniMapProps> = ({
  layout,
  view,
  size,
  matches,
  onCenter,
  title,
}) => {
  const dragging = useRef(false);
  const scale = Math.min(MAX_WIDTH / layout.width, MAX_HEIGHT / layout.height);
  const width = Math.max(24, layout.width * scale);
  const height = Math.max(24, layout.height * scale);

  const nodes = useMemo(
    () =>
      layout.nodes.map((item) => (
        <rect
          key={item.node.id}
          x={item.x * scale}
          y={item.y * scale}
          width={Math.max(MIN_NODE, FLOW_NODE_WIDTH * scale)}
          height={Math.max(MIN_NODE, FLOW_NODE_HEIGHT * scale)}
          className={FILLS[item.node.status]}
          opacity={matches && !matches.has(item.node.id) ? 0.2 : 1}
        />
      )),
    [layout, matches, scale],
  );

  const center = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onCenter({ x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale });
  };

  return (
    <div
      aria-hidden="true"
      title={title}
      data-flow-minimap=""
      className="absolute right-2 top-2 rounded-md border border-slate-300 dark:border-slate-600 bg-white/95 dark:bg-slate-900/95 p-1.5 cursor-pointer"
      onClick={(event) => event.stopPropagation()}
    >
      <svg
        width={width}
        height={height}
        className="block"
        onPointerDown={(event) => {
          // The map below would start panning.
          event.stopPropagation();
          dragging.current = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          center(event);
        }}
        onPointerMove={(event) => {
          if (dragging.current) {
            event.stopPropagation();
            center(event);
          }
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
      >
        <rect width={width} height={height} fill="transparent" />
        {nodes}
        <rect
          data-flow-minimap-window=""
          x={(-view.x / view.scale) * scale}
          y={(-view.y / view.scale) * scale}
          width={(size.width / view.scale) * scale}
          height={(size.height / view.scale) * scale}
          className="fill-blue-600/10 stroke-blue-700 dark:stroke-blue-300"
          strokeWidth={1.5}
        />
      </svg>
    </div>
  );
};
