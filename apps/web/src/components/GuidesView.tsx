import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  ClipboardCopy,
  Compass,
  FileCode2,
  ListChecks,
  ShieldAlert,
  Target,
  XCircle,
} from 'lucide-react';
import type { GuideCommand, GuideOutcome, TranslationDictionary } from '@lvl/i18n';

export interface GuidesViewProps {
  t: TranslationDictionary;
}

const OUTCOME_STYLES: Record<GuideOutcome['tone'], { box: string; icon: React.ReactNode }> = {
  ok: {
    box: 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
  },
  warn: {
    box: 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40',
    icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
  },
  bad: {
    box: 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40',
    icon: <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />,
  },
  neutral: {
    box: 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900',
    icon: <CircleHelp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />,
  },
};

/** A command block with a copy button; it only claims success when the copy worked. */
const CommandBlock: React.FC<{ command: GuideCommand; t: TranslationDictionary }> = ({
  command,
  t,
}) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <figure className="space-y-1.5">
      <figcaption className="flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
        <span>{command.caption}</span>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={`${t.guide.copy} — ${command.caption}`}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950 cursor-pointer"
        >
          <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
          {copied ? t.guide.copied : t.guide.copy}
        </button>
      </figcaption>
      <pre className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed">
        <code>{command.code}</code>
      </pre>
    </figure>
  );
};

/**
 * Implementation guides: how to get a proof from a large external Lean
 * project to the point where Lean can check it, then explore it in the app.
 * Static documentation: nothing here runs Lean or downloads anything.
 */
export const GuidesView: React.FC<GuidesViewProps> = ({ t }) => {
  const g = t.guide;

  const scrollToStep = (id: string) => {
    document.getElementById(`guide-step-${id}`)?.scrollIntoView?.({ behavior: 'smooth' });
  };

  return (
    <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <header className="space-y-3" data-tour="guides-header">
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {g.title}
          </h1>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {g.subtitle}
        </p>
      </header>

      <article className="space-y-6" aria-labelledby="guide-case-title">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2
            id="guide-case-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {g.caseTitle}
          </h2>
          {g.caseIntro.map((paragraph, idx) => (
            <p key={idx} className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {paragraph}
            </p>
          ))}
          <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <FileCode2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{g.sourceLabel}</span>
            <code className="break-all select-all text-slate-700 dark:text-slate-300">
              {g.sourceUrl}
            </code>
          </p>
        </section>

        <div
          role="note"
          data-tour="guides-not-run"
          className="flex gap-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-4"
        >
          <ShieldAlert
            className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              {g.notRunTitle}
            </p>
            <p className="text-xs text-amber-900/90 dark:text-amber-100/90 leading-relaxed">
              {g.notRunBody}
            </p>
          </div>
        </div>

        <section className="space-y-3" aria-labelledby="guide-facts-title" data-tour="guides-facts">
          <h2
            id="guide-facts-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {g.factsTitle}
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {g.facts.map((fact) => (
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
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {g.factsNote}
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-start">
          <nav
            aria-label={g.contentsLabel}
            data-tour="guides-toc"
            className="lg:sticky lg:top-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
          >
            <p className="px-1 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {g.contentsLabel}
            </p>
            <ol className="space-y-0.5">
              {g.steps.map((step, idx) => (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => scrollToStep(step.id)}
                    className="w-full text-left rounded-md px-2 py-1 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="font-mono text-slate-400 mr-1.5">{idx + 1}.</span>
                    {step.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <section className="min-w-0 space-y-4" aria-labelledby="guide-steps-title">
            <h2
              id="guide-steps-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {g.stepsTitle}
            </h2>
            {g.steps.map((step, idx) => (
              <section
                key={step.id}
                id={`guide-step-${step.id}`}
                aria-labelledby={`guide-step-title-${step.id}`}
                className="scroll-mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <h3
                  id={`guide-step-title-${step.id}`}
                  className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold shrink-0"
                  >
                    {idx + 1}
                  </span>
                  <span className="sr-only">{`${g.stepLabel} ${idx + 1} — `}</span>
                  {step.title}
                </h3>
                <p className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
                  <Target
                    className="w-4 h-4 mt-0.5 text-blue-600 dark:text-blue-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="font-semibold">{g.goalLabel} </span>
                    {step.goal}
                  </span>
                </p>
                {step.paragraphs.map((paragraph, pIdx) => (
                  <p
                    key={pIdx}
                    className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
                  >
                    {paragraph}
                  </p>
                ))}
                {step.commands && step.commands.length > 0 ? (
                  <div className="space-y-3" aria-label={g.commandsLabel}>
                    {step.commands.map((command) => (
                      <CommandBlock key={command.caption} command={command} t={t} />
                    ))}
                  </div>
                ) : null}
                {step.warning ? (
                  <p
                    role="note"
                    className="flex gap-2 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-100 leading-relaxed"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{step.warning}</span>
                  </p>
                ) : null}
                {step.checks && step.checks.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <ListChecks className="w-4 h-4" aria-hidden="true" />
                      {g.checksLabel}
                    </p>
                    <ul className="list-disc pl-6 space-y-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {step.checks.map((check) => (
                        <li key={check}>{check}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            ))}
          </section>
        </div>

        <section
          className="space-y-3"
          aria-labelledby="guide-outcomes-title"
          data-tour="guides-outcomes"
        >
          <h2
            id="guide-outcomes-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {g.outcomesTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{g.outcomesIntro}</p>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {g.outcomes.map((outcome) => (
              <li
                key={outcome.result}
                className={`flex gap-2.5 rounded-lg border p-3 ${OUTCOME_STYLES[outcome.tone].box}`}
              >
                {OUTCOME_STYLES[outcome.tone].icon}
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {outcome.result}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {outcome.meaning}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
          aria-labelledby="guide-limits-title"
        >
          <h2
            id="guide-limits-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {g.limitsTitle}
          </h2>
          <ul className="list-disc pl-6 space-y-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {g.limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </section>
      </article>
    </main>
  );
};
