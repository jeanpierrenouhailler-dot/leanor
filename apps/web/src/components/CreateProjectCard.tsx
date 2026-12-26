import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, CircleDashed, FolderPlus, Loader2 } from 'lucide-react';
import type { SupportedLocale, TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';
import type { MathlibMode, ProjectCreationStatusResponse } from '../bridgeClient';

/** Same rule as the bridge: a folder and a Lean package name at once. */
const PROJECT_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;

/** Below this free space, a project with Mathlib is flagged (twice its measured size). */
const LOW_SPACE_FACTOR = 2;

const POLL_MS = 2000;

export interface CreateProjectCardProps {
  t: TranslationDictionary;
  locale: SupportedLocale;
  /** False when Lake is not installed: nothing can be created. */
  /** Null while the environment check has not answered. */
  lakeInstalled: boolean | null;
  getStatus: () => Promise<ProjectCreationStatusResponse>;
  create: (name: string, mathlib: MathlibMode) => Promise<ProjectCreationStatusResponse>;
  cancel: () => Promise<ProjectCreationStatusResponse>;
  onOpenProject: (projectPath: string) => void;
}

type Stage = 'closed' | 'form' | 'confirm' | 'job';

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

function formatBytes(bytes: number, locale: SupportedLocale): string {
  const gib = bytes / 1024 ** 3;
  const number = new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-US', {
    maximumFractionDigits: 1,
  }).format(gib);
  return locale === 'fr' ? `${number} Go` : `${number} GB`;
}

