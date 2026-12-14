import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { SupportedLocale, TranslationDictionary } from '@lvl/i18n';
import type { AiFreeModel, AiStatusResponse } from '../bridgeClient';
import { Button, InfoTip } from '@lvl/ui';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  locale: SupportedLocale;
  onChangeLocale: (locale: SupportedLocale) => void;
  theme: 'light' | 'dark';
  onChangeTheme: (theme: 'light' | 'dark') => void;
  bridgeEndpoint: string;
  aiStatus: AiStatusResponse | null;
  onSaveAiConfig: (apiKey: string | null, model: string | null) => Promise<void>;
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
  aiStatus,
  onSaveAiConfig,
  t,
}) => {
  const [aiKeyInput, setAiKeyInput] = useState('');
  const [aiModelInput, setAiModelInput] = useState('');
  const [aiSaving, setAiSaving] = useState(false);
  const [aiSavedTick, setAiSavedTick] = useState(false);
  const [aiSaveError, setAiSaveError] = useState(false);

  useEffect(() => {
    if (open) {
      setAiKeyInput('');
      setAiModelInput(aiStatus?.model ?? '');
      setAiSavedTick(false);
      setAiSaveError(false);
    }
  }, [open, aiStatus?.model]);

  if (!open) {
    return null;
  }

  const handleSaveAi = async () => {
    setAiSaving(true);
    setAiSavedTick(false);
    setAiSaveError(false);
    try {
      await onSaveAiConfig(aiKeyInput.trim() || null, aiModelInput.trim() || null);
      setAiKeyInput('');
      setAiSavedTick(true);
    } catch {
      setAiSaveError(true);
    } finally {
      setAiSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg max-h-[90vh] overflow-auto">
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
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={t.actions.close}
            data-tour="settings-close"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-5 space-y-5">
          <div className="space-y-2">
            <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.languageLabel}
              <InfoTip text={t.tooltips.stLanguage} />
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
            <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.themeLabel}
              <InfoTip text={t.tooltips.stTheme} />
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
            <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.bridgeUrlLabel}
              <InfoTip text={t.tooltips.stEndpoint} />
            </span>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-700 dark:text-slate-300">
              {bridgeEndpoint}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
              {t.settings.securityNote}
            </p>
          </div>

          <div
            className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800"
            data-tour="ai-settings"
          >
            <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.aiSectionTitle}
              <InfoTip text={t.tooltips.stAiSection} />
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.settings.aiSectionDescription}
            </p>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">
                {t.settings.aiStatusLabel} :
              </span>
              <span
                className={`font-medium ${
                  aiStatus?.configured
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
                data-testid="ai-config-status"
              >
                {aiStatus?.configured ? t.settings.aiConfigured : t.settings.aiNotConfigured}
              </span>
            </div>

            <span className="flex items-center gap-1 pt-1">
              <label
                htmlFor="ai-api-key"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.settings.aiKeyLabel}
              </label>
              <InfoTip text={t.tooltips.stAiKey} />
            </span>
            <input
              id="ai-api-key"
              type="password"
              value={aiKeyInput}
              onChange={(e) => setAiKeyInput(e.target.value)}
              placeholder={t.settings.aiKeyPlaceholder}
              autoComplete="off"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <span className="flex items-center gap-1 pt-1">
              <label
                htmlFor="ai-model"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.settings.aiModelLabel}
              </label>
              <InfoTip text={t.tooltips.stAiModel} />
            </span>
            <select
              id="ai-model"
              value={aiModelInput}
              onChange={(e) => setAiModelInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{t.settings.aiModelDefault}</option>
              {(aiStatus?.models ?? []).map((m: AiFreeModel) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
              {aiModelInput && !(aiStatus?.models ?? []).some((m) => m.id === aiModelInput) ? (
                <option value={aiModelInput}>{aiModelInput}</option>
              ) : null}
            </select>

            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleSaveAi()}
                disabled={aiSaving}
              >
                {t.settings.aiSave}
              </Button>
              <InfoTip text={t.tooltips.stAiSave} />
              {aiSavedTick ? (
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  {t.settings.aiSaved}
                </span>
              ) : null}
              {aiSaveError ? (
                <span className="text-[11px] text-red-700 dark:text-red-400" role="alert">
                  {t.settings.aiSaveError}
                </span>
              ) : null}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.settings.aiKeyNote}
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
