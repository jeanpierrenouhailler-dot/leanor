// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../apps/web/src/App';
import { UnsavedChangesModal } from '../../apps/web/src/components/UnsavedChangesModal';
import { WorkbenchView } from '../../apps/web/src/components/WorkbenchView';
import type { Document, Project } from '@lvl/proof-model';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');
const u = t.unsaved;
const noop = () => {};

const makeProject = (isDemo = false): Project => ({
  id: 'proj-mes-preuves',
  name: isDemo ? 'phase0-demo' : 'mes-preuves',
  rootPath: '/tmp/ws/mes-preuves',
  isIsolatedDemo: isDemo,
  readOnly: !isDemo,
  trustStatus: isDemo ? 'trusted-demo' : 'trusted-user',
  leanToolchain: 'leanprover/lean4:v4.14.0',
  lakefileKind: 'toml',
  hasMathlib: false,
  mathlibVersion: null,
  files: [
    { relativePath: 'A.lean', name: 'A.lean', extension: '.lean', sizeBytes: 12 },
    { relativePath: 'B.lean', name: 'B.lean', extension: '.lean', sizeBytes: 12 },
  ],
  status: 'open',
  origin: 'app-derived',
  inspectedAt: new Date().toISOString(),
});

const makeDocument = (relativePath: string, content: string): Document => ({
  id: `doc-${relativePath}`,
  uri: `file:///tmp/ws/mes-preuves/${relativePath}`,
  relativePath,
  languageId: 'lean4',
  version: 1,
  content,
  isDirty: false,
  isStaticExample: false,
  origin: 'app-derived',
  updatedAt: new Date().toISOString(),
});

function renderWorkbench(props: Partial<React.ComponentProps<typeof WorkbenchView>> = {}) {
  return render(
    <WorkbenchView
      connectionState="ready"
      connectionError={null}
      project={makeProject()}
      availableProjects={[]}
      onOpenProjectPath={noop}
      onRenameProject={noop}
      onDeleteProject={noop}
      onSaveDocument={noop}
      activeDocument={makeDocument('A.lean', 'theorem a : True := trivial')}
      editorContent="theorem a : True := trivial"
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
      {...props}
    />,
  );
}

describe('unsaved state in the workbench', () => {
  afterEach(cleanup);

  it('says nothing is unsaved when the editor holds the file', () => {
    renderWorkbench({ hasUnsavedChanges: false });
    expect(screen.queryByText(u.badge)).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: u.fileMark })).not.toBeInTheDocument();
    // The open file is marked as saved, in green.
    expect(screen.getByRole('img', { name: u.fileSavedMark })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /A\.lean/ })).toHaveClass('text-emerald-700');
    expect(screen.getByRole('button', { name: t.actions.saveDocument })).toBeDisabled();
    expect(screen.getByText(new RegExp(`· ${t.editor.synced}$`))).toBeInTheDocument();
  });

  it('shows unsaved changes near Save, in the editor, on the file and below the editor', () => {
    const onSaveDocument = vi.fn();
    renderWorkbench({ hasUnsavedChanges: true, onSaveDocument });
    expect(screen.getAllByText(u.badge)).toHaveLength(2);
    expect(screen.getByRole('img', { name: u.fileMark })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`· ${t.editor.unsavedChanges}$`))).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: u.fileSavedMark })).not.toBeInTheDocument();
    const save = screen.getByRole('button', { name: t.actions.saveDocument });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(onSaveDocument).toHaveBeenCalledTimes(1);
  });

  it('tells after an import that the file is not saved, with a Save button', () => {
    const onSaveDocument = vi.fn();
    const onDismissImportNotice = vi.fn();
    renderWorkbench({
      hasUnsavedChanges: true,
      importNotice: { name: 'Prime', file: 'A.lean' },
      onSaveDocument,
      onDismissImportNotice,
    });
    const notice = screen.getByText(/« Prime » a été ajouté à la fin de A\.lean/);
    const box = notice.closest('[role="status"]') as HTMLElement;
    fireEvent.click(within(box).getByRole('button', { name: t.actions.saveDocument }));
    expect(onSaveDocument).toHaveBeenCalledTimes(1);
    fireEvent.click(within(box).getByRole('button', { name: u.dismiss }));
    expect(onDismissImportNotice).toHaveBeenCalledTimes(1);
  });

  it('hides the import notice once the file is saved or another file is open', () => {
    renderWorkbench({
      hasUnsavedChanges: false,
      importNotice: { name: 'Prime', file: 'A.lean' },
    });
    expect(screen.queryByText(/« Prime »/)).not.toBeInTheDocument();
    cleanup();
    renderWorkbench({ hasUnsavedChanges: true, importNotice: { name: 'Prime', file: 'B.lean' } });
    expect(screen.queryByText(/« Prime »/)).not.toBeInTheDocument();
  });

  it('never offers to save the read-only demonstration project', () => {
    renderWorkbench({ project: makeProject(true), hasUnsavedChanges: true });
    expect(screen.queryByText(u.badge)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.actions.saveDocument })).toBeDisabled();
    expect(screen.getByRole('img', { name: u.fileMark })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: u.fileSavedMark })).not.toBeInTheDocument();
  });
});

