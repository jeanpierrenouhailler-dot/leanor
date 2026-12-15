import type {
  Diagnostic,
  DocumentDeclaration,
  ProofSnapshot,
  VerificationResult,
} from '@lvl/proof-model';
import type { AiExplainRequest } from './bridgeClient';

const DECL_START_PATTERN =
  /^(?:private\s+|protected\s+|noncomputable\s+|@\[[^\]]+\]\s*)*(?:theorem|lemma|example|def|instance|structure|inductive)\b/;
const BOILERPLATE_LINE_PATTERN = /^(?:import|namespace|end|section|open|universe|variable)\b/;

function isBoilerplateOrEmpty(line: string): boolean {
  const trimmed = line.trim();
  return !trimmed || trimmed.startsWith('--') || BOILERPLATE_LINE_PATTERN.test(trimmed);
}

function findBlockEnd(lines: string[], startLine: number): number {
  let end = startLine;
  for (let i = startLine + 1; i < lines.length && i - startLine < 45; i += 1) {
    const trimmed = (lines[i] ?? '').trim();
    if (!trimmed) {
      // Stop on blank line once we have moved past the header/signature line
      if (i > startLine) {
        break;
      }
      continue;
    }
    if (
      DECL_START_PATTERN.test(trimmed) ||
      trimmed.startsWith('-- Mathlib :') ||
      trimmed.startsWith('end ') ||
      trimmed.startsWith('namespace ')
    ) {
      break;
    }
    end = i;
  }
  return end;
}

function expandAboveForContext(lines: string[], startLine: number): number {
  let top = startLine;
  for (let step = 0; step < 3 && top > 0; step += 1) {
    const prev = (lines[top - 1] ?? '').trim();
    if (prev.startsWith('--') || prev.startsWith('#check') || prev.startsWith('#eval')) {
      top -= 1;
    } else {
      break;
    }
  }
  return top;
}

