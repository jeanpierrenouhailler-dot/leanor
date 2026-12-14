import React from 'react';
import { ShieldAlert, X } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { Project } from '@lvl/proof-model';
import { Button } from '@lvl/ui';

export interface WorkspaceTrustModalProps {
  project: Project | null;
  open: boolean;
  onApprove: () => void;
  onCancel: () => void;
  t: TranslationDictionary;
}

export const WorkspaceTrustModal: React.FC<WorkspaceTrustModalProps> = ({
  project,
  open,
  onApprove,
  onCancel,
  t,
}) => {
  if (!open || !project) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-trust-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg">
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <h2
                id="workspace-trust-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {t.workspaceTrust.modalTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {t.workspaceTrust.modalDescription}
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

          <div className="rounded-lg border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 space-y-1">
            <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              {t.workspaceTrust.warningTitle}
            </div>
            <p className="text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
              {t.workspaceTrust.warningBody}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            {t.actions.cancel}
          </Button>
          <Button variant="primary" size="sm" onClick={onApprove}>
            {t.workspaceTrust.approveButton}
          </Button>
        </div>
      </div>
    </div>
  );
};
