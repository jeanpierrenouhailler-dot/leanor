import React from 'react';

const LEAN_KEYWORDS = new Set([
  'theorem',
  'lemma',
  'def',
  'example',
  'structure',
  'inductive',
  'by',
  'intro',
  'intros',
  'exact',
  'rfl',
  'rw',
  'simp',
  'apply',
  'cases',
  'induction',
  'have',
  'let',
  'show',
  'import',
  'namespace',
  'end',
  'variable',
  'open',
  'sorry',
]);

const LEAN_TYPES = new Set(['Nat', 'Int', 'Bool', 'Prop', 'Type', 'Sort', 'String', 'List']);

export interface TokenSegment {
  text: string;
  kind: 'keyword' | 'type' | 'comment' | 'operator' | 'plain';
}

/**
 * Pure lexical tokenizer for Lean 4 display formatting only.
 * Never performs parsing or proof validation.
 */
export function tokenizeLeanLine(line: string): TokenSegment[] {
  const commentIndex = line.indexOf('--');
  const codePart = commentIndex >= 0 ? line.slice(0, commentIndex) : line;
  const commentPart = commentIndex >= 0 ? line.slice(commentIndex) : '';

  const segments: TokenSegment[] = [];
  const regex = /([A-Za-z_][A-Za-z0-9_']*|[→←↔∀∃⊢ℕℤ:=]+|\s+|.)/g;
  let match: RegExpExecArray | null = null;

  while ((match = regex.exec(codePart)) !== null) {
    const token = match[0];
    if (LEAN_KEYWORDS.has(token)) {
      segments.push({ text: token, kind: 'keyword' });
    } else if (LEAN_TYPES.has(token)) {
      segments.push({ text: token, kind: 'type' });
    } else if (/^[→←↔∀∃⊢ℕℤ:=]+$/.test(token)) {
      segments.push({ text: token, kind: 'operator' });
    } else {
      segments.push({ text: token, kind: 'plain' });
    }
  }

  if (commentPart) {
    segments.push({ text: commentPart, kind: 'comment' });
  }

  return segments;
}

export const MathExpression: React.FC<{ expression: string; className?: string }> = ({
  expression,
  className = '',
}) => {
  const tokens = tokenizeLeanLine(expression);
  return (
    <code className={`font-mono text-[13px] leading-relaxed ${className}`}>
      {tokens.map((seg, idx) => {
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
      })}
    </code>
  );
};