export const CreateProjectCard: React.FC<CreateProjectCardProps> = ({
  t,
  locale,
  lakeInstalled,
  getStatus,
  create,
  cancel,
  onOpenProject,
}) => {
  const c = t.projectCreation;
  const nameId = useId();
  const hintId = useId();
  const [stage, setStage] = useState<Stage>('closed');
  const [name, setName] = useState('');
  const [mode, setMode] = useState<MathlibMode>('download');
  // Sharing is the default once the bridge says it is possible, unless the user chose.
  const modeChosen = useRef(false);
  const [status, setStatus] = useState<ProjectCreationStatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const mounted = useRef(true);
  // The callbacks may be new on every render: keep the latest without re-running effects.
  const getStatusRef = useRef(getStatus);
  getStatusRef.current = getStatus;

  const refresh = useCallback(async () => {
    try {
      const next = await getStatusRef.current();
      if (mounted.current) {
        setStatus(next);
        if (!modeChosen.current) setMode(next.share.available ? 'share' : 'download');
      }
      return next;
    } catch {
      return null;
    }
  }, []);

  // A job started earlier (or from another window) is shown as soon as the page opens.
  useEffect(() => {
    mounted.current = true;
    void refresh().then((current) => {
      if (current?.busy && mounted.current) setStage('job');
    });
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  useEffect(() => {
    if (stage !== 'job' || !status?.busy) return undefined;
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [refresh, stage, status?.busy]);

  const size = formatBytes(status?.mathlibProjectBytes ?? 8.1 * 1024 ** 3, locale);
  const download = formatBytes(status?.mathlibDownloadBytes ?? 0.54 * 1024 ** 3, locale);
  const share = status?.share ?? null;
  const shareValues = {
    toolchain: share?.toolchain?.replace(/^.*:/, '') ?? '?',
    rev: share?.mathlibRev?.slice(0, 7) ?? '?',
    source: share?.source ?? '',
  };
  const unavailable =
    lakeInstalled === null
      ? c.checking
      : !lakeInstalled
        ? c.noLake
        : status && !status.workspaceRoot
          ? c.noWorkspace
          : null;

  const header = (
    <div className="space-y-1">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
        <FolderPlus
          className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400"
          aria-hidden="true"
        />
        <h2>{c.title}</h2>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
        {c.intro}
      </p>
    </div>
  );

  const frame = (children: React.ReactNode) => (
    <section
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
      data-create-project
      data-tour="create-project"
      aria-labelledby={undefined}
    >
      {header}
      {children}
    </section>
  );

  if (unavailable) {
    return frame(<p className="text-xs text-slate-600 dark:text-slate-400">{unavailable}</p>);
  }

  if (stage === 'closed') {
    return frame(
      <Button variant="secondary" size="sm" onClick={() => setStage('form')}>
        <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{c.open}</span>
      </Button>,
    );
  }

  if (stage === 'form') {
    return frame(
      <form
        className="space-y-3 max-w-xl"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!PROJECT_NAME.test(trimmed)) {
            setError(c.nameInvalid);
            return;
          }
          setName(trimmed);
          setError(null);
          setRequestError(null);
          void refresh();
          setStage('confirm');
        }}
      >
        <div className="space-y-1">
          <label
            htmlFor={nameId}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {c.nameLabel}
          </label>
          <input
            id={nameId}
            type="text"
            value={name}
            autoFocus
            spellCheck={false}
            autoComplete="off"
            placeholder={c.namePlaceholder}
            aria-describedby={hintId}
            aria-invalid={error ? true : undefined}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono text-sm text-slate-900 dark:text-slate-100"
          />
          <p id={hintId} className="text-[11px] text-slate-500 dark:text-slate-400">
            {c.nameHint}
          </p>
          {error ? (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          ) : null}
        </div>
        <fieldset className="space-y-2">
          {(['share', 'download', 'none'] as const).map((option) => {
            const disabled = option === 'share' && !share?.available;
            return (
              <label
                key={option}
                data-mathlib-mode={option}
                className={`flex items-start gap-2 rounded-lg border p-2.5 ${
                  disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  mode === option
                    ? 'border-blue-400 dark:border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="mathlib-mode"
                  className="mt-0.5"
                  checked={mode === option}
                  disabled={disabled}
                  onChange={() => {
                    modeChosen.current = true;
                    setMode(option);
                  }}
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                    {option === 'share'
                      ? c.shareMathlib
                      : option === 'download'
                        ? c.withMathlib
                        : c.withoutMathlib}
                  </span>
                  <span className="block text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {option === 'share'
                      ? disabled
                        ? c.shareUnavailable
                        : fill(c.shareMathlibHelp, shareValues)
                      : option === 'download'
                        ? fill(c.withMathlibHelp, { size, download })
                        : c.withoutMathlibHelp}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" size="sm">
            {c.next}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => setStage('closed')}>
            {c.cancel}
          </Button>
        </div>
      </form>,
    );
  }

  if (stage === 'confirm') {
    const root = status?.workspaceRoot ?? '';
    const folder = root ? `${root.replace(/\/+$/, '')}/${name}` : name;
    const free = status?.freeBytes ?? null;
    const low =
      mode === 'download' &&
      free !== null &&
      free < (status?.mathlibProjectBytes ?? 0) * LOW_SPACE_FACTOR;
    return frame(
      <div className="space-y-3 max-w-2xl" data-create-project-confirm>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {c.confirmTitle}
        </h3>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
          <dt className="text-slate-500 dark:text-slate-400">{c.confirmCommand}</dt>
          <dd className="font-mono text-slate-900 dark:text-slate-100 break-all">
            {mode === 'share'
              ? 'lake build'
              : `lake new ${name} ${mode === 'download' ? 'math' : 'lib'}`}
          </dd>
          <dt className="text-slate-500 dark:text-slate-400">{c.confirmFolder}</dt>
          <dd className="font-mono text-slate-900 dark:text-slate-100 break-all">{folder}</dd>
        </dl>
        <p className="text-xs text-slate-700 dark:text-slate-300">
          {mode === 'download'
            ? fill(c.confirmDownload, { size, download })
            : mode === 'share'
              ? fill(c.confirmShare, shareValues)
              : c.confirmNoDownload}{' '}
          {free === null
            ? c.freeSpaceUnknown
            : fill(c.freeSpace, { size: formatBytes(free, locale) })}
        </p>
        {low ? (
          <p className="flex items-center gap-1.5 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {c.lowSpace}
          </p>
        ) : null}
        {requestError ? (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300">
            {requestError}
          </p>
        ) : null}
        <div className="flex gap-2">
          <Button
            variant="primary"
            size="sm"
            disabled={sending}
            onClick={() => {
              setSending(true);
              setRequestError(null);
              create(name, mode)
                .then((next) => {
                  setStatus(next);
                  setStage('job');
                })
                .catch((err: unknown) =>
                  setRequestError(err instanceof Error ? err.message : String(err)),
                )
                .finally(() => setSending(false));
            }}
          >
            {c.start}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setStage('form')}>
            {c.back}
          </Button>
        </div>
      </div>,
    );
  }

  // stage === 'job'
  const job = status;
  if (!job) return frame(null);
  const jobName = job.name ?? name;
  const root = job.workspaceRoot ?? '';
  const jobFolder = root ? `${root.replace(/\/+$/, '')}/${jobName}` : jobName;
  const currentIndex = job.step ? job.steps.indexOf(job.step) : -1;
  const stateOf = (index: number): 'done' | 'running' | 'waiting' => {
    if (job.createdPath) return 'done';
    if (job.busy)
      return index < currentIndex ? 'done' : index === currentIndex ? 'running' : 'waiting';
    return 'waiting';
  };

  return frame(
    <div className="space-y-3 max-w-2xl" data-create-project-job>
      {job.busy ? (
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100" aria-live="polite">
          {fill(c.running, { name: jobName })}
        </h3>
      ) : null}
      {job.busy || job.createdPath ? (
        <ol className="space-y-1.5">
          {job.steps.map((step, index) => {
            const state = stateOf(index);
            return (
              <li
                key={step}
                className="flex items-center gap-2 text-xs"
                data-step={step}
                data-state={state}
              >
                {state === 'done' ? (
                  <CheckCircle2
                    className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400"
                    aria-hidden="true"
                  />
                ) : state === 'running' ? (
                  <Loader2
                    className="w-4 h-4 shrink-0 animate-spin text-blue-600 dark:text-blue-400"
                    aria-hidden="true"
                  />
                ) : (
                  <CircleDashed className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
                )}
                <span className="text-slate-800 dark:text-slate-200">
                  {c.steps[step]}
                  {step === 'lake-new' && job.mathlib === 'download' ? ` ${c.lakeNewMathlib}` : ''}
                </span>
                <span className="text-slate-500 dark:text-slate-400">— {c.stepStates[state]}</span>
              </li>
            );
          })}
        </ol>
      ) : null}
      {job.busy && job.lastOutput ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {c.lastOutput} :{' '}
          <code className="font-mono break-all text-slate-700 dark:text-slate-300">
            {job.lastOutput}
          </code>
        </p>
      ) : null}
      {job.busy ? (
        <Button variant="secondary" size="sm" onClick={() => void cancel().then(setStatus)}>
          {c.stop}
        </Button>
      ) : job.createdPath ? (
        <div className="space-y-2" role="status">
          <p className="text-xs text-slate-800 dark:text-slate-200">
            {fill(c.done, { name: jobName, path: job.createdPath })}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.approveNote}</p>
          <div className="flex gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => onOpenProject(job.createdPath as string)}
            >
              {c.openInWorkbench}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setName('');
                setStage('form');
              }}
            >
              {c.another}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2" role="alert">
          <p className="text-xs text-red-700 dark:text-red-300">
            {job.cancelled
              ? c.cancelled
              : job.errorCode === 'SHARED_MATHLIB_STALE'
                ? c.shareStale
                : job.errorCode === 'SHARED_MATHLIB_REBUILT'
                  ? c.shareRebuilt
                  : fill(c.failed, { error: job.error ?? '' })}
          </p>
          {job.folderExists ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {fill(c.leftoverNote, { path: jobFolder })}
            </p>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setName('');
              setStage('form');
            }}
          >
            {c.another}
          </Button>
        </div>
      )}
    </div>,
  );
};
