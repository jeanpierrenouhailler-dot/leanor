// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkbenchView } from '../../apps/web/src/components/WorkbenchView';
import { WelcomeScreen } from '../../apps/web/src/components/WelcomeScreen';
import { getDictionary } from '@lvl/i18n';
import type { Project, Document, LeanEnvironment } from '@lvl/proof-model';

const t = getDictionary('fr');

const project: Project = {
  id: 'proj-1',
  name: 'phase0-demo',
  rootPath: '/tmp/phase0-demo',
  files: [
    { relativePath: 'lakefile.toml', name: 'lakefile.toml', extension: '.toml', sizeBytes: 105 },
    { relativePath: 'lean-toolchain', name: 'lean-toolchain', extension: '', sizeBytes: 25 },
    {
      relativePath: 'Phase0Demo.lean',
      name: 'Phase0Demo.lean',
      extension: '.lean',
      sizeBytes: 263,
    },
  ],
  leanToolchain: 'leanprover/lean4:v4.14.0',
  lakefileKind: 'toml',
  hasMathlib: false,
  mathlibVersion: null,
  isIsolatedDemo: true,
  trustStatus: 'trusted-demo',
  readOnly: false,
  status: 'open',
  origin: 'app-derived',
  inspectedAt: new Date().toISOString(),
};

const leanDocument: Document = {
  id: 'doc-1',
  relativePath: 'Phase0Demo.lean',
  uri: 'file:///tmp/phase0-demo/Phase0Demo.lean',
  languageId: 'lean4',
  version: 1,
  content: 'import Phase0Demo',
  isDirty: false,
  isStaticExample: false,
  origin: 'lean-lsp',
  updatedAt: new Date().toISOString(),
};

const configDocument: Document = {
  ...leanDocument,
  id: 'doc-2',
  relativePath: 'lakefile.toml',
  uri: 'file:///tmp/phase0-demo/lakefile.toml',
};

const noop = () => {};

function renderWorkbench(activeDocument: Document | null) {
  return render(
    <WorkbenchView
      connectionState="connected"
      connectionError={null}
      environment={null}
      project={project}
      activeDocument={activeDocument}
      editorContent="import Phase0Demo"
      cursorPos={{ line: 0, character: 0 }}
      diagnostics={[]}
      declarations={[]}
      selectedDeclarationId={null}
      proofSnapshot={null}
      proofTimeline={null}
      inspectedSubexpr={null}
      isInspectingSubexpr={false}
      subexprUnavailable={false}
      isFileProcessing={false}
      verification={null}
      logs={[]}
      locale="fr"
      t={t}
      availableProjects={[]}
      onOpenProjectPath={noop}
      onRenameProject={noop}
      onDeleteProject={noop}
      onSaveDocument={noop}
      onOpenDemoProject={noop}
      onInspectExternalProject={noop}
      onRequestTrustApproval={noop}
      onCloseProject={noop}
      onSelectFile={noop}
      onSelectDeclaration={noop}
      onChangeEditorContent={noop}
      onCursorChange={noop}
      onSyncDocument={noop}
      onResetDocument={noop}
      onConnectLean={noop}
      onDisconnectLean={noop}
      onRefreshEnvironment={noop}
      onQueryProofState={noop}
      onQueryTimeline={noop}
      onInspectSubexpr={noop}
      onClearSubexpr={noop}
      aiExplanation={null}
      aiBusy={false}
      aiError={null}
      aiConfigured={false}
      onExplainWithAi={noop}
    />,
  );
}

describe('config files vs Lean files in the project panel', () => {
  afterEach(cleanup);

  it('marks settings files with a config badge and a dedicated explanation', () => {
    renderWorkbench(leanDocument);
    const lakefile = screen.getByTitle(t.tooltips.fileConfigLakefile);
    expect(lakefile).toHaveTextContent('lakefile.toml');
    expect(lakefile).toHaveTextContent(t.project.configBadge);
    expect(screen.getByTitle(t.tooltips.fileConfigToolchain)).toBeInTheDocument();
    // Lean files carry no config badge.
    const leanEntry = screen.getByTitle(t.tooltips.wbFileEntry);
    expect(leanEntry).toHaveTextContent('Phase0Demo.lean');
    expect(leanEntry.textContent).not.toContain(t.project.configBadge);
  });

  it('disables syncing and explains why when a settings file is open', () => {
    renderWorkbench(configDocument);
    const sync = screen.getByRole('button', { name: t.actions.syncDocument });
    expect(sync).toBeDisabled();
    expect(screen.getByText(t.tooltips.fileConfigNoticeTitle)).toBeInTheDocument();
    expect(screen.getByText(t.tooltips.fileConfigNoticeBody)).toBeInTheDocument();
  });

  it('keeps syncing enabled for Lean files', () => {
    renderWorkbench(leanDocument);
    expect(screen.getByRole('button', { name: t.actions.syncDocument })).toBeEnabled();
    expect(screen.queryByText(t.tooltips.fileConfigNoticeTitle)).not.toBeInTheDocument();
  });
});

describe('welcome documentation link', () => {
  afterEach(cleanup);

  const environment: LeanEnvironment = {
    osPlatform: 'linux',
    osRelease: 'test',
    elan: { installed: true, path: '/elan', version: '4.5.0' },
    lean: { installed: true, path: '/lean', version: '4.36.0' },
    lake: { installed: true, path: '/lake', version: '5.0.0' },
    readyForFormalVerification: true,
    checkedAt: new Date().toISOString(),
    origin: 'app-derived',
    notes: [],
  };

  it('opens the documentation page when the link is clicked', () => {
    const onOpenDocs = vi.fn();
    render(
      <WelcomeScreen
        environment={environment}
        checkingEnvironment={false}
        onOpenSettings={vi.fn()}
        onOpenWorkbench={vi.fn()}
        onOpenDemoAndWorkbench={vi.fn()}
        onOpenDocs={onOpenDocs}
        t={t}
      />,
    );
    const link = screen.getByRole('button', { name: t.welcome.docsLink });
    fireEvent.click(link);
    expect(onOpenDocs).toHaveBeenCalledTimes(1);
    // The subtitle no longer contains the doc sentence: only the link does.
    expect(screen.getAllByText(/Nouveau sur Lean/).length).toBe(1);
  });
});
