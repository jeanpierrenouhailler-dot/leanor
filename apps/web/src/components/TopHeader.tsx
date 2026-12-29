import React from 'react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { EngineConnectionState } from '@lvl/proof-model';
import { Button, InfoTip } from '@lvl/ui';

export type ActivePage =
  'welcome' | 'workbench' | 'explorer' | 'docs' | 'learn' | 'library' | 'guides';

export interface TopHeaderProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  connectionState: EngineConnectionState;
  onPrimaryEngineAction: () => void;
  t: TranslationDictionary;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activePage,
  onNavigate,
  connectionState,
  onPrimaryEngineAction,
  t,
}) => {
  const isConnected = connectionState === 'connected';
  const isBusy =
    connectionState === 'starting' ||
    connectionState === 'connecting' ||
    connectionState === 'disconnecting';

  const navLinkClass = (page: ActivePage) =>
    `text-sm font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
      activePage === page
        ? 'border-blue-600 text-slate-900 dark:border-blue-400 dark:text-slate-100'
        : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
    }`;

  return (
    <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          data-tour="nav-welcome"
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          <img src="/favicon.svg" alt="" width={28} height={28} className="rounded-[7px]" />
          {t.appName}
        </button>

        <nav
          className="hidden xl:flex items-center gap-4"
          aria-label="Primary navigation"
          data-tour="main-nav"
        >
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate('welcome')}
              className={navLinkClass('welcome')}
            >
              {t.nav.welcome}
            </button>
            <InfoTip text={t.tooltips.navWelcome} side="bottom" />
          </span>
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate('workbench')}
              className={navLinkClass('workbench')}
              data-tour="nav-workbench"
            >
              {t.nav.workbench}
            </button>
            <InfoTip text={t.tooltips.navWorkbench} side="bottom" />
          </span>
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate('explorer')}
              className={navLinkClass('explorer')}
              data-tour="nav-explorer"
            >
              {t.nav.explorer}
            </button>
            <InfoTip text={t.tooltips.navExplorer} side="bottom" />
          </span>
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate('docs')}
              className={navLinkClass('docs')}
              data-tour="nav-docs"
            >
              {t.nav.documentation}
            </button>
            <InfoTip text={t.tooltips.navDocs} side="bottom" />
          </span>
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className={navLinkClass('learn')}
              data-tour="nav-learn"
            >
              {t.nav.learn}
            </button>
            <InfoTip text={t.tooltips.navLearn} side="bottom" />
          </span>
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className={navLinkClass('library')}
              data-tour="nav-library"
            >
              {t.nav.library}
            </button>
            <InfoTip text={t.tooltips.navLibrary} side="bottom" />
          </span>
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate('guides')}
              className={navLinkClass('guides')}
              data-tour="nav-guides"
            >
              {t.nav.guides}
            </button>
            <InfoTip text={t.tooltips.navGuides} side="bottom" />
          </span>
        </nav>

        <div className="flex items-center gap-1.5 shrink-0" data-tour="connect-lean">
          <InfoTip text={t.tooltips.connectPrimary} side="bottom" />
          <Button
            variant={isConnected ? 'secondary' : 'primary'}
            size="sm"
            disabled={isBusy}
            onClick={onPrimaryEngineAction}
            data-tour="video-connect-lean"
          >
            {isConnected ? t.actions.disconnectLean : t.actions.connectLean}
          </Button>
        </div>
      </div>

      <nav
        className="flex xl:hidden items-center gap-5 px-4 pb-2.5 overflow-x-auto border-t border-slate-100 dark:border-slate-800 pt-2"
        aria-label="Mobile navigation"
        data-tour="main-nav"
      >
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          className={navLinkClass('welcome')}
        >
          {t.nav.welcome}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('workbench')}
          className={navLinkClass('workbench')}
        >
          {t.nav.workbench}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('explorer')}
          className={navLinkClass('explorer')}
        >
          {t.nav.explorer}
        </button>
        <button type="button" onClick={() => onNavigate('docs')} className={navLinkClass('docs')}>
          {t.nav.documentation}
        </button>
        <button type="button" onClick={() => onNavigate('learn')} className={navLinkClass('learn')}>
          {t.nav.learn}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('library')}
          className={navLinkClass('library')}
        >
          {t.nav.library}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('guides')}
          className={navLinkClass('guides')}
        >
          {t.nav.guides}
        </button>
      </nav>
    </header>
  );
};
