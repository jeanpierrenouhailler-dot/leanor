// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WelcomeScreen } from '../../apps/web/src/components/WelcomeScreen';
import { SettingsModal } from '../../apps/web/src/components/SettingsModal';
import type { LeanEnvironment } from '@lvl/proof-model';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');

const healthyEnvironment: LeanEnvironment = {
  elan: { installed: true, path: '/elan', version: 'elan 4.5.0' },
  lean: { installed: true, path: '/lean', version: 'Lean (version 4.36.0)' },
  lake: { installed: true, path: '/lake', version: 'Lake version 5.0.0' },
  osPlatform: 'linux',
  osRelease: '6.12.0',
  readyForFormalVerification: true,
  checkedAt: new Date().toISOString(),
  origin: 'app-derived',
  notes: [],
};

const brokenEnvironment: LeanEnvironment = {
  ...healthyEnvironment,
  lean: { installed: false, path: null, version: null },
};

describe('Welcome page system status', () => {
  afterEach(cleanup);

  it('shows no status panels nor notice when the environment is healthy', () => {
    render(
      <WelcomeScreen
        environment={healthyEnvironment}
        checkingEnvironment={false}
        onOpenSettings={vi.fn()}
        onOpenWorkbench={vi.fn()}
        onOpenDemoAndWorkbench={vi.fn()}
        onOpenDocs={vi.fn()}
        t={t}
      />,
    );

    expect(screen.queryByText(t.welcome.environmentSummaryTitle)).not.toBeInTheDocument();
    expect(screen.queryByText(t.welcome.capabilitiesTitle)).not.toBeInTheDocument();
    expect(screen.queryByText(t.welcome.authorityRuleTitle)).not.toBeInTheDocument();
    expect(screen.queryByText(t.welcome.environmentIssueTitle)).not.toBeInTheDocument();
  });

  it('points to the settings diagnosis when a tool is missing', () => {
    const onOpenSettings = vi.fn();
    render(
      <WelcomeScreen
        environment={brokenEnvironment}
        checkingEnvironment={false}
        onOpenSettings={onOpenSettings}
        onOpenWorkbench={vi.fn()}
        onOpenDemoAndWorkbench={vi.fn()}
        onOpenDocs={vi.fn()}
        t={t}
      />,
    );

    expect(screen.getByText(t.welcome.environmentIssueTitle)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: t.welcome.environmentIssueAction }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('raises no alarm while the first check has not answered', () => {
    render(
      <WelcomeScreen
        environment={null}
        checkingEnvironment={true}
        onOpenSettings={vi.fn()}
        onOpenWorkbench={vi.fn()}
        onOpenDemoAndWorkbench={vi.fn()}
        onOpenDocs={vi.fn()}
        t={t}
      />,
    );

    expect(screen.queryByText(t.welcome.environmentIssueTitle)).not.toBeInTheDocument();
  });

  it('shows the notice when the check ended without an environment', () => {
    render(
      <WelcomeScreen
        environment={null}
        checkingEnvironment={false}
        onOpenSettings={vi.fn()}
        onOpenWorkbench={vi.fn()}
        onOpenDemoAndWorkbench={vi.fn()}
        onOpenDocs={vi.fn()}
        t={t}
      />,
    );

    expect(screen.getByText(t.welcome.environmentIssueTitle)).toBeInTheDocument();
  });
});

describe('Settings modal system status section', () => {
  afterEach(cleanup);

  it('hosts the environment diagnosis, authority rule and guarantees', () => {
    const onRefresh = vi.fn();
    render(
      <SettingsModal
        open
        onClose={() => {}}
        locale="fr"
        onChangeLocale={() => {}}
        theme="light"
        onChangeTheme={() => {}}
        guidedWorkflowVisible={false}
        onChangeGuidedWorkflowVisible={() => {}}
        bridgeEndpoint="/api/bridge"
        environment={healthyEnvironment}
        checkingEnvironment={false}
        onRefreshEnvironment={onRefresh}
        aiStatus={null}
        onSaveAiConfig={vi.fn().mockResolvedValue(undefined)}
        t={t}
      />,
    );

    expect(screen.getByText(t.settings.systemSectionTitle)).toBeInTheDocument();
    expect(screen.getByText('Lean (version 4.36.0)')).toBeInTheDocument();
    expect(screen.getByText(t.welcome.authorityRuleTitle)).toBeInTheDocument();
    expect(screen.getByText(t.welcome.capabilitiesTitle)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: t.actions.recheckEnvironment }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('shows an explicit unavailable message without environment data', () => {
    render(
      <SettingsModal
        open
        onClose={() => {}}
        locale="fr"
        onChangeLocale={() => {}}
        theme="light"
        onChangeTheme={() => {}}
        guidedWorkflowVisible={false}
        onChangeGuidedWorkflowVisible={() => {}}
        bridgeEndpoint="/api/bridge"
        environment={null}
        aiStatus={null}
        onSaveAiConfig={vi.fn().mockResolvedValue(undefined)}
        t={t}
      />,
    );

    expect(screen.getByText(t.settings.systemSectionTitle)).toBeInTheDocument();
    expect(screen.getByText(t.connectionStates.unavailable)).toBeInTheDocument();
  });
});