describe('UnsavedChangesModal', () => {
  afterEach(cleanup);

  const modal = (props: Partial<React.ComponentProps<typeof UnsavedChangesModal>> = {}) => {
    const handlers = { onSave: vi.fn(), onDiscard: vi.fn(), onCancel: vi.fn() };
    render(<UnsavedChangesModal open fileName="A.lean" canSave t={t} {...handlers} {...props} />);
    return handlers;
  };

  it('offers to save, to go on without saving, or to cancel', () => {
    const handlers = modal();
    const dialog = screen.getByRole('dialog', { name: u.modalTitle });
    expect(dialog).toHaveTextContent('Le fichier A.lean a été modifié');
    fireEvent.click(screen.getByRole('button', { name: u.save }));
    fireEvent.click(screen.getByRole('button', { name: u.discard }));
    fireEvent.click(screen.getByRole('button', { name: t.actions.cancel }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handlers.onSave).toHaveBeenCalledTimes(1);
    expect(handlers.onDiscard).toHaveBeenCalledTimes(1);
    expect(handlers.onCancel).toHaveBeenCalledTimes(2);
  });

  it('words the question for closing, and has no Save for the demonstration project', () => {
    modal({ closing: true, canSave: false });
    expect(screen.getByText(/Si vous fermez sans enregistrer/)).toBeInTheDocument();
    expect(screen.getByText(u.modalReadOnly)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: u.discardAndClose })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: u.saveAndClose })).not.toBeInTheDocument();
  });
});

describe('the app asks before dropping unsaved changes', () => {
  const files: Record<string, string> = {
    'A.lean': 'theorem a : True := trivial\n',
    'B.lean': 'theorem b : True := trivial\n',
  };
  let saves: { relativePath: string; content: string }[];

  beforeEach(() => {
    window.localStorage.clear();
    saves = [];
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        if (url.endsWith('/health')) return json({ status: 'ok', phase: 1 });
        if (url.endsWith('/bootstrap')) {
          return json({
            token: 'tok-12345678901234567890123456789012',
            expiresAt: new Date(Date.now() + 60000).toISOString(),
          });
        }
        if (url.endsWith('/environment')) {
          return json({
            environment: {
              osPlatform: 'linux',
              osRelease: '6.12',
              elan: { installed: false, path: null, version: null },
              lean: { installed: false, path: null, version: null },
              lake: { installed: false, path: null, version: null },
              readyForFormalVerification: false,
              checkedAt: new Date().toISOString(),
              origin: 'app-derived',
              notes: [],
            },
          });
        }
        if (url.endsWith('/logs')) return json({ logs: [] });
        if (url.endsWith('/projects/inspect')) return json({ project: makeProject() });
        if (url.endsWith('/projects/file')) {
          return json({ document: makeDocument(body.relativePath, files[body.relativePath]) });
        }
        if (url.endsWith('/projects/save-file')) {
          saves.push({ relativePath: body.relativePath, content: body.content });
          files[body.relativePath] = body.content;
          return json({ document: makeDocument(body.relativePath, body.content) });
        }
        if (url.endsWith('/projects')) return json({ projects: [makeProject()] });
        return json({});
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const editor = () => screen.getByRole('textbox', { name: t.panels.leanEditor });
  const fileButton = (name: string) =>
    screen.getAllByRole('button').find((b) => b.textContent?.startsWith(name)) as HTMLElement;

  it('keeps, drops or saves the changes when another file is opened', async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole('button', { name: t.nav.workbench }))[0]);
    fireEvent.click(await screen.findByText('mes-preuves'));
    await waitFor(() => expect(editor()).toHaveValue(files['A.lean']));

    fireEvent.change(editor(), { target: { value: 'theorem a2 : True := trivial\n' } });
    expect(screen.getAllByText(u.badge).length).toBeGreaterThan(0);

    // A page with unsaved changes asks before it is left.
    const leave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leave);
    expect(leave.defaultPrevented).toBe(true);

    // Cancel: the edit stays.
    fireEvent.click(fileButton('B.lean'));
    fireEvent.click(await screen.findByRole('button', { name: t.actions.cancel }));
    expect(editor()).toHaveValue('theorem a2 : True := trivial\n');

    // Go on without saving: B opens, A is unchanged on disk.
    fireEvent.click(fileButton('B.lean'));
    fireEvent.click(await screen.findByRole('button', { name: u.discard }));
    await waitFor(() => expect(editor()).toHaveValue(files['B.lean']));
    expect(saves).toEqual([]);
    expect(screen.queryByText(u.badge)).not.toBeInTheDocument();

    // Save and continue: B is written, then A opens.
    fireEvent.change(editor(), { target: { value: 'theorem b2 : True := trivial\n' } });
    fireEvent.click(fileButton('A.lean'));
    fireEvent.click(await screen.findByRole('button', { name: u.save }));
    await waitFor(() => expect(editor()).toHaveValue('theorem a : True := trivial\n'));
    expect(saves).toEqual([{ relativePath: 'B.lean', content: 'theorem b2 : True := trivial\n' }]);
    // The file list shows the new size on disk (29 bytes instead of 12).
    expect(fileButton('B.lean')).toHaveTextContent('29B');

    // Nothing unsaved: no question.
    fireEvent.click(fileButton('B.lean'));
    await waitFor(() => expect(editor()).toHaveValue('theorem b2 : True := trivial\n'));
    expect(screen.queryByRole('dialog', { name: u.modalTitle })).not.toBeInTheDocument();
  });
});

