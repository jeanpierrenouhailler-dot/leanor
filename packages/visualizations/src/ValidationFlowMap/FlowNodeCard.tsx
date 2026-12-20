import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, type FlowLayoutNode } from './layout';
import {
  fill,
  FlowStatusBadge,
  KIND_ICONS,
  kindLabel,
  nodeSummary,
  nodeTitle,
  STATUS_STYLES,
} from './presentation';

/** Amount of detail drawn at the current zoom level. */
export type FlowDetailLevel = 'full' | 'title' | 'icon';

export interface FlowNodeCardProps {
  item: FlowLayoutNode;
  detail: FlowDetailLevel;
  selected: boolean;
  onPath: boolean;
  /** Outside the results of the search. */
  dimmed: boolean;
  tabbable: boolean;
  stale: boolean;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  t: FlowDictionary;
}

export const FlowNodeCard = React.memo<FlowNodeCardProps>(function FlowNodeCard({
  item,
  detail,
  selected,
  onPath,
  dimmed,
  tabbable,
  stale,
  onSelect,
  onToggle,
  t,
}) {
  const { node } = item;
  const KindIcon = KIND_ICONS[node.kind];
  const status = STATUS_STYLES[node.status];
  const StatusIcon = status.icon;
  const title = nodeTitle(node, t);
  const summary = nodeSummary(node, t);
  const frame = selected
    ? 'border-blue-600 dark:border-blue-400 ring-2 ring-blue-600 dark:ring-blue-400'
    : onPath
      ? 'border-blue-500 dark:border-blue-400'
      : 'border-slate-300 dark:border-slate-600';

  return (
    <div
      className="absolute"
      style={{ left: item.x, top: item.y, width: FLOW_NODE_WIDTH, height: FLOW_NODE_HEIGHT }}
    >
      <button
        type="button"
        data-flow-node={node.id}
        tabIndex={tabbable ? 0 : -1}
        aria-pressed={selected}
        aria-label={[
          `${kindLabel(node, t)} : ${title}`,
          t.statuses[node.status],
          summary,
          item.collapsed ? fill(t.canvas.hidden, { count: item.hiddenCount }) : '',
          dimmed ? t.search.dimmed : '',
        ]
          .filter(Boolean)
          .join('. ')}
        onClick={() => onSelect(node.id)}
        className={`w-full h-full rounded-lg border border-l-4 ${frame} ${status.border} ${
          stale ? 'border-dashed' : ''
        } ${dimmed && !selected ? 'opacity-35 hover:opacity-100 focus-visible:opacity-100' : ''} bg-white dark:bg-slate-900 px-3 py-2 text-left flex flex-col overflow-hidden cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400`}
      >
        {detail === 'icon' ? (
          <span className="flex-1 w-full flex items-center justify-center gap-4">
            <KindIcon className="w-14 h-14 text-slate-600 dark:text-slate-300" aria-hidden="true" />
            <StatusIcon className={`w-14 h-14 ${status.text}`} aria-hidden="true" />
          </span>
        ) : detail === 'title' ? (
          <span className="flex-1 w-full flex items-center gap-2 min-h-0">
            <StatusIcon className={`w-7 h-7 shrink-0 ${status.text}`} aria-hidden="true" />
            <span className="font-mono text-lg leading-tight line-clamp-3 break-words min-w-0 text-slate-900 dark:text-slate-100">
              {title}
            </span>
          </span>
        ) : (
          <>
            <span className="w-full flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 min-w-0">
                <KindIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{kindLabel(node, t)}</span>
              </span>
              {node.kind === 'validation' ? null : <FlowStatusBadge status={node.status} t={t} />}
            </span>
            <span
              className={`mt-1 flex-1 min-h-0 line-clamp-2 break-words text-[13px] leading-snug text-slate-900 dark:text-slate-100 ${
                node.kind === 'validation' ? `font-semibold ${status.text}` : 'font-mono'
              }`}
            >
              {node.kind === 'validation' ? <FlowStatusBadge status={node.status} t={t} /> : title}
            </span>
            <span className="w-full truncate text-[11px] text-slate-600 dark:text-slate-400">
              {summary}
            </span>
          </>
        )}
      </button>
      {item.childIds.length > 0 ? (
        <button
          type="button"
          tabIndex={-1}
          aria-expanded={!item.collapsed}
          aria-label={`${item.collapsed ? t.canvas.expand : t.canvas.collapse} : ${title}`}
          title={item.collapsed ? t.canvas.expand : t.canvas.collapse}
          onClick={() => onToggle(node.id)}
          className="absolute left-1/2 -translate-x-1/2 -bottom-3 h-6 min-w-6 px-1 inline-flex items-center justify-center gap-0.5 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          {item.collapsed ? (
            <>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="pr-1">{fill(t.canvas.hidden, { count: item.hiddenCount })}</span>
            </>
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      ) : null}
    </div>
  );
});