function inferNameFromSnippet(snippetLines: string[]): string | null {
  for (const raw of snippetLines) {
    const trimmed = raw.trim();
    const mathlibComment = /^--\s*Mathlib\s*:\s*([^\s]+)/.exec(trimmed);
    if (mathlibComment?.[1]) {
      return mathlibComment[1];
    }
    const declMatch =
      /^(?:private\s+|protected\s+|noncomputable\s+)*(?:theorem|lemma|def|instance|structure|inductive)\s+([^\s:(]+)/.exec(
        trimmed,
      );
    if (declMatch?.[1]) {
      return declMatch[1];
    }
    const checkMatch = /^#check\s+@?([^\s]+)/.exec(trimmed);
    if (checkMatch?.[1]) {
      return checkMatch[1];
    }
    if (/^example\b/.test(trimmed)) {
      return 'example';
    }
  }
  return null;
}

export function extractAiProofContext(params: {
  language: 'fr' | 'en';
  editorContent: string;
  cursorLine: number;
  proofSnapshot: ProofSnapshot | null;
  declarations: DocumentDeclaration[];
  selectedDeclarationId: string | null;
  diagnostics: Diagnostic[];
  verification: VerificationResult | null;
}): AiExplainRequest {
  const lines = params.editorContent.split('\n');
  const clampedLine = Math.max(0, Math.min(params.cursorLine, Math.max(0, lines.length - 1)));
  const cursorRawLine = (lines[clampedLine] ?? '').trim();
  const hasGoals = (params.proofSnapshot?.goals.length ?? 0) > 0;

  const selectedDecl =
    params.declarations.find((d) => d.id === params.selectedDeclarationId) ??
    params.declarations.find(
      (d) => clampedLine >= d.range.start.line && clampedLine <= d.range.end.line,
    ) ??
    null;

  // Collect declaration blocks directly from editor lines so `example` and
  // freshly inserted Mathlib snippets are covered even if symbols aren't selected.
  const sourceBlocks: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = (lines[i] ?? '').trim();
    if (DECL_START_PATTERN.test(trimmed)) {
      const end = findBlockEnd(lines, i);
      sourceBlocks.push({ start: i, end });
      i = end;
    }
  }

  let focusStart: number | null = null;
  let focusEnd: number | null = null;

  if (selectedDecl) {
    focusStart = expandAboveForContext(lines, selectedDecl.range.start.line);
    focusEnd = Math.min(
      lines.length - 1,
      Math.max(selectedDecl.range.end.line, selectedDecl.range.start.line),
    );
  } else {
    const blockAtCursor = sourceBlocks.find(
      (b) => clampedLine >= expandAboveForContext(lines, b.start) && clampedLine <= b.end,
    );
    if (blockAtCursor) {
      focusStart = expandAboveForContext(lines, blockAtCursor.start);
      focusEnd = blockAtCursor.end;
    } else if (sourceBlocks.length > 0 && !hasGoals && isBoilerplateOrEmpty(cursorRawLine)) {
      // Cursor is still on `import ...` / whitespace: pick the latest example or
      // theorem in the file so the AI explains the actual mathematical proof.
      const latest = sourceBlocks[sourceBlocks.length - 1]!;
      focusStart = expandAboveForContext(lines, latest.start);
      focusEnd = latest.end;
    } else if (params.declarations.length > 0 && !hasGoals && isBoilerplateOrEmpty(cursorRawLine)) {
      const latestDecl = params.declarations[params.declarations.length - 1]!;
      focusStart = expandAboveForContext(lines, latestDecl.range.start.line);
      focusEnd = Math.min(lines.length - 1, latestDecl.range.end.line);
    }
  }

  let snippetLines: string[] = [];
  if (focusStart !== null && focusEnd !== null && focusStart <= focusEnd) {
    snippetLines = lines.slice(focusStart, focusEnd + 1);
  } else if (lines.length > 0 && lines.length <= 35) {
    snippetLines = lines;
  } else {
    const winStart = Math.max(0, clampedLine - 8);
    const winEnd = Math.min(lines.length - 1, clampedLine + 12);
    snippetLines = lines.slice(winStart, winEnd + 1);
  }

  const codeSnippet = snippetLines.join('\n').trim().slice(0, 2500) || null;

  const fallbackStatementLine =
    snippetLines.find((l) => DECL_START_PATTERN.test(l.trim()))?.trim() ??
    snippetLines.find((l) => !isBoilerplateOrEmpty(l))?.trim() ??
    null;

  const tacticSource =
    (isBoilerplateOrEmpty(cursorRawLine) && !hasGoals && fallbackStatementLine
      ? fallbackStatementLine
      : cursorRawLine || fallbackStatementLine || ''
    ).slice(0, 300) || null;

  const theoremName =
    (selectedDecl?.name ?? inferNameFromSnippet(snippetLines))?.slice(0, 200) ?? null;

  const goalText =
    params.proofSnapshot?.goals
      .map((g) => g.targetTypeText)
      .join(' ; ')
      .slice(0, 2000) || null;

  const hypotheses =
    params.proofSnapshot?.goals[0]?.hypotheses
      .slice(0, 10)
      .map((h) => `${h.names.join(' ')} : ${h.typeText}`.slice(0, 300)) ?? [];

  const formattedDiagnostics = params.diagnostics
    .slice(0, 5)
    .map((d) =>
      `[${d.severity} L${d.range.start.line + 1}] ${d.message.replace(/\s+/g, ' ').trim()}`.slice(
        0,
        400,
      ),
    );

  const verificationStatus = params.verification
    ? `${params.verification.status} (errors: ${params.verification.errorCount}, warnings: ${params.verification.warningCount})`.slice(
        0,
        100,
      )
    : null;

  return {
    language: params.language,
    theoremName,
    tacticSource,
    goalText,
    hypotheses,
    codeSnippet,
    diagnostics: formattedDiagnostics,
    verificationStatus,
    question: null,
    targetId: params.proofSnapshot?.id ?? theoremName ?? 'ai-explain',
  };
}
