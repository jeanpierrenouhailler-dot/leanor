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
  files: [{ relativePath: 'Main.lean', name: 'Main.lean', extension: '.lean', sizeBytes: 12 }],
  status: 'open',
  origin: 'app-derived',
  inspectedAt: new Date().toISOString(),
});

function renderWorkbench(project: Project | null, availableProjects: Project[]) {
  return render(
    <WorkbenchView
      connectionState="connected"
      connectionError={null}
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
    expect(screen.getByRole('button', { name: t.actions.renameProject })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.actions.deleteProject })).toBeInTheDocument();
    expect(onSaveDocument).not.toHaveBeenCalled();
  });

  it('keeps the demo project protected: no rename/delete, save never offered', () => {
    renderWorkbench(makeProject('phase0-demo', true), [makeProject('phase0-demo', true)]);

    expect(screen.queryByRole('button', { name: t.actions.renameProject })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.actions.deleteProject })).not.toBeInTheDocument();
    const save = screen.getByRole('button', { name: t.actions.saveDocument });
    expect(save).toBeDisabled();
  });

  it('uses a dedicated rename modal instead of window.prompt and validates input', () => {
    renderWorkbench(makeProject('mes-preuves'), [makeProject('mes-preuves')]);

    fireEvent.click(screen.getByRole('button', { name: t.actions.renameProject }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(t.project.renameModalTitle);

    const input = screen.getByLabelText(t.project.renamePrompt);
    const submitBtn = dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitBtn).toBeDisabled();

    fireEvent.change(input, { target: { value: '../bad' } });
    expect(screen.getByRole('alert')).toHaveTextContent(t.project.renameInvalidError);
    expect(submitBtn).toBeDisabled();

    fireEvent.change(input, { target: { value: 'nouveau-nom' } });
    expect(submitBtn).toBeEnabled();
    fireEvent.click(submitBtn);

    expect(onRenameProject).toHaveBeenCalledWith('nouveau-nom');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('uses a dedicated delete modal instead of window.confirm', () => {
    const proj = makeProject('a-supprimer');
    renderWorkbench(proj, [proj]);

    fireEvent.click(screen.getByRole('button', { name: t.actions.deleteProject }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(t.project.deleteModalTitle);
    expect(dialog).toHaveTextContent(proj.rootPath);

    fireEvent.click(screen.getByRole('button', { name: t.actions.cancel }));
    expect(onDeleteProject).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: t.actions.deleteProject }));
    const confirmButtons = screen.getAllByRole('button', { name: t.actions.deleteProject });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!);
    expect(onDeleteProject).toHaveBeenCalledTimes(1);
  });

  it('displays granular fileProgress line progress while Lean is checking', () => {
    render(
      <WorkbenchView
        connectionState="connected"
        connectionError={null}
        project={null}
        availableProjects={[]}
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
        isFileProcessing={true}
        fileProgressInfo={{ currentLine: 12, totalLines: 40, activeRanges: 2 }}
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

    expect(screen.getByText('Vérification Lean en cours · L12/40')).toBeInTheDocument();
  });

  it('filters nested workspace projects by path and disambiguates duplicate folder names', () => {
    const first: Project = {
      ...makeProject('lab1'),
      rootPath: '/tmp/ws/algebra/lab1',
    };
    const second: Project = {
      ...makeProject('lab1'),
      rootPath: '/tmp/ws/topology/lab1',
    };
    renderWorkbench(null, [first, second]);

    expect(screen.getByText(/· algebra/)).toBeInTheDocument();
    expect(screen.getByText(/· topology/)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(t.project.searchPlaceholder), {
      target: { value: 'topology' },
    });
    expect(screen.queryByText(/· algebra/)).not.toBeInTheDocument();
    expect(screen.getByText(/· topology/)).toBeInTheDocument();
  });
});
