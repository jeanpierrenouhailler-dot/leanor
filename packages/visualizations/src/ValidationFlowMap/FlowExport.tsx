import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import type { ProjectGraph, ValidationFlow } from '@lvl/proof-model';
import {
  buildScene,
  exportFileName,
  mapName,
  mapToJson,
  pngScale,
  sceneToPng,
  sceneToSvg,
} from './exportMap';
import type { FlowLayout } from './layout';
import { fill } from './presentation';

const FORMATS = ['svg', 'png', 'json'] as const;
type ExportFormat = (typeof FORMATS)[number];

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // The browser reads the file after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface FlowExportProps {
  flow: ValidationFlow | ProjectGraph;
  layout: FlowLayout;
  t: FlowDictionary;
}

/** Saves the map as a file, on the reader's computer only. */
export const FlowExport: React.FC<FlowExportProps> = ({ flow, layout, t }) => {
  const e = t.export;
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const button = useRef<HTMLButtonElement>(null);

  const run = async (format: ExportFormat) => {
    const now = new Date();
    const name = exportFileName(mapName(flow, t), format, now);
    try {
      if (format === 'json') {
        download(
          new Blob([mapToJson(flow, now.toISOString())], { type: 'application/json' }),
          name,
        );
        setMessage(fill(e.done, { name }));
        return;
      }
      const scene = buildScene(flow, layout, t);
      if (format === 'svg') {
        download(new Blob([sceneToSvg(scene)], { type: 'image/svg+xml' }), name);
        setMessage(fill(e.done, { name }));
      } else {
        download(await sceneToPng(scene), name);
        setMessage(`${fill(e.done, { name })}${pngScale(scene) < 1 ? ` ${e.reduced}` : ''}`);
      }
    } catch {
      setMessage(e.failed);
    }
  };

  return (
    <div
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) {
          event.stopPropagation();
          setIsOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen(!isOpen);
          setMessage('');
        }}
        className="inline-flex items-center gap-1.5 h-9 px-2 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        {e.title}
      </button>
      {isOpen ? (
        <div
          role="group"
          aria-label={e.title}
          className="absolute left-0 top-full z-20 mt-1 w-72 max-w-[80vw] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-2 shadow-lg"
        >
          {FORMATS.map((format) => (
            <button
              key={format}
              type="button"
              onClick={() => void run(format)}
              className="w-full rounded-md px-2 py-1.5 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <span className="block font-semibold uppercase text-slate-900 dark:text-slate-100">
                {format}
              </span>
              {e.formats[format]}
            </button>
          ))}
          <p className="px-2 pt-1.5 text-xs text-slate-600 dark:text-slate-400">{e.privacy}</p>
          <p
            role="status"
            className="px-2 pt-1.5 text-xs font-medium break-words text-slate-900 dark:text-slate-100 empty:hidden"
          >
            {message}
          </p>
        </div>
      ) : null}
    </div>
  );
};
