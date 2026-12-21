import React from 'react';
import { Shapes } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { LeanWidgetNode, LeanWidgetView } from '@lvl/proof-model';

/**
 * Draws the content the bridge kept from closed lists of elements and attributes.
 * Texts go through React, so nothing in them can become markup.
 */
const WidgetNode: React.FC<{ node: LeanWidgetNode; t: TranslationDictionary }> = ({ node, t }) => {
  const childrenOf = (nodes: LeanWidgetNode[]) =>
    nodes.map((child, index) => <WidgetNode key={index} node={child} t={t} />);
  switch (node.kind) {
    case 'text':
      return <>{node.text}</>;
    case 'code':
      return <code className="font-mono whitespace-pre-wrap">{node.text}</code>;
    case 'markdown':
      return <span className="whitespace-pre-wrap">{node.text}</span>;
    case 'component':
      return (
        <span className="inline-block rounded border border-dashed border-slate-400 px-1.5 text-xs text-slate-600">
          {t.widgets.component}
          {childrenOf(node.children)}
        </span>
      );
    case 'element':
      return React.createElement(
        node.tag,
        { ...node.attributes, style: node.style },
        ...(node.children.length > 0 ? childrenOf(node.children) : []),
      );
  }
};

/** Widgets of Lean at the cursor. Nothing here is a verdict on the proof. */
export const LeanWidgetsCard: React.FC<{
  widgets: LeanWidgetView[];
  t: TranslationDictionary;
}> = ({ widgets, t }) => {
  if (widgets.length === 0) {
    return null;
  }
  const w = t.widgets;
  return (
    <section
      aria-label={w.title}
      className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
    >
      <div>
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Shapes className="w-4 h-4" aria-hidden="true" />
          {w.title}
        </h3>
        <p className="mt-1">{w.intro}</p>
      </div>
      {widgets.map((widget, index) => (
        <figure key={index} className="space-y-1.5">
          <figcaption className="font-mono break-words text-slate-600 dark:text-slate-400">
            {widget.name}
            {widget.range ? ` · L${widget.range.start.line + 1}` : ''}
          </figcaption>
          {widget.content ? (
            // Always on white: the colours come from Lean, which knows no dark theme.
            <div
              data-lean-widget
              className="relative isolate max-h-[28rem] overflow-auto rounded-md border border-slate-300 bg-white p-3 text-sm text-slate-900 [contain:paint]"
            >
              <WidgetNode node={widget.content} t={t} />
            </div>
          ) : (
            <p>
              {w.needsCode}
              {widget.alternative ? (
                <code className="mt-1 block font-mono whitespace-pre-wrap">
                  {widget.alternative}
                </code>
              ) : null}
            </p>
          )}
          {widget.content && widget.omissions.length > 0 ? (
            <ul className="list-disc pl-4 text-amber-800 dark:text-amber-300">
              {widget.omissions.map((omission) => (
                <li key={omission}>{w.omissions[omission]}</li>
              ))}
            </ul>
          ) : null}
        </figure>
      ))}
    </section>
  );
};
