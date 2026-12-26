// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import type { LeanEnvironment, Project } from '@lvl/proof-model';
import { WorkspaceToolbar } from '../../apps/web/src/components/WorkspaceToolbar';

afterEach(cleanup);

const MACHINE = 'Lean (version 4.37.1, Release)';
const SESSION = 'Lean (version 4.37.0-rc2, Release)';
const tool = (version: string) => ({ installed: true, path: null, version });
const environment = {
  elan: tool('elan'),
  lean: tool(MACHINE),
  lake: tool('lake'),
} as unknown as LeanEnvironment;
const project = {
  name: 'mathlib-demo',
  leanToolchain: 'leanprover/lean4:v4.37.0-rc2',
} as unknown as Project;

const show = (props: Partial<React.ComponentProps<typeof WorkspaceToolbar>>) =>
  render(
    <WorkspaceToolbar
      connectionState="ready"
      environment={environment}
      sessionLeanVersion={null}
      project={null}
      locale="fr"
      onChangeLocale={() => {}}
      theme="light"
      onToggleTheme={() => {}}
      onOpenSettings={() => {}}
      onOpenTour={() => {}}
      t={getDictionary('fr')}
      {...props}
    />,
  );

describe('Lean version of the status bar', () => {
  it('is the one of the machine when nothing is open', () => {
    show({});
    // The status bar says "Lean 4.37.1"; the full answer of Lean stays on hover.
    expect(screen.getByText('Lean 4.37.1')).toHaveAttribute('title', MACHINE);
  });

  it('is announced as requested by the project before Lean runs', () => {
    show({ project });
    expect(
      screen.getByText('Lean demandé par le projet : leanprover/lean4:v4.37.0-rc2'),
    ).toBeInTheDocument();
    expect(screen.queryByText(MACHINE)).not.toBeInTheDocument();
  });

  it('is the one the session runs once connected', () => {
    show({ project, connectionState: 'connected', sessionLeanVersion: SESSION });
    expect(screen.getByText('Lean 4.37.0-rc2')).toHaveAttribute('title', SESSION);
    expect(screen.queryByTitle(MACHINE)).not.toBeInTheDocument();
  });
});
