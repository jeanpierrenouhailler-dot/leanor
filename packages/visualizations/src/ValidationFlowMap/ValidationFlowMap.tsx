import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FlowDictionary } from '@lvl/i18n';
import type { DocumentRange, FlowNode, ProjectGraph, ValidationFlow } from '@lvl/proof-model';
import type { DisclosureLevel } from '../ProofStateView';
import { FlowCanvas, type FlowCanvasHandle } from './FlowCanvas';
import type { MapExplanation } from './exportMap';
import { FlowExport } from './FlowExport';
import { FlowInspector } from './FlowInspector';
import { FlowSearch } from './FlowSearch';
import { FlowToolbar } from './FlowToolbar';
import { AUTO_COLLAPSE_THRESHOLD, layoutFlow, layoutGraph, readingOrder } from './layout';
import { hasFilters, matchNodes, NO_FILTERS } from './search';
import type { FlowSelection } from './types';
import type { FlowViewport } from './viewport';

export interface ValidationFlowMapProps {
  flow: ValidationFlow | ProjectGraph;
  selection: FlowSelection | null;
  onSelect: (selection: FlowSelection | null) => void;
  collapsed: ReadonlySet<string>;
  onCollapsedChange: (collapsed: ReadonlySet<string>) => void;
  initialViewport: FlowViewport | null;
  onViewportChange: (viewport: FlowViewport) => void;
  onShowInCode: (range: DocumentRange) => void;
  onOpenWorkbench: (range: DocumentRange) => void;
  /** Moves on to the map a node of a project or file map leads to. */
  onOpenNode?: (node: FlowNode) => void;
  /** Amount of detail; statuses, warnings and limits are shown at every level. */
  level?: DisclosureLevel;
  /** Content the app adds to the details of a node, such as an AI explanation. */
  nodeExtra?: (node: FlowNode) => React.ReactNode;
  /** Explanations of the AI that an export may attach. */
  explanations?: readonly MapExplanation[];
  t: FlowDictionary;
}

/**
 * Interactive map of one declaration, one file or one project. Fully controlled except for the viewport,
 * and free of any formal logic: it only displays the statuses it receives.
 */
export const ValidationFlowMap: React.FC<ValidationFlowMapProps> = ({
  flow,
  selection,
  onSelect,
  collapsed,
  onCollapsedChange,
  initialViewport,
  onViewportChange,
  onShowInCode,
  onOpenWorkbench,
  onOpenNode,
  level = 'intermediate',
  nodeExtra,
  explanations,
  t,
}) => {
  const canvas = useRef<FlowCanvasHandle>(null);
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const [scale, setScale] = React.useState(initialViewport?.scale ?? 1);
  const layout = useMemo(
    () => ('scope' in flow ? layoutGraph(flow) : layoutFlow(flow, collapsed)),
    [flow, collapsed],
  );

  const searchInput = useRef<HTMLInputElement>(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [miniMap, setMiniMap] = useState(true);
  const reading = useMemo(() => ('scope' in flow ? null : readingOrder(flow)), [flow]);
  // Over the whole map, folded branches included.
  const matches = useMemo(() => {
    if (!hasFilters(filters)) {
      return null;
    }
    const byId = new Map(flow.nodes.map((node) => [node.id, node]));
    const ids = reading?.ids ?? layout.nodes.map((item) => item.node.id);
    return matchNodes(
      ids.map((id) => byId.get(id)!),
      filters,
      t,
    ).map((node) => node.id);
  }, [filters, flow, layout, reading, t]);
  const matchIds = useMemo(() => (matches ? new Set(matches) : null), [matches]);
  const current = matches && selection?.type === 'node' ? matches.indexOf(selection.id) : -1;

  const [reveal, setReveal] = useState<{ id: string } | null>(null);
  useEffect(() => {
    // After the branches hiding the element were unfolded.
    if (reveal) {
      canvas.current?.revealNode(reveal.id);
    }
  }, [reveal]);
  const goToMatch = (direction: 1 | -1) => {
    if (!matches || matches.length === 0) {
      return;
    }
    const index =
      current < 0
        ? direction === 1
          ? 0
          : matches.length - 1
        : (current + direction + matches.length) % matches.length;
    const id = matches[index]!;
    const folded = reading?.ancestorsOf(id).filter((ancestor) => collapsed.has(ancestor)) ?? [];
    if (folded.length > 0) {
      onCollapsedChange(new Set([...collapsed].filter((item) => !folded.includes(item))));
    }
    onSelect({ type: 'node', id });
    setReveal({ id });
  };

  const toggle = useCallback(
    (id: string) => {
      if (!layout.byId.get(id)?.childIds.length) {
        return;
      }
      const next = new Set(collapsed);
      if (!next.delete(id)) {
        next.add(id);
      }
      onCollapsedChange(next);
    },
    [collapsed, layout, onCollapsedChange],
  );
  const handleViewport = useCallback(
    (viewport: FlowViewport) => {
      setScale(viewport.scale);
      onViewportChange(viewport);
    },
    [onViewportChange],
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="flex flex-col h-[60vh] min-h-[380px] lg:h-[calc(100vh-270px)] lg:min-h-[480px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <FlowToolbar
          scale={scale}
          canExpandAll={layout.nodes.some((item) => item.collapsed)}
          onZoomIn={() => canvas.current?.zoomIn()}
          onZoomOut={() => canvas.current?.zoomOut()}
          onFit={() => canvas.current?.fit()}
          onReset={() => canvas.current?.reset()}
          onExpandAll={() => onCollapsedChange(new Set())}
          miniMap={miniMap}
          onToggleMiniMap={() => setMiniMap(!miniMap)}
          t={t}
        >
          <FlowExport flow={flow} layout={layout} explanations={explanations} t={t} />
          <FlowSearch
            nodes={flow.nodes}
            filters={filters}
            onChange={setFilters}
            matchCount={matches?.length ?? 0}
            current={current}
            onGoTo={goToMatch}
            inputRef={searchInput}
            level={level}
            t={t}
          />
        </FlowToolbar>
        {flow.nodes.filter((node) => node.kind === 'goal' || node.kind === 'step').length >
        AUTO_COLLAPSE_THRESHOLD ? (
          <p className="px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
            {t.canvas.autoCollapsed}
          </p>
        ) : null}
        <FlowCanvas
          ref={canvas}
          name={'scope' in flow ? (flow.relativePath ?? t.levels.project) : flow.declaration.name}
          stale={flow.freshness === 'stale'}
          layout={layout}
          selection={selection}
          onSelect={onSelect}
          onToggle={toggle}
          onOpenDetails={() => {
            // The panel may still have to render the newly selected element.
            window.setTimeout(() => detailsHeading.current?.focus(), 0);
          }}
          initialViewport={initialViewport}
          onViewportChange={handleViewport}
          matches={matchIds}
          miniMap={miniMap}
          onSearch={() => searchInput.current?.focus()}
          t={t}
        />
      </section>
      <aside
        aria-label={t.inspector.title}
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 lg:h-[calc(100vh-270px)] lg:min-h-[480px] lg:overflow-y-auto"
      >
        <FlowInspector
          flow={flow}
          selection={selection}
          onSelect={(next) => {
            onSelect(next);
            if (next.type === 'node') {
              canvas.current?.revealNode(next.id);
            }
          }}
          onShowInCode={onShowInCode}
          onOpenWorkbench={onOpenWorkbench}
          onOpenNode={onOpenNode}
          headingRef={detailsHeading}
          level={level}
          nodeExtra={nodeExtra}
          t={t}
        />
      </aside>
    </div>
  );
};
