import React from 'react';
import { Download, Sparkles } from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';
import { RELEASE_PAGE_URL } from '../releasePage';

export interface AppUpdateBannerProps {
  version: string;
  t: TranslationDictionary;
  onDownload: () => void;
  releasePageError: boolean;
}

export const AppUpdateBanner: React.FC<AppUpdateBannerProps> = ({
  version,
  t,
  onDownload,
  releasePageError,
}) => {
  const packageVersion = version.replace(/^v/, '');
  return (
    <section
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-200 bg-blue-50 px-4 py-3 dark:border-blue-900 dark:bg-blue-950/50 sm:px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <Sparkles
          className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-300"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t.settings.updateBannerTitle} <span className="font-mono">{version}</span>
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t.settings.updateDownloadHelp}
          </p>
          <code className="block text-xs text-slate-700 dark:text-slate-200">
            sha256sum -c Lean.Visual.Lab_{packageVersion}_amd64.deb.sha256
          </code>
          <code className="block text-xs text-slate-700 dark:text-slate-200">
            sudo apt install ./Lean.Visual.Lab_{packageVersion}_amd64.deb
          </code>
          {releasePageError ? (
            <p className="break-all text-xs text-red-700 dark:text-red-300" role="alert">
              {t.settings.updateOpenFailed} {RELEASE_PAGE_URL}
            </p>
          ) : null}
        </div>
      </div>
      <Button
        variant="primary"
        size="sm"
        onClick={onDownload}
        className="shrink-0 self-start sm:self-auto"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.settings.updateDownloadButton}</span>
      </Button>
    </section>
  );
};
