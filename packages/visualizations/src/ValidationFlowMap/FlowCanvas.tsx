import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { FlowDictionary } from '@lvl/i18n';
import { FlowEdgePath } from './FlowEdgePath';
import { FlowMiniMap } from './FlowMiniMap';
import { FlowNodeCard, type FlowDetailLevel } from './FlowNodeCard';
import {
  FLOW_NODE_HEIGHT,
  FLOW_NODE_WIDTH,
  highlightOf,
  neighbourOf,
  type FlowLayout,
} from './layout';
import type { FlowSelection } from './types';
import {
  clampViewport,
  fitViewport,
  focusTop,
  revealBox,
  zoomAt,
  type FlowSize,
  type FlowViewport,
} from './viewport';

/** Above this many visible nodes, only those near the window are rendered. */
const CULLING_THRESHOLD = 150;
const CULLING_MARGIN = 300;
const DRAG_THRESHOLD = 4;
const ZOOM_STEP = 1.25;
/** Below this width, the overview would hide the map itself. */
const MINI_MAP_MIN_WIDTH = 480;
const FALLBACK_SIZE: FlowSize = { width: 800, height: 520 };

export interface FlowCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  reset: () => void;
  revealNode: (id: string) => void;
}

export interface FlowCanvasProps {
  /** What the map shows, for screen readers. */
  name: string;
  stale: boolean;
  layout: FlowLayout;
  selection: FlowSelection | null;
  onSelect: (selection: FlowSelection | null) => void;
  onToggle: (id: string) => void;
  /** Enter on an element: move on to its details. */
  onOpenDetails: () => void;
  initialViewport: FlowViewport | null;
  onViewportChange: (viewport: FlowViewport) => void;
  /** Results of the search, the others being dimmed; null when nothing is searched. */
  matches: ReadonlySet<string> | null;
  miniMap: boolean;
  onSearch: () => void;
  t: FlowDictionary;
}

