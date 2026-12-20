import React, { useEffect, useMemo, useRef } from 'react';
import type { FlowDictionary } from '@lvl/i18n';
import type { Diagnostic, DocumentRange } from '@lvl/proof-model';
import { PanelHeader } from '@lvl/ui';

const LINE_HEIGHT = 20;

export interface SourcePanelProps {
  content: string;
  fileName: string;
  unsaved: boolean;
  highlight: DocumentRange | null;
  /** Incremented to scroll to `highlight` on an explicit request. */
  revealRequest: number;
  diagnostics: Diagnostic[];
  onChange: (content: string) => void;
  t: FlowDictionary;
}

/** Editable source with line numbers and the range of the selected element. */
export const SourcePanel: React.FC<SourcePanelProps> = ({
  content,
  fileName,
  unsaved,
  highlight,
  revealRequest,
  diagnostics,
  onChange,
  t,
}) => {
  const panelRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const lines = useMemo(() => content.split('\n'), [content]);
  const marks = useMemo(() => {
    const result = new Map<number, 'error' | 'warning'>();
    for (const { severity, range } of diagnostics) {
      if (severity === 'error' || (severity === 'warning' && !result.has(range.start.line))) {
        result.set(range.start.line, severity);
      }
    }
    return result;
  }, [diagnostics]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!highlight || !scroller) {
      return;
    }
    const top = highlight.start.line * LINE_HEIGHT;
    if (top < scroller.scrollTop || top > scroller.scrollTop + scroller.clientHeight - 60) {
      scroller.scrollTop = Math.max(0, top - 60);
    }
  }, [highlight]);

  useEffect(() => {
    if (revealRequest === 0 || !highlight) {
      return;
    }
    panelRef.current?.scrollIntoView?.({ block: 'nearest' });
    const offset =
      lines.slice(0, highlight.start.line).reduce((sum, line) => sum + line.length + 1, 0) +
      highlight.start.character;
    textRef.current?.focus({ preventScroll: true });
    textRef.current?.setSelectionRange(offset, offset);
    // Only an explicit request moves the caret, never an edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealRequest]);

  return (
    <section
      ref={panelRef}
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      <PanelHeader
        title={`${t.source.title} · ${fileName}${unsaved ? ` · ${t.source.unsaved}` : ''}`}
        subtitle={t.source.hint}
      />
      <div ref={scrollRef} className="max-h-[380px] overflow-auto">
        <div
          className="relative flex min-w-full w-max font-mono text-[13px]"
          style={{ lineHeight: `${LINE_HEIGHT}px` }}
        >
          {highlight ? (
            <div
              data-testid="source-highlight"
              aria-hidden="true"
              className="absolute inset-x-0 bg-blue-100/70 dark:bg-blue-900/40 border-l-4 border-blue-600 dark:border-blue-400"
              style={{
                top: highlight.start.line * LINE_HEIGHT,
                height: (highlight.end.line - highlight.start.line + 1) * LINE_HEIGHT,
              }}
            />
          ) : null}
          <div
            aria-hidden="true"
            className="relative shrink-0 select-none pl-3 pr-2 text-right text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800"
          >
            {lines.map((_, index) => {
              const mark = marks.get(index);
              return (
                <div
                  key={index}
                  className={
                    mark === 'error'
                      ? 'font-bold text-red-700 dark:text-red-300'
                      : mark === 'warning'
                        ? 'font-bold text-amber-800 dark:text-amber-300'
                        : ''
                  }
                >
                  {mark === 'error' ? '✕ ' : mark === 'warning' ? '! ' : ''}
                  {index + 1}
                </div>
              );
            })}
          </div>
          <textarea
            ref={textRef}
            aria-label={`${t.source.title} : ${fileName}`}
            value={content}
            onChange={(event) => onChange(event.target.value)}
            rows={lines.length}
            cols={Math.max(40, ...lines.map((line) => line.length + 2))}
            wrap="off"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="relative flex-1 block px-3 bg-transparent resize-none overflow-hidden whitespace-pre text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600"
            style={{ lineHeight: `${LINE_HEIGHT}px`, height: lines.length * LINE_HEIGHT }}
          />
        </div>
      </div>
    </section>
  );
};
