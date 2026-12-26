import React, { useId, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';

/** Same rule as the bridge: Lean module path made of letters, digits and `_`. */
const NEW_FILE_PATH = /^(?:[A-Za-z][A-Za-z0-9_]{0,63}\/){0,4}[A-Za-z][A-Za-z0-9_]{0,63}\.lean$/;

/** Adds `.lean` when it was left out, and trims spaces and leading slashes. */
export function normaliseNewFilePath(value: string): string {
  const trimmed = value.trim().replace(/^\/+/, '');
  return trimmed && !trimmed.endsWith('.lean') ? `${trimmed}.lean` : trimmed;
}

export function isValidNewFilePath(value: string): boolean {
  return NEW_FILE_PATH.test(value);
}

export type NewFileError = 'invalid' | 'exists' | 'folderMissing' | { message: string };

interface Props {
  t: TranslationDictionary;
  /** Why no file can be created here, or null when it can. */
  blocked: 'demo' | 'untrusted' | null;
  hasMathlib: boolean;
  /** The first folder of the project's Lean files, used to suggest a path. */
  suggestedFolder: string | null;
  /** Resolves to null once the file exists and is open, or to the reason it was refused. */
  onCreate: (relativePath: string) => Promise<NewFileError | null>;
}

export const NewProjectFileForm: React.FC<Props> = ({
  t,
  blocked,
  hasMathlib,
  suggestedFolder,
  onCreate,
}) => {
  const n = t.project.newFile;
  const inputId = useId();
  const hintId = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (blocked) {
    return (
      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        {blocked === 'demo' ? n.demo : n.untrusted}
      </p>
    );
  }

  if (!open) {
    return (
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          setValue(suggestedFolder ? `${suggestedFolder}/` : '');
          setError(null);
          setOpen(true);
        }}
      >
        <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{n.button}</span>
      </Button>
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const path = normaliseNewFilePath(value);
    if (!isValidNewFilePath(path)) {
      setError(n.invalid);
      return;
    }
    setBusy(true);
    setError(null);
    const refused = await onCreate(path);
    setBusy(false);
    if (!refused) {
      setOpen(false);
      setValue('');
      return;
    }
    setError(typeof refused === 'string' ? n[refused] : refused.message);
  };

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-700 p-2"
      data-new-file-form
    >
      <label
        htmlFor={inputId}
        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
      >
        {n.label}
      </label>
      <input
        id={inputId}
        type="text"
        value={value}
        autoFocus
        spellCheck={false}
        autoComplete="off"
        placeholder={n.placeholder}
        aria-describedby={hintId}
        aria-invalid={error ? true : undefined}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
        }}
        className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100"
      />
      <p id={hintId} className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        {n.hint} {hasMathlib ? n.mathlibHint : null}
      </p>
      {error ? (
        <p role="alert" className="text-[11px] text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
      <div className="flex gap-1.5">
        <Button type="submit" variant="primary" size="sm" disabled={busy}>
          {n.create}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>
          {n.cancel}
        </Button>
      </div>
    </form>
  );
};