describe('a file changed on disk outside the application', () => {
  const files: Record<string, string> = {};
  let saves: string[];

  beforeEach(() => {
    window.localStorage.clear();
    files['A.lean'] = 'theorem a : True := trivial\n';
    files['B.lean'] = 'theorem b : True := trivial\n';
    saves = [];
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        if (url.endsWith('/health')) return json({ status: 'ok', phase: 1 });
        if (url.endsWith('/bootstrap')) {
          return json({
            token: 'tok-12345678901234567890123456789012',
            expiresAt: new Date(Date.now() + 60000).toISOString(),
          });
        }
        if (url.endsWith('/environment')) {
          return json({
            environment: {
              osPlatform: 'linux',
              osRelease: '6.12',
              elan: { installed: false, path: null, version: null },
              lean: { installed: false, path: null, version: null },
              lake: { installed: false, path: null, version: null },
              readyForFormalVerification: false,
              checkedAt: new Date().toISOString(),
              origin: 'app-derived',
              notes: [],
            },
          });
        }
        if (url.endsWith('/logs')) return json({ logs: [] });
        if (url.endsWith('/projects/inspect')) return json({ project: makeProject() });
        if (url.endsWith('/projects/file')) {
          return json({ document: makeDocument(body.relativePath, files[body.relativePath]) });
        }
        if (url.endsWith('/projects/save-file')) {
          saves.push(body.content);
          files[body.relativePath] = body.content;
          return json({ document: makeDocument(body.relativePath, body.content) });
        }
        if (url.endsWith('/projects')) return json({ projects: [makeProject()] });
        return json({});
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const editor = () => screen.getByRole('textbox', { name: t.panels.leanEditor });
  const openA = async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole('button', { name: t.nav.workbench }))[0]);
    fireEvent.click(await screen.findByText('mes-preuves'));
    await waitFor(() => expect(editor()).toHaveValue(files['A.lean']));
  };

  it('says so when the window comes back, and reloads the disk version on request', async () => {
    await openA();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    files['A.lean'] = 'theorem a : 1 = 1 := rfl\n';
    fireEvent.focus(window);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(u.diskChanged.replace('{file}', 'A.lean'));
    // The editor keeps its text until asked.
    expect(editor()).toHaveValue('theorem a : True := trivial\n');

    fireEvent.click(within(alert).getByRole('button', { name: u.reloadFromDisk }));
    await waitFor(() => expect(editor()).toHaveValue('theorem a : 1 = 1 := rfl\n'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  it('warns that unsaved changes would be lost, and can keep the editor version instead', async () => {
    await openA();
    fireEvent.change(editor(), { target: { value: 'theorem mine : True := trivial\n' } });
    files['A.lean'] = 'theorem theirs : True := trivial\n';
    fireEvent.focus(window);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(u.diskChangedUnsaved.replace('{file}', 'A.lean'));

    fireEvent.click(within(alert).getByRole('button', { name: u.keepEditorVersion }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(editor()).toHaveValue('theorem mine : True := trivial\n');
    // Still unsaved against the disk's new text; nothing written yet.
    expect(screen.getAllByText(u.badge).length).toBeGreaterThan(0);
    expect(saves).toEqual([]);

    // The same disk text is not reported twice.
    fireEvent.focus(window);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says nothing after the application saved the file itself', async () => {
    await openA();
    fireEvent.change(editor(), { target: { value: 'theorem a3 : True := trivial\n' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.actions.saveDocument })[0]);
    await waitFor(() => expect(saves).toHaveLength(1));
    fireEvent.focus(window);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
