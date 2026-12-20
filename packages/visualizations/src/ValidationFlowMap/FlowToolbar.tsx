import React from 'react';
import {
  ChevronsUpDown,
  Map as MapIcon,
  Maximize,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import { InfoTip } from '@lvl/ui';

export interface FlowToolbarProps {
  scale: number;
  canExpandAll: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onReset: () => void;
  onExpandAll: () => void;
  miniMap: boolean;
  onToggleMiniMap: () => void;
  /** Search and filters. */
  children?: React.ReactNode;
  t: FlowDictionary;
}

export const FlowToolbar: React.FC<FlowToolbarProps> = ({
  scale,
  canExpandAll,
  onZoomIn,
  onZoomOut,
  onFit,
  onReset,
  onExpandAll,
  miniMap,
  onToggleMiniMap,
  children,
  t,
}) => {
  const action = (
    label: string,
    Icon: LucideIcon,
    onClick: () => void,
    disabled = false,
    pressed?: boolean,
  ) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex items-center justify-center w-9 h-9 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer aria-pressed:bg-slate-200 dark:aria-pressed:bg-slate-700 focus-visible:outline-2 focus-visible:outline-blue-600"
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
  return (
    <div
      role="toolbar"
      aria-label={t.canvas.label}
      className="flex flex-wrap items-center gap-0.5 px-2 py-1 border-b border-slate-200 dark:border-slate-800"
    >
      {action(t.canvas.zoomOut, ZoomOut, onZoomOut)}
      <span
        className="w-12 text-center text-xs tabular-nums text-slate-600 dark:text-slate-300"
        title={t.canvas.zoomLevel}
      >
        {Math.round(scale * 100)} %
      </span>
      {action(t.canvas.zoomIn, ZoomIn, onZoomIn)}
      {action(t.canvas.fit, Maximize, onFit)}
      {action(t.canvas.reset, RotateCcw, onReset)}
      {action(t.canvas.expandAll, ChevronsUpDown, onExpandAll, !canExpandAll)}
      {action(t.canvas.miniMap, MapIcon, onToggleMiniMap, false, miniMap)}
      <InfoTip text={`${t.canvas.help} ${t.canvas.shortcutsBody}`} side="bottom" className="ml-1" />
      {children}
    </div>
  );
};
