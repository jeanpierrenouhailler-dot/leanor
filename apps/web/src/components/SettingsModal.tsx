import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Terminal, X } from 'lucide-react';
import type { SupportedLocale, TranslationDictionary } from '@lvl/i18n';
import type { LeanEnvironment, Project } from '@lvl/proof-model';
import type { AiFreeModel, AiStatusResponse } from '../bridgeClient';
import { Button, InfoTip, StatusLabel } from '@lvl/ui';
import { APP_VERSION, type AppUpdateStatus } from '../useAppUpdates';
import { RELEASE_PAGE_URL } from '../releasePage';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  locale: SupportedLocale;
  onChangeLocale: (locale: SupportedLocale) => void;
  theme: 'light' | 'dark';
  onChangeTheme: (theme: 'light' | 'dark') => void;
  guidedWorkflowVisible: boolean;
  onChangeGuidedWorkflowVisible: (visible: boolean) => void;
  screenTourPrompts?: boolean;
  onChangeScreenTourPrompts?: (enabled: boolean) => void;
  onResetScreenTours?: () => void;
  bridgeEndpoint: string;
  environment?: LeanEnvironment | null;
  project?: Project | null;
  checkingEnvironment?: boolean;
  onRefreshEnvironment?: () => void;
  aiStatus: AiStatusResponse | null;
  onSaveAiConfig: (apiKey: string | null, model: string | null) => Promise<void>;
  t: TranslationDictionary;
  appVersion?: string;
  updateStatus?: AppUpdateStatus;
  onCheckForUpdates?: () => void;
  onOpenReleasePage?: () => void;
  releasePageError?: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  locale,
  onChangeLocale,
  theme,
  onChangeTheme,
  guidedWorkflowVisible,
  onChangeGuidedWorkflowVisible,
  screenTourPrompts = true,
  onChangeScreenTourPrompts,
  onResetScreenTours,
  bridgeEndpoint,
  environment,
  project,
  checkingEnvironment = false,
  onRefreshEnvironment,
  aiStatus,
  onSaveAiConfig,
  t,
  appVersion = APP_VERSION,
  updateStatus = { status: 'checking' },
  onCheckForUpdates,
  onOpenReleasePage,
  releasePageError = false,
}) => {
  const [screenTourResetDone, setScreenTourResetDone] = useState(false);
  const [aiKeyInput, setAiKeyInput] = useState('');
  const [aiModelInput, setAiModelInput] = useState('');
  const [aiSaving, setAiSaving] = useState(false);
  const updatePackageVersion = (
    updateStatus.status === 'available' ? updateStatus.version : appVersion
  ).replace(/^v/, '');
  const [aiSavedTick, setAiSavedTick] = useState(false);
  const [aiSaveError, setAiSaveError] = useState(false);

  useEffect(() => {
    if (open) {
      setAiKeyInput('');
      setAiModelInput(aiStatus?.model ?? '');
      setAiSavedTick(false);
      setAiSaveError(false);
      setScreenTourResetDone(false);
    }
  }, [open, aiStatus?.model]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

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

          {onCheckForUpdates && onOpenReleasePage ? (
            <section
              className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800"
              data-testid="application-updates"
            >
              <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.settings.updateSectionTitle}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.settings.updateVersionLabel}: <span className="font-mono">{appVersion}</span>
              </p>
              <p
                className={`text-xs ${
                  updateStatus.status === 'available'
                    ? 'font-medium text-blue-700 dark:text-blue-300'
                    : updateStatus.status === 'error'
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-600 dark:text-slate-400'
                }`}
                role={updateStatus.status === 'error' ? 'alert' : 'status'}
                aria-live="polite"
              >
                {updateStatus.status === 'checking'
                  ? t.settings.updateChecking
                  : updateStatus.status === 'available'
                    ? `${t.settings.updateAvailableLabel} ${updateStatus.version}`
                    : updateStatus.status === 'up-to-date'
                      ? t.settings.updateUpToDate
                      : updateStatus.status === 'ahead'
                        ? t.settings.updateAhead
                        : t.settings.updateCheckFailed}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {t.settings.updateDownloadHelp}
              </p>
              <code className="block break-all text-[11px] text-slate-700 dark:text-slate-200">
                sha256sum -c Lean.Visual.Lab_{updatePackageVersion}_amd64.deb.sha256
              </code>
              <code className="block break-all text-[11px] text-slate-700 dark:text-slate-200">
                sudo apt install ./Lean.Visual.Lab_{updatePackageVersion}_amd64.deb
              </code>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={updateStatus.status === 'checking'}
                  onClick={onCheckForUpdates}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${updateStatus.status === 'checking' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {updateStatus.status === 'checking'
                      ? t.settings.updateCheckingButton
                      : t.settings.updateCheckButton}
                  </span>
                </Button>
                <Button variant="primary" size="sm" onClick={onOpenReleasePage}>
                  {t.settings.updateDownloadButton}
                </Button>
              </div>
              {releasePageError ? (
                <p className="break-all text-[11px] text-red-700 dark:text-red-300" role="alert">
                  {t.settings.updateOpenFailed} {RELEASE_PAGE_URL}
                </p>
              ) : null}
            </section>
          ) : null}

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

          <div className="space-y-2">
            <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.guidedWorkflowLabel}
              <InfoTip text={t.tooltips.stGuidedWorkflow} />
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant={guidedWorkflowVisible ? 'primary' : 'secondary'}
                size="sm"
                aria-pressed={guidedWorkflowVisible}
                onClick={() => onChangeGuidedWorkflowVisible(true)}
              >
                {t.settings.guidedWorkflowShown}
              </Button>
              <Button
                variant={guidedWorkflowVisible ? 'secondary' : 'primary'}
                size="sm"
                aria-pressed={!guidedWorkflowVisible}
                onClick={() => onChangeGuidedWorkflowVisible(false)}
              >
                {t.settings.guidedWorkflowHidden}
              </Button>
            </div>
          </div>

          {onChangeScreenTourPrompts ? (
            <div className="space-y-2">
              <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.settings.screenTourPromptsLabel}
                <InfoTip text={t.tooltips.stScreenTourPrompts} />
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={screenTourPrompts ? 'primary' : 'secondary'}
                  size="sm"
                  aria-pressed={screenTourPrompts}
                  onClick={() => onChangeScreenTourPrompts(true)}
                >
                  {t.settings.screenTourPromptsShown}
                </Button>
                <Button
                  variant={screenTourPrompts ? 'secondary' : 'primary'}
                  size="sm"
                  aria-pressed={!screenTourPrompts}
                  onClick={() => onChangeScreenTourPrompts(false)}
                >
                  {t.settings.screenTourPromptsHidden}
                </Button>
                {onResetScreenTours ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onResetScreenTours();
                      setScreenTourResetDone(true);
                    }}
                  >
                    {t.settings.screenTourReset}
                  </Button>
                ) : null}
              </div>
              {screenTourResetDone ? (
                <p role="status" className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.settings.screenTourResetDone}
                </p>
              ) : null}
            </div>
          ) : null}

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
            data-tour="settings-system"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.settings.systemSectionTitle}
                <InfoTip text={t.tooltips.stSystem} />
              </span>
              {onRefreshEnvironment ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={checkingEnvironment}
                  onClick={onRefreshEnvironment}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${checkingEnvironment ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{t.actions.recheckEnvironment}</span>
                </Button>
              ) : null}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.settings.systemSectionDescription}
            </p>

            {environment ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {(['elan', 'lean', 'lake'] as const).map((tool) => {
                  const status = environment[tool];
                  return (
                    <div
                      key={tool}
                      className="px-3 py-2 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="flex items-center gap-2 font-mono font-medium text-slate-800 dark:text-slate-200">
                        <Terminal className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span>{tool}</span>
                        <InfoTip
                          text={
                            tool === 'elan'
                              ? t.tooltips.welcomeElan
                              : tool === 'lean'
                                ? t.tooltips.welcomeLean
                                : t.tooltips.welcomeLake
                          }
                        />
                      </div>
                      <StatusLabel
                        tone={status.installed ? 'success' : 'warning'}
                        label={status.installed ? (status.version ?? 'installed') : 'not found'}
                      />
                    </div>
                  );
                })}
                {project ? (
                  <>
                    <div className="px-3 py-2 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                      <span>{t.project.toolchainLabel}</span>
                      <span className="font-mono tabular-nums">{project.leanToolchain ?? '—'}</span>
                    </div>
                    <div className="px-3 py-2 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                      <span>{t.project.mathlibLabel}</span>
                      <span className="font-mono tabular-nums">
                        {project.hasMathlib
                          ? (project.mathlibVersion ?? t.project.mathlibPresent)
                          : t.project.mathlibAbsent}
                      </span>
                    </div>
                  </>
                ) : null}
                <div className="px-3 py-2 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <span>OS</span>
                  <span className="font-mono tabular-nums">
                    {environment.osPlatform} · {environment.osRelease}
                  </span>
                </div>
                {environment.notes.length > 0 ? (
                  <div className="px-3 py-2 space-y-1 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                    {environment.notes.map((note, idx) => (
                      <p key={idx} className="flex items-start gap-1.5">
                        <span aria-hidden="true">•</span>
                        <span>{note}</span>
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {checkingEnvironment ? t.connectionStates.starting : t.connectionStates.unavailable}
              </p>
            )}

            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck
                  className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
                <span>{t.welcome.authorityRuleTitle}</span>
                <InfoTip text={t.tooltips.welcomeAuthority} className="ml-auto" />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {t.welcome.authorityRuleBody}
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                {t.welcome.capabilitiesTitle}
                <InfoTip text={t.tooltips.welcomeCapabilities} className="ml-auto" />
              </h3>
              <ul className="space-y-1.5">
                {t.welcome.capabilityItems.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed"
                  >
                    <span className="font-mono tabular-nums text-[10px] font-semibold text-blue-600 dark:text-blue-400 mt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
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

          <details className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <summary className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              {t.settings.technicalSectionTitle}
              <InfoTip text={t.tooltips.stTechnical} />
            </summary>
            <div className="space-y-3 pt-1">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {t.architecture.subtitle}
              </p>
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {t.architecture.spikeSummaryTitle}
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.architecture.spikeSummaryBody}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.architecture.accessibleDataTitle}
                  </h3>
                  <ul className="space-y-1 text-[10px] text-slate-700 dark:text-slate-300 font-mono leading-relaxed">
                    <li>· textDocument/publishDiagnostics</li>
                    <li>· $/lean/plainGoal (goals[], rendered)</li>
                    <li>· $/lean/plainTermGoal (goal, range)</li>
                    <li>· $/lean/rpc/connect + Lean.Widget.getInteractiveGoals</li>
                    <li>· Lean.Widget.getWidgets (HTML / SVG of ProofWidgets4)</li>
                  </ul>
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.architecture.unavailableDataTitle}
                  </h3>
                  <ul className="space-y-1 text-[10px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    <li>
                      · Standard LSP alone does not emit tactic goals or local hypothesis trees.
                    </li>
                    <li>
                      · Interactive subexpression hover/popups require resolving Lean RPC InfoTree
                      references.
                    </li>
                    <li>· ProofWidgets4 components that need their own JavaScript are not run.</li>
                    <li>
                      · Complete proof-step dependency DAGs require Phase 1 InfoTree / MetaM
                      inspection.
                    </li>
                  </ul>
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {t.architecture.recommendationTitle}
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.architecture.recommendationBody}
                </p>
              </div>
            </div>
          </details>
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
