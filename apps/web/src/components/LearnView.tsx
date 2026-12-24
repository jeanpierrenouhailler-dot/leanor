import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCopy,
  Clock,
  Footprints,
  GraduationCap,
  Info,
  Lightbulb,
  ListChecks,
  RefreshCw,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  LEARN_EXAMPLES,
  learnRecord,
  recordedAnswer,
  type LearnBlock,
  type LearnChapter,
  type LearnLocaleText,
  type SupportedLocale,
  type TranslationDictionary,
} from '@lvl/i18n';

export interface LearnViewProps {
  t: TranslationDictionary;
  locale: SupportedLocale;
  /** `Lean (version …)` line of the running session, when Lean is connected. */
  sessionLeanVersion: string | null;
  onOpenGlossary: (entryId: string) => void;
}

const SOLVED_KEY = 'lvl.learn.solved';

function readSolved(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SOLVED_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeSolved(ids: string[]): void {
  try {
    window.localStorage.setItem(SOLVED_KEY, JSON.stringify(ids));
  } catch {
    // Progress is a convenience: a private window may refuse storage.
  }
}

export function leanVersionOf(line: string | null): string | null {
  return line?.match(/version (\d+\.\d+\.\d+[^\s,)]*)/)?.[1] ?? null;
}

function codeFor(text: LearnLocaleText, locale: SupportedLocale): string {
  return typeof text === 'string' ? text : text[locale];
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

const TOKEN = /(`[^`]+`|\[\[[a-zA-Z0-9-]+(?:\|[^\]]+)?\]\])/g;

/** Text with `code` and [[glossary-id|label]] links. */
const RichText: React.FC<{
  text: string;
  t: TranslationDictionary;
  onOpenGlossary: (id: string) => void;
}> = ({ text, t, onOpenGlossary }) => (
  <>
    {text.split(TOKEN).map((part, idx) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
        return (
          <code
            key={idx}
            className="rounded bg-slate-100 dark:bg-slate-800 px-1 py-px font-mono text-[0.92em] text-slate-800 dark:text-slate-200"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      const link = part.match(/^\[\[([a-zA-Z0-9-]+)(?:\|([^\]]+))?\]\]$/);
      if (link) {
        const entry = t.glossary.find((e) => e.id === link[1]);
        const label = link[2] ?? entry?.term ?? link[1];
        if (!entry) return <span key={idx}>{label}</span>;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onOpenGlossary(link[1])}
            title={`${entry.term} — ${t.learn.glossaryLinkTitle}`}
            className="inline cursor-pointer underline decoration-dotted decoration-blue-500 underline-offset-2 text-inherit hover:text-blue-700 dark:hover:text-blue-300"
          >
            {label}
          </button>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    })}
  </>
);

const CopyButton: React.FC<{ code: string; t: TranslationDictionary; label: string }> = ({
  code,
  t,
  label,
}) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={`${t.learn.copy} — ${label}`}
      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950 cursor-pointer"
    >
      <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
      {copied ? t.learn.copied : t.learn.copy}
    </button>
  );
};

const CodeView: React.FC<{ code: string; highlightLine?: number | null; label: string }> = ({
  code,
  highlightLine,
  label,
}) => (
  <pre
    aria-label={label}
    className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 py-3 text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed"
  >
    <code>
      {code.split('\n').map((line, idx) => (
        <span
          key={idx}
          data-line={idx + 1}
          className={`block px-3 ${
            highlightLine === idx + 1
              ? 'bg-blue-100 dark:bg-blue-950 border-l-2 border-blue-600'
              : 'border-l-2 border-transparent'
          }`}
        >
          {line || ' '}
        </span>
      ))}
    </code>
  </pre>
);

/** Lean's recorded answer to the example. */
const LeanAnswer: React.FC<{ id: string; locale: SupportedLocale; t: TranslationDictionary }> = ({
  id,
  locale,
  t,
}) => {
  const example = LEARN_EXAMPLES[id];
  const output = recordedAnswer(id, locale)?.output ?? '';
  const tone =
    example.expect === 'error'
      ? {
          box: 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40',
          icon: <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />,
          label: t.learn.leanRejects,
        }
      : example.expect === 'sorry'
        ? {
            box: 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40',
            icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
            label: t.learn.leanSorry,
          }
        : {
            box: 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40',
            icon: (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ),
            label: output ? t.learn.leanAnswer : t.learn.leanSilent,
          };
  return (
    <div className={`rounded-lg border p-3 space-y-1.5 ${tone.box}`} data-testid={`answer-${id}`}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
        {tone.icon}
        {tone.label}
      </p>
      {output ? (
        <pre className="overflow-x-auto whitespace-pre text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed">
          {output}
        </pre>
      ) : null}
    </div>
  );
};

/** Proof states recorded before each line, one step at a time. */
const ProofStepper: React.FC<{
  id: string;
  locale: SupportedLocale;
  comments?: string[];
  t: TranslationDictionary;
  onOpenGlossary: (id: string) => void;
  tourAnchor?: boolean;
}> = ({ id, locale, comments, t, onOpenGlossary, tourAnchor }) => {
  const goals = recordedAnswer(id, locale)?.goals ?? [];
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const code = codeFor(LEARN_EXAMPLES[id].code, locale);
  if (goals.length === 0) return null;
  const total = goals.length + 1;
  const isDone = index === goals.length;
  const current = isDone ? null : goals[index];
  const stepper = (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 text-xs font-medium text-blue-800 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer"
      >
        <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
        {t.learn.stepByStep}
      </button>
      {open ? (
        <div className="space-y-2" role="group" aria-label={t.learn.stepByStep}>
          <CodeView code={code} highlightLine={current?.line ?? null} label={t.learn.stepByStep} />
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                aria-live="polite"
              >
                {`${t.learn.stepLabel} ${index + 1} / ${total} — `}
                {current ? `${t.learn.stepBefore} ${current.line}` : t.learn.stepDone}
              </p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  disabled={index === 0}
                  aria-label={t.learn.stepPrevious}
                  className="rounded-md p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.min(goals.length, i + 1))}
                  disabled={isDone}
                  aria-label={t.learn.stepNext}
                  className="rounded-md p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            {current ? (
              <pre className="overflow-x-auto rounded-md bg-slate-900 text-slate-100 dark:bg-black p-2.5 text-xs font-mono leading-relaxed">
                {current.state}
              </pre>
            ) : (
              <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t.learn.stepDoneBody}
              </p>
            )}
            {current && comments?.[index] ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <RichText text={comments[index]} t={t} onOpenGlossary={onOpenGlossary} />
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
  return tourAnchor ? <div data-tour="learn-first-steps">{stepper}</div> : stepper;
};

const Paragraph: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{children}</p>
);

const NOTE_STYLES = {
  info: {
    box: 'border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40',
    icon: <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />,
  },
  tip: {
    box: 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40',
    icon: <Lightbulb className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />,
  },
  warn: {
    box: 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40',
    icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />,
  },
} as const;

interface BlockContext {
  t: TranslationDictionary;
  locale: SupportedLocale;
  onOpenGlossary: (id: string) => void;
  solved: string[];
  onToggleSolved: (id: string) => void;
  firstExampleId: string | null;
  firstStepsId: string | null;
}

const Block: React.FC<{ block: LearnBlock; ctx: BlockContext }> = ({ block, ctx }) => {
  const { t, locale, onOpenGlossary } = ctx;
  const rich = (text: string) => <RichText text={text} t={t} onOpenGlossary={onOpenGlossary} />;
  const [hint, setHint] = useState(false);
  const [solution, setSolution] = useState(false);

  switch (block.kind) {
    case 'p':
      return <Paragraph>{rich(block.text)}</Paragraph>;
    case 'list': {
      const ListTag = block.ordered ? 'ol' : 'ul';
      return (
        <ListTag
          className={`${block.ordered ? 'list-decimal' : 'list-disc'} pl-6 space-y-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed`}
        >
          {block.items.map((item) => (
            <li key={item}>{rich(item)}</li>
          ))}
        </ListTag>
      );
    }
    case 'table':
      return (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200">
              <tr>
                {block.head.map((cell, idx) => (
                  <th key={idx} scope="col" className="px-3 py-2 font-semibold">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-3 py-2 align-top leading-relaxed ${
                        cIdx === 0
                          ? 'font-medium text-slate-800 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {rich(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'note':
      return (
        <div
          role="note"
          className={`flex gap-2.5 rounded-lg border p-3 ${NOTE_STYLES[block.tone].box}`}
        >
          {NOTE_STYLES[block.tone].icon}
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {block.title}
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {rich(block.text)}
            </p>
          </div>
        </div>
      );
    case 'example': {
      const example = LEARN_EXAMPLES[block.id];
      const code = codeFor(example.code, locale);
      const figure = (
        <figure
          className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
          aria-label={`${t.learn.exampleOf} — ${block.title}`}
        >
          <figcaption className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <BookOpenCheck
                className="w-4 h-4 text-blue-600 dark:text-blue-400"
                aria-hidden="true"
              />
              {block.title}
              {example.mathlib ? (
                <span className="rounded-full bg-violet-100 dark:bg-violet-950 px-2 py-px text-[10px] font-medium text-violet-800 dark:text-violet-200">
                  Mathlib
                </span>
              ) : null}
            </span>
            <CopyButton code={code} t={t} label={block.title} />
          </figcaption>
          {block.intro ? <Paragraph>{rich(block.intro)}</Paragraph> : null}
          <CodeView code={code} label={block.title} />
          <LeanAnswer id={block.id} locale={locale} t={t} />
          <ProofStepper
            id={block.id}
            locale={locale}
            comments={block.steps}
            t={t}
            onOpenGlossary={onOpenGlossary}
            tourAnchor={ctx.firstStepsId === block.id}
          />
          {block.after ? <Paragraph>{rich(block.after)}</Paragraph> : null}
        </figure>
      );
      return ctx.firstExampleId === block.id ? (
        <div data-tour="learn-first-example">{figure}</div>
      ) : (
        figure
      );
    }
    case 'exercise': {
      const statement = codeFor(LEARN_EXAMPLES[block.id].code, locale);
      const solutionCode = codeFor(LEARN_EXAMPLES[block.solution].code, locale);
      const isSolved = ctx.solved.includes(block.id);
      return (
        <article
          className={`space-y-2.5 rounded-xl border p-4 ${
            isSolved
              ? 'border-emerald-300 dark:border-emerald-800'
              : 'border-slate-200 dark:border-slate-800'
          }`}
          aria-labelledby={`exercise-${block.id}`}
        >
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id={`exercise-${block.id}`}
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              <GraduationCap
                className="w-4 h-4 text-blue-600 dark:text-blue-400"
                aria-hidden="true"
              />
              {block.title}
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-px text-[10px] font-medium text-slate-600 dark:text-slate-300">
                {`${t.learn.levelLabel} ${t.learn.levels[block.level]}`}
              </span>
            </h3>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={isSolved}
                onChange={() => ctx.onToggleSolved(block.id)}
                className="accent-emerald-600"
              />
              {isSolved ? t.learn.done : t.learn.markDone}
            </label>
          </header>
          <Paragraph>{rich(block.statement)}</Paragraph>
          <div className="flex justify-end">
            <CopyButton code={statement} t={t} label={block.title} />
          </div>
          <CodeView code={statement} label={block.title} />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setHint((v) => !v)}
              aria-expanded={hint}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <CircleHelp className="w-3.5 h-3.5" aria-hidden="true" />
              {hint ? t.learn.hintHide : t.learn.hintShow}
            </button>
            <button
              type="button"
              onClick={() => setSolution((v) => !v)}
              aria-expanded={solution}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {solution ? t.learn.solutionHide : t.learn.solutionShow}
            </button>
          </div>
          {hint ? (
            <p className="flex gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
              <span>{rich(block.hint)}</span>
            </p>
          ) : null}
          {solution ? (
            <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-3">
              <div className="flex justify-end">
                <CopyButton
                  code={solutionCode}
                  t={t}
                  label={`${block.title} — ${t.learn.solutionShow}`}
                />
              </div>
              <CodeView code={solutionCode} label={`${block.title} — ${t.learn.solutionShow}`} />
              <LeanAnswer id={block.solution} locale={locale} t={t} />
              <ProofStepper
                id={block.solution}
                locale={locale}
                comments={block.steps}
                t={t}
                onOpenGlossary={onOpenGlossary}
              />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.learn.reasoningLabel}
              </p>
              {block.reasoning.map((r) => (
                <Paragraph key={r}>{rich(r)}</Paragraph>
              ))}
            </div>
          ) : null}
        </article>
      );
    }
    case 'pitfall': {
      const code = codeFor(LEARN_EXAMPLES[block.id].code, locale);
      return (
        <article
          className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
          aria-labelledby={`pitfall-${block.id}`}
        >
          <h3
            id={`pitfall-${block.id}`}
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
          >
            <AlertTriangle
              className="w-4 h-4 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            {block.title}
          </h3>
          <CodeView code={code} label={block.title} />
          <LeanAnswer id={block.id} locale={locale} t={t} />
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed">
            <div>
              <dt className="font-semibold text-slate-800 dark:text-slate-100">
                {t.learn.pitfallWhy}
              </dt>
              <dd className="mt-0.5 text-slate-600 dark:text-slate-300">{rich(block.why)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100">
                <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                {t.learn.pitfallFix}
              </dt>
              <dd className="mt-0.5 text-slate-600 dark:text-slate-300">{rich(block.fix)}</dd>
            </div>
          </dl>
        </article>
      );
    }
  }
};

const Chapter: React.FC<{ chapter: LearnChapter; index: number; ctx: BlockContext }> = ({
  chapter,
  index,
  ctx,
}) => {
  const { t } = ctx;
  return (
    <section
      id={`learn-${chapter.id}`}
      aria-labelledby={`learn-title-${chapter.id}`}
      className="scroll-mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
    >
      <header className="space-y-2">
        <h2
          id={`learn-title-${chapter.id}`}
          className="flex flex-wrap items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-100"
        >
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-600 text-white text-sm font-bold shrink-0"
          >
            {index + 1}
          </span>
          <span className="sr-only">{`${t.learn.chapterLabel} ${index + 1} — `}</span>
          {chapter.title}
          <span className="inline-flex items-center gap-1 text-xs font-normal text-slate-500 dark:text-slate-400">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            {`${chapter.minutes} ${t.learn.minutesLabel}`}
          </span>
        </h2>
        <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ListChecks className="w-4 h-4" aria-hidden="true" />
            {t.learn.outcomesLabel}
          </p>
          <ul className="mt-1 list-disc pl-6 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
            {chapter.outcomes.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </div>
      </header>
      {chapter.blocks.map((block, idx) => (
        <Block key={`${chapter.id}-${idx}`} block={block} ctx={ctx} />
      ))}
    </section>
  );
};

/**
 * "Lean fundamentals": a progressive written tutorial. Every example and
 * every answer of Lean shown here was produced by the real Lean compiler
 * (scripts/fundamentals); the page itself runs nothing.
 */
export const LearnView: React.FC<LearnViewProps> = ({
  t,
  locale,
  sessionLeanVersion,
  onOpenGlossary,
}) => {
  const l = t.learn;
  const [solved, setSolved] = useState<string[]>(() => readSolved());

  const exerciseIds = useMemo(
    () => l.chapters.flatMap((c) => c.blocks.flatMap((b) => (b.kind === 'exercise' ? [b.id] : []))),
    [l],
  );
  const firstExampleId = useMemo(() => {
    for (const c of l.chapters) for (const b of c.blocks) if (b.kind === 'example') return b.id;
    return null;
  }, [l]);
  const firstStepsId = useMemo(() => {
    for (const c of l.chapters)
      for (const b of c.blocks)
        if (b.kind === 'example' && (recordedAnswer(b.id, locale)?.goals.length ?? 0) > 0)
          return b.id;
    return null;
  }, [l, locale]);

  const toggleSolved = (id: string) => {
    setSolved((prev) => {
      const next = prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id];
      writeSolved(next);
      return next;
    });
  };

  const tested = learnRecord.testedWith;
  const sessionVersion = leanVersionOf(sessionLeanVersion);
  const versionMessage = !sessionVersion
    ? l.versionUnknown
    : sessionVersion === tested.lean
      ? l.versionSame
      : fill(l.versionDifferent, { version: sessionVersion, lean: tested.lean });
  const totalMinutes = l.chapters.reduce((sum, c) => sum + c.minutes, 0);
  const solvedCount = exerciseIds.filter((id) => solved.includes(id)).length;

  const ctx: BlockContext = {
    t,
    locale,
    onOpenGlossary,
    solved,
    onToggleSolved: toggleSolved,
    firstExampleId,
    firstStepsId,
  };

  const scrollTo = (id: string) => {
    document.getElementById(`learn-${id}`)?.scrollIntoView?.({ behavior: 'smooth' });
  };

  return (
    <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <header className="space-y-3" data-tour="learn-header">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-6 h-6 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {l.title}
          </h1>
        </div>
        <p className="text-xs font-medium uppercase tracking-wide text-blue-700 dark:text-blue-300">
          {l.kindLabel}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {l.subtitle}
        </p>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {l.facts.map((fact) => (
            <div
              key={fact.label}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
            >
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {fact.label}
              </dt>
              <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <section
        data-tour="learn-tested"
        aria-labelledby="learn-tested-title"
        className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-4 space-y-2"
      >
        <h2
          id="learn-tested-title"
          className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-100"
        >
          <BadgeCheck
            className="w-5 h-5 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          {l.testedTitle}
        </h2>
        <p className="text-xs text-emerald-900/90 dark:text-emerald-100/90 leading-relaxed">
          {fill(l.testedBody, {
            date: tested.checkedOn,
            lean: tested.lean,
            mathlib: tested.mathlibRev ? tested.mathlibRev.slice(0, 7) : '—',
          })}
        </p>
        <p
          className="text-xs font-medium text-emerald-900 dark:text-emerald-100"
          data-testid="learn-version"
        >
          {versionMessage}
        </p>
        <details className="text-xs text-emerald-900/90 dark:text-emerald-100/90">
          <summary className="flex items-center gap-1 cursor-pointer font-medium">
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {l.updateTitle}
          </summary>
          <p className="mt-1 leading-relaxed">{l.updateBody}</p>
        </details>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-6 items-start">
        <nav
          aria-label={l.contentsLabel}
          data-tour="learn-toc"
          className="lg:sticky lg:top-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-3"
        >
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {l.contentsLabel}
          </p>
          <ol className="space-y-0.5">
            {l.chapters.map((chapter, idx) => (
              <li key={chapter.id}>
                <button
                  type="button"
                  onClick={() => scrollTo(chapter.id)}
                  className="w-full text-left rounded-md px-2 py-1 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span className="font-mono text-slate-400 mr-1.5">{idx + 1}.</span>
                  {chapter.title}
                </button>
              </li>
            ))}
          </ol>
          <div className="border-t border-slate-100 dark:border-slate-800 pt-2 px-1 space-y-1.5">
            <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {`${(Math.round(totalMinutes / 6) / 10).toLocaleString(locale)} h`}
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-200" data-testid="learn-progress">
              {`${solvedCount} / ${exerciseIds.length} ${l.progressLabel}`}
            </p>
            <div
              className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={exerciseIds.length}
              aria-valuenow={solvedCount}
              aria-label={l.progressLabel}
            >
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${(solvedCount / Math.max(1, exerciseIds.length)) * 100}%` }}
              />
            </div>
          </div>
        </nav>

        <div className="min-w-0 space-y-6">
          {l.chapters.map((chapter, idx) => (
            <Chapter key={chapter.id} chapter={chapter} index={idx} ctx={ctx} />
          ))}
        </div>
      </div>
    </main>
  );
};
