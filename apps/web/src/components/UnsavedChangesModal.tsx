import React, { useEffect } from 'react';
import { AlertTriangle, Save } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';

export interface UnsavedChangesModalProps {
  open: boolean;
  /** Path of the file, relative to the project. */
  fileName: string;
  /** False in the read-only demonstration project: the changes can only be dropped. */
  canSave: boolean;
  /** Closing the window rather than leaving the file. */
  closing?: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
  t: TranslationDictionary;
}

/**
 * Asked before an action that would replace the editor's text (another
 * file, another project, closing): the changes only live in the editor
 * until they are saved.
 */
export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  open,
  fileName,
  canSave,
  closing = false,
  onSave,
  onDiscard,
  onCancel,
  t,
}) => {
  const u = t.unsaved;
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-title"
      aria-describedby="unsaved-description"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg">
        <div className="flex items-start gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <AlertTriangle
            className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2
              id="unsaved-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {u.modalTitle}
            </h2>
            <p
              id="unsaved-description"
              className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
            >
              {(closing ? u.modalBodyClosing : u.modalBody).replace('{file}', fileName)}
            </p>
            {!canSave ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {u.modalReadOnly}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3.5">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            {t.actions.cancel}
          </Button>
          <Button variant="secondary" size="sm" onClick={onDiscard}>
            {closing ? u.discardAndClose : u.discard}
          </Button>
          {canSave ? (
            <Button variant="primary" size="sm" onClick={onSave} autoFocus>
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{closing ? u.saveAndClose : u.save}</span>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
