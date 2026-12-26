import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import type { CockpitDictionary } from '@lvl/i18n';
import { fill } from './styles';

export type CockpitExportFormat = 'json' | 'markdown';

export interface CockpitExportFile {
  name: string;
  content: string;
  type: string;
}

export interface CockpitExportMenuProps {
  /** Builds the file at the moment it is asked for, from what the cockpit shows. */
  build: (format: CockpitExportFormat, now: Date) => CockpitExportFile;
  t: { cockpit: CockpitDictionary };
}

const FORMATS: readonly CockpitExportFormat[] = ['json', 'markdown'];

function download({ name, content, type }: CockpitExportFile) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // The browser reads the file after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Saves the cockpit as a file, on the reader's computer only. */
export const CockpitExportMenu: React.FC<CockpitExportMenuProps> = ({ build, t }) => {
  const e = t.cockpit.exportMenu;
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const button = useRef<HTMLButtonElement>(null);

  const run = (format: CockpitExportFormat) => {
    try {
      const file = build(format, new Date());
      download(file);
      setMessage(fill(e.done, { name: file.name }));
    } catch {
      setMessage(e.failed);
    }
  };

  return (
    <div
      className="relative"
      data-cockpit-export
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
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {e.title}
      </button>
      {isOpen ? (
        <div
          role="group"
          aria-label={e.title}
          className="absolute right-0 top-full z-30 mt-1 w-72 max-w-[80vw] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-2 shadow-lg"
        >
          {FORMATS.map((format) => (
            <button
              key={format}
              type="button"
              data-format={format}
              onClick={() => run(format)}
              className="w-full rounded-md px-2 py-1.5 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <span className="block font-semibold text-slate-900 dark:text-slate-100">
                {format === 'json' ? e.json : e.markdown}
              </span>
              {format === 'json' ? e.jsonHelp : e.markdownHelp}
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
