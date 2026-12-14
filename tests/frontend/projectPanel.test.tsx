// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkbenchView } from '../../apps/web/src/components/WorkbenchView';
import type { Project } from '@lvl/proof-model';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');

const noop = () => {};

const makeProject = (name: string, isDemo = false): Project => ({
  id: `proj-${name}`,
  name,
  rootPath: `/tmp/ws/${name}`,
  isIsolatedDemo: isDemo,
  readOnly: !isDemo,
  trustStatus: isDemo ? 'trusted-demo' : 'trusted-user',
  leanToolchain: 'leanprover/lean4:v4.14.0',
  lakefileKind: 'toml',
  hasMathlib: false,
  mathlibVersion: null,
  files: [
    { relativePath: 'Main.lean', name: 'Main.lean', extension: '.lean', sizeBytes: 12 },
  ],
  status: 'open',
  origin: 'app-derived',
  inspectedAt: new Date().toISOString(),
});

function renderWorkbench(project: Project | null, availableProjects: Project[]) {
  return render(
    <WorkbenchView
      connectionState="connected"
      connectionError={null}
      environment={null}
      project={project}
      availableProjects={availableProjects}
      onOpenProjectPath={onOpenProjectPath}
      onRenameProject={onRenameProject}
      onDeleteProject={onDeleteProject}
      onSaveDocument={onSaveDocument}
      activeDocument={null}
      editorContent=""
      cursorPos={{ line: 0, character: 0 }}
      diagnostics={[]}
      declarations={[]}
      proofSnapshot={null}
      proofTimeline={null}
      verification={null}
      logs={[]}
      locale="fr"
      t={t}
      onOpenDemoProject={noop}
      onInspectExternalProject={noop}
      onRequestTrustApproval={noop}
      onCloseProject={noop}
      onSelectFile={noop}
      onChangeEditorContent={noop}
      onCursorChange={noop}
      onSyncDocument={noop}
      onResetDocument={noop}
      onConnectLean={noop}
      onDisconnectLean={noop}
      onRefreshEnvironment={noop}
      onQueryProofState={noop}
      onQueryTimeline={noop}
    />,
  );
}

const onOpenProjectPath = vi.fn();
const onRenameProject = vi.fn();
const onDeleteProject = vi.fn();
const onSaveDocument = vi.fn();

describe('Project & Files panel dynamics', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('lists workspace projects with a live search filter', () => {
    renderWorkbench(null, [makeProject('phase0-demo', true), makeProject('mes-preuves')]);

    expect(screen.getByText('mes-preuves')).toBeInTheDocument();
    expect(screen.getByText('phase0-demo')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(t.project.searchPlaceholder), {
      target: { value: 'mes-' },
    });
    expect(screen.getByText('mes-preuves')).toBeInTheDocument();
    expect(screen.queryByText('phase0-demo')).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(t.project.searchPlaceholder), {
      target: { value: 'inexistant' },
    });
    expect(screen.getByText(t.project.noResults)).toBeInTheDocument();
  });

  it('opens a project from the search list', () => {
    const proj = makeProject('alpha');
    renderWorkbench(null, [proj]);
    fireEvent.click(screen.getByText('alpha'));
    expect(onOpenProjectPath).toHaveBeenCalledWith(proj.rootPath);
  });

  it('shows save/rename/delete for a user project, disabled save until dirty', () => {
    renderWorkbench(makeProject('mes-preuves'), [makeProject('mes-preuves')]);

    const save = screen.getByRole('button', { name: t.actions.saveDocument });
    expect(save).toBeDisabled();
    expect(
      screen.getByRole('button', { name: t.actions.renameProject }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: t.actions.deleteProject }),
    ).toBeInTheDocument();
    expect(onSaveDocument).not.toHaveBeenCalled();
  });

  it('keeps the demo project protected: no rename/delete, save never offered', () => {
    renderWorkbench(makeProject('phase0-demo', true), [makeProject('phase0-demo', true)]);

    expect(screen.queryByRole('button', { name: t.actions.renameProject })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.actions.deleteProject })).not.toBeInTheDocument();
    const save = screen.getByRole('button', { name: t.actions.saveDocument });
    expect(save).toBeDisabled();
  });
});
