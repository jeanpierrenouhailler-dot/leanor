import React from 'react';
import { Compass, FolderOpen, HelpCircle, Moon, Settings, Sun } from 'lucide-react';
import type { SupportedLocale, TranslationDictionary } from '@lvl/i18n';
import type { EngineConnectionState, LeanEnvironment, Project } from '@lvl/proof-model';
import { Button, InfoTip, StatusLabel, type StatusTone } from '@lvl/ui';

export interface WorkspaceToolbarProps {
  connectionState: EngineConnectionState;
  environment: LeanEnvironment | null;
  /** Version of the Lean the current session runs. */
  sessionLeanVersion: string | null;
  project: Project | null;
  locale: SupportedLocale;
  onChangeLocale: (locale: SupportedLocale) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenTour: () => void;
  /** Starts the contextual help of the current screen; hidden when absent. */
  onOpenScreenHelp?: () => void;
  t: TranslationDictionary;
}

function mapConnectionTone(state: EngineConnectionState): StatusTone {
  switch (state) {
    case 'connected':
      return 'success';
    case 'ready':
      return 'neutral';
    case 'starting':
    case 'connecting':
    case 'disconnecting':
      return 'pending';
    case 'not_installed':
    case 'unavailable':
      return 'warning';
    case 'error':
      return 'error';
  }
}

/**
 * "Lean (version 4.37.1, x86_64-unknown-linux-gnu, commit 1a2b…, Release)" says
 * more than a status bar can hold: it shows "Lean 4.37.1", the rest on hover.
 */
export function shortLeanVersion(version: string): string {
  const match = /^Lean\s*\(version\s+(\S+?)[,)]/.exec(version.trim());
  return match ? `Lean ${match[1]}` : version;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  connectionState,
  environment,
  sessionLeanVersion,
  project,
  locale,
  onChangeLocale,
  theme,
  onToggleTheme,
  onOpenSettings,
  onOpenTour,
  onOpenScreenHelp,
  t,
}) => {
  // The default Lean of the machine is not the one of a project with its own toolchain.
  const machineLeanVersion = environment?.lean.installed
    ? (environment.lean.version ?? undefined)
    : undefined;
  const leanVersionDetail =
    sessionLeanVersion ??
    (project?.leanToolchain
      ? `${t.project.requestedToolchain} ${project.leanToolchain}`
      : machineLeanVersion);

  return (
    <div className="w-full border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 min-w-0">
          <StatusLabel
            tone={mapConnectionTone(connectionState)}
            label={t.connectionStates[connectionState]}
            detail={leanVersionDetail ? shortLeanVersion(leanVersionDetail) : undefined}
            detailTitle={leanVersionDetail}
          />
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 min-w-0">
            <FolderOpen
              className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">
              {project ? `${t.projectStates.open} · ${project.name}` : t.projectStates.closed}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1">
            <div
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              role="group"
              aria-label={t.settings.languageLabel}
            >
              <button
                type="button"
                onClick={() => onChangeLocale('fr')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  locale === 'fr'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => onChangeLocale('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  locale === 'en'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                EN
              </button>
            </div>
            <InfoTip text={t.tooltips.tbLocale} side="bottom" className="max-sm:hidden" />
          </span>

          <span className="inline-flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.settings.themeLight : t.settings.themeDark}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </Button>
            <InfoTip text={t.tooltips.tbTheme} side="bottom" className="max-sm:hidden" />
          </span>

          {onOpenScreenHelp ? (
            <span className="inline-flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={onOpenScreenHelp}
                aria-label={t.screenTour.helpButton}
                data-tour="screen-help"
              >
                <HelpCircle className="w-4 h-4" aria-hidden="true" />
              </Button>
              <InfoTip text={t.tooltips.tbScreenHelp} side="bottom" className="max-sm:hidden" />
            </span>
          ) : null}

          <span className="inline-flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={onOpenTour}
              aria-label={t.onboarding.startButton}
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
            </Button>
            <InfoTip text={t.tooltips.tbTour} side="bottom" className="max-sm:hidden" />
          </span>

          <span className="inline-flex items-center gap-1">
            <Button
              variant="secondary"
              size="sm"
              onClick={onOpenSettings}
              data-tour="open-settings"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.nav.settings}</span>
            </Button>
            <InfoTip text={t.tooltips.tbSettings} side="bottom" className="max-sm:hidden" />
          </span>
        </div>
      </div>
    </div>
  );
};
