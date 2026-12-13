import React from 'react';
import { X } from 'lucide-react';
import type { SupportedLocale, TranslationDictionary } from '@lvl/i18n';
import { Button } from '@lvl/ui';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  locale: SupportedLocale;
  onChangeLocale: (locale: SupportedLocale) => void;
  theme: 'light' | 'dark';
  onChangeTheme: (theme: 'light' | 'dark') => void;
  bridgeEndpoint: string;
  t: TranslationDictionary;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  locale,
  onChangeLocale,
  theme,
  onChangeTheme,
  bridgeEndpoint,
  t,
}) => {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="settings-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {t.settings.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.settings.description}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label={t.actions.close}>
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-5 space-y-5">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.languageLabel}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant={locale === 'fr' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onChangeLocale('fr')}
              >
                Français (FR)
              </Button>
              <Button
                variant={locale === 'en' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onChangeLocale('en')}
              >
                English (EN)
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.themeLabel}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant={theme === 'light' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onChangeTheme('light')}
              >
                {t.settings.themeLight}
              </Button>
              <Button
                variant={theme === 'dark' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onChangeTheme('dark')}
              >
                {t.settings.themeDark}
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.bridgeUrlLabel}
            </span>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-700 dark:text-slate-300">
              {bridgeEndpoint}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
              {t.settings.securityNote}
            </p>
          </div>
        </div>

        <div className="flex justify-end px-5 py-3 border-t border-slate-200 dark:border-slate-800">
          <Button variant="primary" size="sm" onClick={onClose}>
            {t.actions.close}
          </Button>
        </div>
      </div>
    </div>
  );
};
