import React, { useId, useMemo, useRef, useState } from 'react';
import type { FlowStatus } from '@lvl/proof-model';
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, type FlowLayout } from './layout';
import type { FlowSize, FlowViewport } from './viewport';

const MAX_WIDTH = 130;
const MAX_HEIGHT = 96;
/** Keeps the nodes of a very long map visible. */
const MIN_NODE = 2;

/** Fraction of the map one arrow press moves the visible part (Shift: more). */
const STEP = 0.1;
const BIG_STEP = 0.25;

/**
 * Each mark stands out from the overview's background by 3:1 at least (WCAG 1.4.11):
 * measured against white and slate-900. "Not applicable" is drawn hollow, so that it
 * differs from "unverified" by its shape, not by a pale colour.
 */
export const MINIMAP_FILLS: Record<FlowStatus, string> = {
  validated: 'fill-emerald-600 dark:fill-emerald-400',
  'in-progress': 'fill-blue-600 dark:fill-blue-400',
  error: 'fill-red-600 dark:fill-red-400',
  warning: 'fill-amber-600 dark:fill-amber-400',
  unverified: 'fill-slate-500 dark:fill-slate-400',
  'not-applicable': 'fill-transparent stroke-slate-500 dark:stroke-slate-400',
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
  /** Accessible name, keys, and the sentence that says what is in sight. */
  label: string;
  keys: string;
  position: string;
  matchesText: string;
}

const percent = (value: number) => String(Math.round(Math.min(1, Math.max(0, value)) * 100));

/**
 * Overview of the whole map with the visible part. Click or drag to move; once
 * focused, the arrows move the visible part and a sentence says what is in sight.
 */
export const FlowMiniMap: React.FC<FlowMiniMapProps> = ({
  layout,
  view,
  size,
  matches,
  onCenter,
  title,
  label,
  keys,
  position,
  matchesText,
}) => {
  const dragging = useRef(false);
  const [focused, setFocused] = useState(false);
  const keysId = useId();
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
          className={MINIMAP_FILLS[item.node.status]}
          strokeWidth={item.node.status === 'not-applicable' ? 1 : undefined}
          opacity={matches && !matches.has(item.node.id) ? 0.2 : 1}
        />
      )),
    [layout, matches, scale],
  );

  const center = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onCenter({ x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale });
  };

  // The visible part, in map coordinates.
  const seen = {
    left: -view.x / view.scale,
    top: -view.y / view.scale,
    width: size.width / view.scale,
    height: size.height / view.scale,
  };
  const inSight = (item: FlowLayout['nodes'][number]) =>
    item.x < seen.left + seen.width &&
    item.x + FLOW_NODE_WIDTH > seen.left &&
    item.y < seen.top + seen.height &&
    item.y + FLOW_NODE_HEIGHT > seen.top;

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? BIG_STEP : STEP;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (!move) {
      return;
    }
    // The map around would pan as well.
    event.preventDefault();
    event.stopPropagation();
    onCenter({
      x: seen.left + seen.width / 2 + move[0] * layout.width,
      y: seen.top + seen.height / 2 + move[1] * layout.height,
    });
  };

  const description = (() => {
    if (!focused) {
      return '';
    }
    const visible = layout.nodes.filter(inSight);
    const where = position
      .replace('{visible}', String(visible.length))
      .replace('{total}', String(layout.nodes.length))
      .replace('{left}', percent(seen.left / layout.width))
      .replace('{right}', percent((seen.left + seen.width) / layout.width))
      .replace('{top}', percent(seen.top / layout.height))
      .replace('{bottom}', percent((seen.top + seen.height) / layout.height));
    if (!matches) {
      return where;
    }
    const found = matchesText
      .replace('{count}', String(matches.size))
      .replace('{visible}', String(visible.filter((item) => matches.has(item.node.id)).length));
    return `${where} ${found}`;
  })();

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={keysId}
      tabIndex={0}
      title={title}
      data-flow-minimap=""
      className="absolute right-2 top-2 rounded-md border border-slate-300 dark:border-slate-600 bg-white/95 dark:bg-slate-900/95 p-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-300"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={onKeyDown}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span id={keysId} className="sr-only">
        {keys}
      </span>
      {/* Said while the overview has the focus only, so the map's own moves stay quiet. */}
      <span className="sr-only" aria-live="polite" data-flow-minimap-position="">
        {description}
      </span>
      <svg
        aria-hidden="true"
        focusable="false"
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
