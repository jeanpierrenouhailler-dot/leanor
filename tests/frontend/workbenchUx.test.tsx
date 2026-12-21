// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import { ProofStateView } from '@lvl/visualizations';
import {
  deriveVerificationResultFromDiagnostics,
  type Document,
  type Project,
  type ProofSnapshot,
  type SubexprPopupInfo,
} from '@lvl/proof-model';
import { WorkbenchView } from '../../apps/web/src/components/WorkbenchView';
import { MathlibLibraryView } from '../../apps/web/src/components/MathlibLibraryView';

const t = getDictionary('fr');

const sampleSnapshot: ProofSnapshot = {
  id: 'snap-1',
  documentUri: 'file:///demo/Basic.lean',
  documentVersion: 1,
  position: { line: 4, character: 2 },
  availability: 'available',
  goals: [
    {
      id: 'g1',
      mvarId: 'mvar-1',
      userName: null,
      hypotheses: [],
      targetTypeText: 'n + 0 = n',
      targetTypeNodes: null,
      rawPrettyText: 'n + 0 = n',
      origin: 'lean-rpc',
    },
  ],
  termGoalText: null,
  rawPlainGoal: null,
  errorMessage: null,
  origin: 'lean-rpc',
  capturedAt: new Date().toISOString(),
};

const sampleSubexpr: SubexprPopupInfo = {
  exprText: 'n + 0',
  typeText: 'Nat',
  explicitExprText: '@HAdd.hAdd Nat Nat Nat instHAdd n 0',
  docString: null,
  origin: 'lean-rpc',
};