export const FlowCanvas = React.forwardRef<FlowCanvasHandle, FlowCanvasProps>(function FlowCanvas(
  {
    name,
    stale,
    layout,
    selection,
    onSelect,
    onToggle,
    onOpenDetails,
    initialViewport,
    onViewportChange,
    matches,
    miniMap,
    onSearch,
    t,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<FlowSize>(FALLBACK_SIZE);
  const [view, setView] = useState<FlowViewport>(initialViewport ?? { x: 0, y: 0, scale: 1 });
  const measured = useRef<FlowSize | null>(null);
  const needsInitialView = useRef(initialViewport === null);
  const focusAfterRender = useRef<string | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const root = layout.nodes[0];

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const { clientWidth, clientHeight } = element;
      if (clientWidth > 0 && clientHeight > 0) {
        const previous = measured.current;
        if (previous?.width !== clientWidth || previous.height !== clientHeight) {
          measured.current = { width: clientWidth, height: clientHeight };
          setSize(measured.current);
          if (previous && !needsInitialView.current) {
            const shift = (clientWidth - previous.width) / 2;
            setView((v) => ({ ...v, x: v.x + shift }));
          }
        }
      }
      if (needsInitialView.current) {
        needsInitialView.current = false;
        const box =
          clientWidth > 0 && clientHeight > 0
            ? { width: clientWidth, height: clientHeight }
            : FALLBACK_SIZE;
        const whole = fitViewport(layout, box);
        // A proof too large to be read at once opens on the theorem instead. A graph
        // has no such starting point: it opens whole.
        setView(
          whole.scale >= 0.75 || layout.mode === 'layers' || !root
            ? whole
            : focusTop(root, FLOW_NODE_WIDTH, box, 0.85),
        );
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
    // The first view is computed once; later layouts keep the reader's position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When the structure changes (edit, folded branch), the node being read stays
  // where it is on screen while the rest of the map moves around it.
  const toggled = useRef<string | null>(null);
  const previousLayout = useRef(layout);
  const selectedNodeId = selection?.type === 'node' ? selection.id : null;
  useLayoutEffect(() => {
    const before = previousLayout.current;
    if (before === layout) {
      return;
    }
    previousLayout.current = layout;
    const anchor = [toggled.current, selectedNodeId, root?.node.id].find(
      (id) => id && before.byId.has(id) && layout.byId.has(id),
    );
    toggled.current = null;
    if (anchor) {
      const from = before.byId.get(anchor)!;
      const to = layout.byId.get(anchor)!;
      setView((v) => ({
        ...v,
        x: v.x + (from.x - to.x) * v.scale,
        y: v.y + (from.y - to.y) * v.scale,
      }));
    }
  }, [layout, root, selectedNodeId]);
  const toggle = useCallback(
    (id: string) => {
      toggled.current = id;
      onToggle(id);
    },
    [onToggle],
  );

  useEffect(() => {
    onViewportChange(view);
  }, [onViewportChange, view]);

  const move = useCallback(
    (update: (view: FlowViewport) => FlowViewport) =>
      setView((prev) => clampViewport(update(prev), layout, size)),
    [layout, size],
  );
  const zoomBy = useCallback(
    (factor: number, point?: { x: number; y: number }) =>
      move((v) => zoomAt(v, factor, point ?? { x: size.width / 2, y: size.height / 2 })),
    [move, size],
  );
  const fit = useCallback(() => setView(fitViewport(layout, size)), [layout, size]);
  const reset = useCallback(() => {
    if (layout.mode === 'layers') {
      fit();
    } else if (root) {
      setView(focusTop(root, FLOW_NODE_WIDTH, size, 1));
    }
  }, [fit, layout.mode, root, size]);
  const revealNode = useCallback(
    (id: string) => {
      const item = layout.byId.get(id);
      if (item) {
        move((v) =>
          revealBox(
            v,
            { x: item.x, y: item.y, width: FLOW_NODE_WIDTH, height: FLOW_NODE_HEIGHT },
            size,
          ),
        );
      }
    },
    [layout, move, size],
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => zoomBy(ZOOM_STEP),
      zoomOut: () => zoomBy(1 / ZOOM_STEP),
      fit,
      reset,
      revealNode,
    }),
    [fit, reset, revealNode, zoomBy],
  );

  // React registers wheel listeners as passive: the page would scroll too.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      const box = element.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        zoomBy(Math.exp(-event.deltaY * 0.002), {
          x: event.clientX - box.left,
          y: event.clientY - box.top,
        });
        return;
      }
      const dx = event.shiftKey ? event.deltaY : event.deltaX;
      const dy = event.shiftKey ? 0 : event.deltaY;
      // Pan only towards hidden content; otherwise let the page scroll.
      const hiddenBelow = view.y + layout.height * view.scale > size.height;
      const hiddenRight = view.x + layout.width * view.scale > size.width;
      const useful =
        (dy > 0 && hiddenBelow) ||
        (dy < 0 && view.y < 0) ||
        (dx > 0 && hiddenRight) ||
        (dx < 0 && view.x < 0);
      if (useful) {
        event.preventDefault();
        move((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
      }
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [layout, move, size, view, zoomBy]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    suppressClick.current = false;
    drag.current = { x: event.clientX, y: event.clientY, moved: false };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous || !drag.current) {
      return;
    }
    const current = { x: event.clientX, y: event.clientY };
    if (pointers.current.size === 2) {
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)![1];
      const box = event.currentTarget.getBoundingClientRect();
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(current.x - other.x, current.y - other.y);
      if (before > 0) {
        zoomBy(after / before, {
          x: (current.x + other.x) / 2 - box.left,
          y: (current.y + other.y) / 2 - box.top,
        });
      }
      drag.current.moved = true;
    } else {
      if (
        !drag.current.moved &&
        Math.hypot(current.x - drag.current.x, current.y - drag.current.y) < DRAG_THRESHOLD
      ) {
        return;
      }
      if (!drag.current.moved) {
        drag.current.moved = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }
      const dx = current.x - previous.x;
      const dy = current.y - previous.y;
      move((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    }
    pointers.current.set(event.pointerId, current);
  };
  const onPointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) {
      suppressClick.current = drag.current?.moved ?? false;
      drag.current = null;
    }
  };

  const highlight = useMemo(() => highlightOf(layout, selection), [layout, selection]);
  const tabStop =
    selection?.type === 'node' && layout.byId.has(selection.id)
      ? selection.id
      : (root?.node.id ?? null);

  // Runs after the target is rendered, which culling may have prevented before.
  useEffect(() => {
    const id = focusAfterRender.current;
    const target =
      id === null
        ? null
        : [...(containerRef.current?.querySelectorAll<HTMLElement>('[data-flow-node]') ?? [])].find(
            (element) => element.dataset.flowNode === id,
          );
    if (target) {
      focusAfterRender.current = null;
      target.focus({ preventScroll: true });
    }
  });

  const goTo = (id: string | null) => {
    if (id) {
      focusAfterRender.current = id;
      onSelect({ type: 'node', id });
      revealNode(id);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const focused = (event.target as HTMLElement).dataset.flowNode ?? tabStop;
    const arrows = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
    } as const;
    const direction = arrows[event.key as keyof typeof arrows];
    if (direction) {
      if (focused) {
        goTo(neighbourOf(layout, focused, direction));
      }
    } else if (event.key === '+' || event.key === '=') {
      zoomBy(ZOOM_STEP);
    } else if (event.key === '-') {
      zoomBy(1 / ZOOM_STEP);
    } else if (event.key === '/') {
      onSearch();
    } else if (event.key === '0') {
      reset();
    } else if (event.key === 'f' || event.key === 'F') {
      fit();
    } else if ((event.key === 'c' || event.key === 'C') && focused) {
      toggle(focused);
    } else if (event.key === 'Enter' && (event.target as HTMLElement).dataset.flowNode) {
      onSelect({ type: 'node', id: (event.target as HTMLElement).dataset.flowNode! });
      onOpenDetails();
    } else if (event.key === 'Escape') {
      onSelect(null);
    } else {
      return;
    }
    event.preventDefault();
  };

  const detail: FlowDetailLevel =
    view.scale >= 0.55 ? 'full' : view.scale >= 0.3 ? 'title' : 'icon';

  const isWhole =
    view.x >= 0 &&
    view.y >= 0 &&
    view.x + layout.width * view.scale <= size.width &&
    view.y + layout.height * view.scale <= size.height;

  const isNear = (x1: number, y1: number, x2: number, y2: number) =>
    layout.nodes.length <= CULLING_THRESHOLD ||
    (view.x + x2 * view.scale > -CULLING_MARGIN &&
      view.x + x1 * view.scale < size.width + CULLING_MARGIN &&
      view.y + y2 * view.scale > -CULLING_MARGIN &&
      view.y + y1 * view.scale < size.height + CULLING_MARGIN);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={`${t.canvas.label} : ${name}`}
      aria-description={t.canvas.help}
      className="relative flex-1 min-h-0 overflow-hidden rounded-b-lg touch-none select-none cursor-grab active:cursor-grabbing bg-slate-50 dark:bg-slate-950"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
      onClickCapture={(event) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          event.stopPropagation();
          event.preventDefault();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onSelect(null);
        }
      }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: 0,
          height: 0,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
        }}
      >
        {/* Relations are listed with their origin in the details panel, which is
            the keyboard and screen-reader path to them. */}
        <svg
          width={layout.width}
          height={layout.height}
          className="absolute left-0 top-0 overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            {['', '-active'].map((suffix) => (
              <marker
                key={suffix}
                id={`flow-arrow${suffix}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="12"
                markerHeight="12"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path
                  d="M 0 0 L 10 5 L 0 10 z"
                  className={
                    suffix
                      ? 'fill-blue-600 dark:fill-blue-400'
                      : 'fill-slate-400 dark:fill-slate-500'
                  }
                />
              </marker>
            ))}
          </defs>
          {layout.edges.map((edge) => {
            const from = layout.byId.get(edge.from)!;
            const to = layout.byId.get(edge.to)!;
            if (
              !isNear(
                Math.min(from.x, to.x),
                Math.min(from.y, to.y),
                Math.max(from.x, to.x) + FLOW_NODE_WIDTH,
                Math.max(from.y, to.y) + FLOW_NODE_HEIGHT,
              )
            ) {
              return null;
            }
            const onPath = highlight.edges.has(edge.id);
            const selected = selection?.type === 'edge' && selection.id === edge.id;
            return (
              <FlowEdgePath
                key={edge.id}
                edge={edge}
                from={from}
                to={to}
                selected={selected}
                onPath={onPath}
                dimmed={matches !== null && !(matches.has(edge.from) && matches.has(edge.to))}
                showLabel={selected || (onPath && view.scale >= 0.55)}
                onSelect={(id) => onSelect({ type: 'edge', id })}
                t={t}
              />
            );
          })}
        </svg>
        {layout.nodes.map((item) =>
          item.node.id === tabStop ||
          isNear(item.x, item.y, item.x + FLOW_NODE_WIDTH, item.y + FLOW_NODE_HEIGHT) ? (
            <FlowNodeCard
              key={item.node.id}
              item={item}
              detail={detail}
              selected={selection?.type === 'node' && selection.id === item.node.id}
              onPath={highlight.nodes.has(item.node.id)}
              dimmed={matches !== null && !matches.has(item.node.id)}
              tabbable={item.node.id === tabStop}
              stale={stale}
              onSelect={(id) => onSelect({ type: 'node', id })}
              onToggle={toggle}
              t={t}
            />
          ) : null,
        )}
      </div>
      {miniMap && size.width >= MINI_MAP_MIN_WIDTH && !isWhole ? (
        <FlowMiniMap
          layout={layout}
          view={view}
          size={size}
          matches={matches}
          onCenter={(point) =>
            move((v) => ({
              ...v,
              x: size.width / 2 - point.x * v.scale,
              y: size.height / 2 - point.y * v.scale,
            }))
          }
          title={t.canvas.miniMapHelp}
          label={t.canvas.miniMap}
          keys={t.canvas.miniMapKeys}
          position={t.canvas.miniMapPosition}
          matchesText={t.canvas.miniMapMatches}
        />
      ) : null}
    </div>
  );
});
