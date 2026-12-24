import React, { useState } from 'react';
import { Download, FileCode2, Loader2 } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';
import type { MathlibDeclarationResult, MathlibSourceResponse } from '../bridgeClient';

export interface MathlibDeclarationItemProps {
  result: MathlibDeclarationResult;
  importingId: string | null;
  onLoadSource: (file: string, line: number) => Promise<MathlibSourceResponse | null>;
  onImport: (name: string) => void;
  t: TranslationDictionary;
}

/** Mathlib docstrings are Markdown: drop the emphasis and code marks for display. */
const plainDoc = (doc: string) => doc.replace(/\*\*|__|`/g, '');

/**
 * One Mathlib declaration read from the sources: name, kind, place, statement,
 * docstring, its source on demand and the import into the editor. Shared by
 * the search and the alphabetical index.
 */
export const MathlibDeclarationItem: React.FC<MathlibDeclarationItemProps> = ({
  result,
  importingId,
  onLoadSource,
  onImport,
  t,
}) => {
  const s = t.library.search;
  // undefined: hidden; 'loading'; null: could not be read.
  const [source, setSource] = useState<MathlibSourceResponse | 'loading' | null | undefined>(
    undefined,
  );

  const toggleSource = async () => {
    if (source !== undefined) {
      setSource(undefined);
      return;
    }
    setSource('loading');
    const loaded = await onLoadSource(result.file, result.line);
    setSource((prev) => (prev === undefined ? prev : loaded));
  };

  return (
    <li className="py-3 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-300 break-all">
          {result.name}
        </span>
        <span className="rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          {s.kinds[result.kind] ?? result.kind}
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={source !== undefined}
            onClick={() => void toggleSource()}
          >
            <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{source !== undefined ? s.hideSource : s.showSource}</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={importingId !== null}
            onClick={() => onImport(result.name)}
            title={t.tooltips.libSearchImport}
          >
            {importingId === result.name ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{t.library.importButton}</span>
          </Button>
        </span>
      </div>
      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
        {result.file}:{result.line}
      </p>
      <pre className="overflow-x-auto rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] font-mono text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
        <code>{result.signature}</code>
      </pre>
      {result.doc ? (
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {plainDoc(result.doc)}
        </p>
      ) : null}
      {source === 'loading' ? (
        <p className="text-[11px] text-slate-500">{s.sourceLoading}</p>
      ) : source === null ? (
        <p className="text-[11px] text-red-700 dark:text-red-300">{s.sourceError}</p>
      ) : source ? (
        <div className="space-y-1">
          <pre
            aria-label={`${s.showSource} — ${result.name}`}
            className="overflow-x-auto rounded-lg bg-slate-900 text-slate-100 px-3 py-2 text-[11px] font-mono leading-relaxed"
          >
            <code>{source.lines.join('\n')}</code>
          </pre>
          {source.truncated ? (
            <p className="text-[11px] text-slate-500">{s.sourceTruncated}</p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
};
