import React from 'react';
import type { TaggedDiffStatus, TaggedTextNode } from '@lvl/proof-model';
import { MathExpression, tokenizeLeanLine } from './MathExpression';

export interface InteractiveMathTreeProps {
  nodes?: TaggedTextNode | null;
  fallbackText: string;
  onSelectNode?: (node: TaggedTextNode, plainText: string) => void;
  className?: string;
}

export function flattenTaggedText(node: TaggedTextNode): string {
  if (node.kind === 'text') {
    return node.text ?? '';
  }
  return (node.children ?? []).map(flattenTaggedText).join('');
}

function getDiffClassName(diffStatus?: TaggedDiffStatus | null): string {
  switch (diffStatus) {
    case 'wasInserted':
    case 'willInsert':
      return 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 rounded-xs px-0.5';
    case 'wasChanged':
    case 'willChange':
      return 'bg-amber-500/15 text-amber-900 dark:text-amber-200 rounded-xs px-0.5';
    default:
      return '';
  }
}

function renderTokenizedText(text: string): React.ReactNode {
  const tokens = tokenizeLeanLine(text);
  return tokens.map((seg, idx) => {
    if (seg.kind === 'keyword') {
      return (
        <span key={idx} className="font-medium text-blue-700 dark:text-blue-400">
          {seg.text}
        </span>
      );
    }
    if (seg.kind === 'type') {
      return (
        <span key={idx} className="text-emerald-700 dark:text-emerald-400">
          {seg.text}
        </span>
      );
    }
    if (seg.kind === 'operator') {
      return (
        <span key={idx} className="text-amber-700 dark:text-amber-400">
          {seg.text}
        </span>
      );
    }
    if (seg.kind === 'comment') {
      return (
        <span key={idx} className="italic text-slate-500 dark:text-slate-400">
          {seg.text}
        </span>
      );
    }
    return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
  });
}

function renderTreeNode(
  node: TaggedTextNode,
  key: string,
  onSelectNode?: (node: TaggedTextNode, plainText: string) => void,
): React.ReactNode {
  if (node.kind === 'text') {
    return <React.Fragment key={key}>{renderTokenizedText(node.text ?? '')}</React.Fragment>;
  }

  const children = (node.children ?? []).map((child, idx) =>
    renderTreeNode(child, `${key}-${idx}`, onSelectNode),
  );

  if (node.kind === 'append') {
    return <React.Fragment key={key}>{children}</React.Fragment>;
  }

  const plainText = flattenTaggedText(node).trim();
  const hasInspectMetadata =
    Boolean(onSelectNode) &&
    ((node.rpcInfo !== undefined && node.rpcInfo !== null) || Boolean(node.subexprPos)) &&
    plainText.length > 0;
  const diffClass = getDiffClassName(node.diffStatus);

  if (!hasInspectMetadata) {
    return (
      <span key={key} className={diffClass || undefined}>
        {children}
      </span>
    );
  }

  return (
    <span
      key={key}
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onSelectNode?.(node, plainText);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onSelectNode?.(node, plainText);
        }
      }}
      title={plainText}
      className={`cursor-pointer underline decoration-dotted decoration-slate-400 dark:decoration-slate-500 underline-offset-2 hover:bg-blue-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xs transition-colors ${diffClass}`}
    >
      {children}
    </span>
  );
}

/**
 * Renders Lean 4 `CodeWithInfos` tagged expression trees when available from Lean RPC,
 * preserving diff highlights and clickable subexpression inspection. Falls back cleanly
 * to plain lexical `MathExpression` rendering when no structured tree was received.
 */
export const InteractiveMathTree: React.FC<InteractiveMathTreeProps> = ({
  nodes,
  fallbackText,
  onSelectNode,
  className = '',
}) => {
  if (!nodes) {
    return <MathExpression expression={fallbackText} className={className} />;
  }

  return (
    <code className={`font-mono text-[13px] leading-relaxed ${className}`}>
      {renderTreeNode(nodes, 'root', onSelectNode)}
    </code>
  );
};