describe('UX progressive disclosure, stale subexpr notice, and Mathlib library states', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('hides expert technical details in discovery mode while keeping authority banner and stale subexpr warning', () => {
    const { rerender, container } = render(
      <ProofStateView
        snapshot={sampleSnapshot}
        leanConnected
        inspectedSubexpr={sampleSubexpr}
        subexprStale
        disclosureLevel="discovery"
        t={t}
      />,
    );

    expect(screen.getByText(t.proof.authorityBannerLean)).toBeInTheDocument();
    expect(screen.getByText(t.proof.subexprStale)).toBeInTheDocument();
    expect(container.textContent).toContain('L5');
    expect(container.textContent).not.toContain('L5:3');
    expect(container.textContent).not.toContain('@HAdd.hAdd');

    rerender(
      <ProofStateView
        snapshot={sampleSnapshot}
        leanConnected
        inspectedSubexpr={sampleSubexpr}
        subexprStale={false}
        disclosureLevel="expert"
        t={t}
      />,
    );
    expect(container.textContent).toContain('L5:3');
    expect(container.textContent).toContain('@HAdd.hAdd');
    expect(screen.queryByText(t.proof.subexprStale)).not.toBeInTheDocument();
  });

  it('persists disclosure level in WorkbenchView and never simulates verification when disconnected', () => {
    const doc: Document = {
      id: 'doc-1',
      uri: 'file:///demo/Basic.lean',
      relativePath: 'Phase0Demo/Basic.lean',
      languageId: 'lean4',
      version: 1,
      content: 'theorem demo : True := by trivial',
      isDirty: false,
      isStaticExample: false,
      origin: 'lean-lsp',
      updatedAt: new Date().toISOString(),
    };
    const project: Project = {
      id: 'proj-1',
      name: 'phase0-demo',
      rootPath: '/tmp/phase0-demo',
      isIsolatedDemo: true,
      readOnly: true,
      trustStatus: 'trusted-demo',
      leanToolchain: 'leanprover/lean4:v4.14.0',
      lakefileKind: 'toml',
      hasMathlib: false,
      mathlibVersion: null,
      files: [
        {
          relativePath: 'Phase0Demo/Basic.lean',
          name: 'Basic.lean',
          extension: '.lean',
          sizeBytes: 34,
        },
      ],
      status: 'open',
      origin: 'app-derived',
      inspectedAt: new Date().toISOString(),
    };
    const verification = deriveVerificationResultFromDiagnostics({
      documentUri: doc.uri,
      documentVersion: 1,
      diagnostics: [],
      leanConnected: false,
      hasReceivedLspDiagnostics: false,
    });

    const view = (
      <WorkbenchView
        connectionState="ready"
        connectionError={null}
        project={project}
        activeDocument={doc}
        editorContent={doc.content}
        cursorPos={{ line: 0, character: 0 }}
        diagnostics={[]}
        proofSnapshot={null}
        proofTimeline={null}
        verification={verification}
        logs={[]}
        locale="fr"
        t={t}
        availableProjects={[project]}
        onOpenProjectPath={() => {}}
        onRenameProject={() => {}}
        onDeleteProject={() => {}}
        onSaveDocument={() => {}}
        onOpenDemoProject={() => {}}
        onInspectExternalProject={() => {}}
        onRequestTrustApproval={() => {}}
        onCloseProject={() => {}}
        onSelectFile={() => {}}
        onChangeEditorContent={() => {}}
        onCursorChange={() => {}}
        onSyncDocument={() => {}}
        onResetDocument={() => {}}
        onConnectLean={() => {}}
        onDisconnectLean={() => {}}
        onRefreshEnvironment={() => {}}
        onQueryProofState={() => {}}
        onQueryTimeline={() => {}}
        onExplainWithAi={() => {}}
      />
    );
    const { rerender } = render(view);

    const aiRegion = screen.getByRole('region', { name: t.ai.panelTitle });
    const proofRegion = screen.getByRole('region', { name: t.panels.proofInformation });
    expect(
      Boolean(aiRegion.compareDocumentPosition(proofRegion) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
    expect(
      screen.getByRole('button', { name: (name) => name.includes(t.ai.panelTitle) }),
    ).toHaveAttribute('aria-expanded', 'false');

    for (const level of ['discovery', 'intermediate', 'expert'] as const) {
      fireEvent.click(screen.getByRole('button', { name: t.proof.disclosureLevels[level] }));
      expect(window.localStorage.getItem('lvl.disclosureLevel')).toBe(level);
      expect(screen.getByText(t.proof.unknownOrUnavailable)).toBeInTheDocument();
    }

    // The offline note asks to connect Lean: it leaves once Lean is connected.
    expect(screen.getByText(t.proof.staticIllustrationTitle)).toBeInTheDocument();
    rerender(React.cloneElement(view, { connectionState: 'connected' }));
    expect(screen.queryByText(t.proof.staticIllustrationTitle)).not.toBeInTheDocument();
  });

  it('displays incompatible_toolchain warning and Mathlib setup cancel button', () => {
    const onCancel = vi.fn();
    const { rerender } = render(
      <MathlibLibraryView
        status={{
          workspaceRoot: '/tmp/ws',
          projectPath: '/tmp/ws/mathlib-demo',
          exists: true,
          hasMathlibDep: true,
          toolchain: 'leanprover/lean4:v4.37.0-rc2',
          hostLeanVersion: 'Lean (version 4.14.0)',
          state: 'incompatible_toolchain',
          busy: false,
          step: null,
          lastError: null,
        }}
        importingId={null}
        onInstall={() => {}}
        onCancel={onCancel}
        onImport={() => {}}
        t={t}
        locale="fr"
      />,
    );

    expect(screen.getByText(t.library.stateIncompatibleToolchain)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(t.library.incompatibleToolchainHint))).toBeInTheDocument();
    expect(screen.getByText(t.library.catalogProvenanceNote)).toBeInTheDocument();

    rerender(
      <MathlibLibraryView
        status={{
          workspaceRoot: '/tmp/ws',
          projectPath: '/tmp/ws/mathlib-demo',
          exists: true,
          hasMathlibDep: true,
          toolchain: 'leanprover/lean4:v4.37.0-rc2',
          hostLeanVersion: 'Lean (version 4.14.0)',
          state: 'not_created',
          busy: true,
          step: 'lake exe cache get',
          lastError: null,
        }}
        importingId={null}
        onInstall={() => {}}
        onCancel={onCancel}
        onImport={() => {}}
        t={t}
        locale="fr"
      />,
    );

    const cancelBtn = screen.getByRole('button', { name: t.library.cancelButton });
    fireEvent.click(cancelBtn);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
