// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MathlibLibraryView } from '../../apps/web/src/components/MathlibLibraryView';
import { mathlibCatalog } from '@lvl/proof-model';
import type { MathlibStatusResponse } from '../../apps/web/src/bridgeClient';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');

const readyStatus: MathlibStatusResponse = {
  workspaceRoot: '/tmp/workspace',
  projectPath: '/tmp/workspace/mathlib-demo',
  exists: true,
  hasMathlibDep: true,
  toolchain: 'leanprover/lean4:v4.37.0-rc2',
  state: 'ready',
  busy: false,
  step: null,
  lastError: null,
};

const notCreatedStatus: MathlibStatusResponse = {
  ...readyStatus,
  exists: false,
  hasMathlibDep: false,
  toolchain: null,
  state: 'not_created',
};

describe('mathlib catalog content', () => {
  it('groups real theorems into domains with bilingual descriptions', () => {
    expect(mathlibCatalog.length).toBeGreaterThanOrEqual(4);
    const total = mathlibCatalog.reduce((acc, d) => acc + d.entries.length, 0);
    expect(total).toBeGreaterThanOrEqual(18);
    for (const domain of mathlibCatalog) {
      expect(domain.label.fr.length).toBeGreaterThan(0);
      expect(domain.label.en.length).toBeGreaterThan(0);
      for (const entry of domain.entries) {
        // Lean identifiers are dot/underscore separated names.
        expect(entry.id).toMatch(/^[A-Za-z_][\w'.]*$/);
        expect(entry.statement.length).toBeGreaterThan(10);
        expect(entry.example).toContain(':=');
        expect(entry.example.length).toBeGreaterThan(10);
        expect(entry.description.fr.length).toBeGreaterThan(10);
        expect(entry.description.en.length).toBeGreaterThan(10);
      }
    }
  });
});

describe('MathlibLibraryView', () => {
  afterEach(cleanup);

  it('renders the accordion with domains closed by default except the first', () => {
    render(
      <MathlibLibraryView
        status={readyStatus}
        importingId={null}
        onInstall={vi.fn()}
        onImport={vi.fn()}
        t={t}
        locale="fr"
      />,
    );
    const firstDomain = mathlibCatalog[0];
    expect(screen.getByRole('button', { name: new RegExp(firstDomain.label.fr) })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    // First theorem of the first domain is visible.
    expect(screen.getAllByText(firstDomain.entries[0].id).length).toBeGreaterThan(0);
    // A closed domain's entries are not rendered.
    const lastDomain = mathlibCatalog[mathlibCatalog.length - 1];
    expect(screen.queryByText(lastDomain.entries[0].id)).not.toBeInTheDocument();
  });

  it('toggles a domain open and closed', () => {
    render(
      <MathlibLibraryView
        status={readyStatus}
        importingId={null}
        onInstall={vi.fn()}
        onImport={vi.fn()}
        t={t}
        locale="fr"
      />,
    );
    const secondDomain = mathlibCatalog[1];
    const header = screen.getByRole('button', { name: new RegExp(secondDomain.label.fr) });
    expect(header).toHaveAttribute('aria-expanded', 'false');
    act(() => {
      fireEvent.click(header);
    });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    act(() => {
      fireEvent.click(header);
    });
    expect(header).toHaveAttribute('aria-expanded', 'false');
  });

  it('disables imports when Mathlib is not ready and offers installation', () => {
    const onImport = vi.fn();
    const onInstall = vi.fn();
    render(
      <MathlibLibraryView
        status={notCreatedStatus}
        importingId={null}
        onInstall={onInstall}
        onImport={onImport}
        t={t}
        locale="fr"
      />,
    );
    for (const button of screen.getAllByRole('button', { name: t.library.importButton })) {
      expect(button).toBeDisabled();
    }
    const install = screen.getByRole('button', { name: t.library.installButton });
    act(() => {
      fireEvent.click(install);
    });
    expect(onInstall).toHaveBeenCalledTimes(1);
    expect(onImport).not.toHaveBeenCalled();
  });

  it('calls onImport with the catalog entry when ready', () => {
    const onImport = vi.fn();
    render(
      <MathlibLibraryView
        status={readyStatus}
        importingId={null}
        onInstall={vi.fn()}
        onImport={onImport}
        t={t}
        locale="fr"
      />,
    );
    const firstEntry = mathlibCatalog[0].entries[0];
    const importButton = screen
      .getAllByRole('button', { name: t.library.importButton })
      .find((b) => !b.hasAttribute('disabled'));
    expect(importButton).toBeDefined();
    act(() => {
      fireEvent.click(importButton!);
    });
    expect(onImport).toHaveBeenCalledWith(firstEntry);
  });

  it('shows the bridge error and unknown state when the status is null', () => {
    render(
      <MathlibLibraryView
        status={null}
        importingId={null}
        onInstall={vi.fn()}
        onImport={vi.fn()}
        t={t}
        locale="fr"
      />,
    );
    expect(screen.getByText(t.library.stateUnknown)).toBeInTheDocument();
  });

  it('displays the last setup error', () => {
    render(
      <MathlibLibraryView
        status={{ ...readyStatus, state: 'error', lastError: 'lake build failed' }}
        importingId={null}
        onInstall={vi.fn()}
        onImport={vi.fn()}
        t={t}
        locale="fr"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(t.library.errorPrefix);
    expect(screen.getByRole('alert')).toHaveTextContent('lake build failed');
  });

  it('offers to open the ready-to-use examples only when the file exists', () => {
    const onOpenCatalog = vi.fn();
    const { rerender } = render(
      <MathlibLibraryView
        status={readyStatus}
        importingId={null}
        onInstall={() => {}}
        onImport={() => {}}
        onOpenCatalog={onOpenCatalog}
        t={t}
        locale="fr"
      />,
    );
    expect(screen.queryByRole('button', { name: t.library.openCatalogButton })).toBeNull();

    rerender(
      <MathlibLibraryView
        status={{ ...readyStatus, catalogFile: 'MathlibDemo/Catalogue.lean' }}
        importingId={null}
        onInstall={() => {}}
        onImport={() => {}}
        onOpenCatalog={onOpenCatalog}
        t={t}
        locale="fr"
      />,
    );
    expect(screen.getByText('MathlibDemo/Catalogue.lean')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: t.library.openCatalogButton }));
    expect(onOpenCatalog).toHaveBeenCalledTimes(1);
  });
});
