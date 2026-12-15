import React, { useEffect, useState } from 'react';
import { AlertTriangle, Pencil, Trash2, X } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { Project } from '@lvl/proof-model';
import { Button } from '@lvl/ui';

function isValidProjectName(candidate: string): boolean {
  const trimmed = candidate.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= 128 &&
    !trimmed.startsWith('.') &&
    !trimmed.includes('/') &&
    !trimmed.includes('\\') &&
    !trimmed.includes('\0') &&
    trimmed !== '.' &&
    trimmed !== '..'
  );
}

export interface ProjectRenameModalProps {
  project: Project | null;
  open: boolean;
  onConfirm: (newName: string) => void;
  onCancel: () => void;
  t: TranslationDictionary;
}

export const ProjectRenameModal: React.FC<ProjectRenameModalProps> = ({
  project,
  open,
  onConfirm,
  onCancel,
  t,
}) => {
  const [nameInput, setNameInput] = useState('');

  useEffect(() => {
    if (open && project) {
      setNameInput(project.name);
    }
  }, [open, project]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open || !project) {
    return null;
  }

  const trimmed = nameInput.trim();
  const changed = trimmed !== project.name;
  const valid = isValidProjectName(nameInput);
  const showInvalid = trimmed.length > 0 && !valid;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (valid && changed) {
      onConfirm(trimmed);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-rename-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg"
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <Pencil
              className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <h2
                id="project-rename-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {t.project.renameModalTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {t.project.renameModalDescription}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onCancel} aria-label={t.actions.close}>
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1">
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.project.renameCurrentLabel}
            </span>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-700 dark:text-slate-300 break-all">
              {project.name}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="project-rename-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t.project.renamePrompt}
            </label>
            <input
              id="project-rename-input"
              type="text"
              autoFocus
              value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {showInvalid ? (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                {t.project.renameInvalidError}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            {t.actions.cancel}
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={!valid || !changed}>
            {t.actions.renameProject}
          </Button>
        </div>
      </form>
    </div>
  );
};

export interface ProjectDeleteModalProps {
  project: Project | null;
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  t: TranslationDictionary;
}

export const ProjectDeleteModal: React.FC<ProjectDeleteModalProps> = ({
  project,
  open,
  onConfirm,
  onCancel,
  t,
}) => {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open || !project) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-delete-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg">
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <h2
                id="project-delete-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {t.project.deleteModalTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {t.project.deleteConfirm.replace('{name}', project.name)}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onCancel} aria-label={t.actions.close}>
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.workspaceTrust.projectPathLabel}
            </span>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
              {project.rootPath}
            </div>
          </div>

          <div className="rounded-lg border border-red-300/80 dark:border-red-800/70 bg-red-50/70 dark:bg-red-950/30 px-4 py-3 space-y-1">
            <div className="text-xs font-semibold text-red-900 dark:text-red-200">
              {t.project.deleteWarningTitle}
            </div>
            <p className="text-xs text-red-800 dark:text-red-300/90 leading-relaxed">
              {t.project.deleteConfirm.replace('{name}', project.name)}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            {t.actions.cancel}
          </Button>
          <Button variant="danger" size="sm" onClick={onConfirm}>
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.actions.deleteProject}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
