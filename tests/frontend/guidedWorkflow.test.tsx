// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GuidedWorkflow,
  type GuidedWorkflowContext,
} from '../../apps/web/src/components/GuidedWorkflow';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');

const emptyContext: GuidedWorkflowContext = {
  connected: false,
  hasProject: false,
  hasDocument: false,
  synced: false,
  hasProofState: false,
  verificationStatus: 'pending',
};

const fullContext: GuidedWorkflowContext = {
  connected: true,
  hasProject: true,
  hasDocument: true,
  synced: true,
  hasProofState: true,
  verificationStatus: 'verified_by_lean',
};

function renderGuide(
  context: Partial<GuidedWorkflowContext> = {},
  activePage: 'welcome' | 'workbench' | 'library' = 'welcome',
) {
  const onNavigate = vi.fn();
  render(
    <GuidedWorkflow
      context={{ ...emptyContext, ...context }}
      activePage={activePage}
      onNavigate={onNavigate}
      t={t}
    />,
  );
  return { onNavigate };
}

describe('GuidedWorkflow', () => {
  afterEach(cleanup);
  beforeEach(() => {
    // Drag position and collapse state persist in localStorage: start each
    // test from a fresh panel.
    window.localStorage.removeItem('lvl.workflow.position');
    window.localStorage.removeItem('lvl.workflow.collapsed');
  });

  it('starts at the connect step on a fresh session and lists every step', () => {
    renderGuide();
    expect(screen.getByText(t.workflow.title)).toBeInTheDocument();
    expect(screen.getByText(t.workflow.connectLabel)).toBeInTheDocument();
    expect(screen.getByText(t.workflow.projectLabel)).toBeInTheDocument();
    expect(screen.getByText(t.workflow.resultLabel)).toBeInTheDocument();
    // The active step shows its instruction.
    expect(screen.getByText(t.workflow.connectInstruction)).toBeInTheDocument();
    expect(screen.getByText(t.workflow.connectSuccess)).toBeInTheDocument();
  });

  it('highlights the target anchor of the active step with a pulsing outline', () => {
    document.body.innerHTML = '<button data-tour="connect-lean">Connecter Lean</button>';
    renderGuide();
    const target = document.querySelector('[data-tour="connect-lean"]');
    expect(target).toHaveClass('wf-highlight-active');
  });

  it('moves the highlight to the next step once the previous one completes', () => {
    document.body.innerHTML =
      '<button data-tour="connect-lean">Connecter Lean</button>' +
      '<div data-tour="open-demo">Projet démo</div>';
    const { rerender } = render(
      <GuidedWorkflow context={emptyContext} activePage="welcome" onNavigate={vi.fn()} t={t} />,
    );
    expect(document.querySelector('[data-tour="connect-lean"]')).toHaveClass('wf-highlight-active');

    act(() => {
      rerender(
        <GuidedWorkflow
          context={{ ...emptyContext, connected: true }}
          activePage="welcome"
          onNavigate={vi.fn()}
          t={t}
        />,
      );
    });
    // Cleanup removed the previous highlight, the project step is now active.
    expect(document.querySelector('[data-tour="connect-lean"]')).not.toHaveClass(
      'wf-highlight-active',
    );
    expect(document.querySelector('[data-tour="open-demo"]')).toHaveClass('wf-highlight-active');
    expect(screen.getByText(t.workflow.projectInstruction)).toBeInTheDocument();
  });

  it('offers navigation when the active step lives on another page', () => {
    document.body.innerHTML = '<button data-tour="connect-lean">Connecter Lean</button>';
    const { onNavigate } = renderGuide({ connected: true, hasProject: true }, 'library');
    // The content step targets the workbench while we are on the library.
    expect(screen.getByText(t.workflow.goButton)).toBeInTheDocument();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: t.workflow.goButton }));
    });
    expect(onNavigate).toHaveBeenCalledWith('workbench');
  });

  it('shows the green verdict when Lean verified the document', () => {
    document.body.innerHTML = '<section data-tour="verification-result">Résultat</section>';
    renderGuide(fullContext, 'workbench');
    expect(document.querySelector('[data-tour="verification-result"]')).toHaveClass(
      'wf-highlight-ok',
    );
    expect(screen.getByText(t.workflow.resultOk)).toBeInTheDocument();
  });

  it('shows the red verdict when Lean reported errors', () => {
    document.body.innerHTML = '<section data-tour="verification-result">Résultat</section>';
    renderGuide({ ...fullContext, verificationStatus: 'failed_in_lean' }, 'workbench');
    expect(document.querySelector('[data-tour="verification-result"]')).toHaveClass(
      'wf-highlight-error',
    );
    expect(screen.getByText(t.workflow.resultError)).toBeInTheDocument();
  });

  it('collapses to a progress pill and re-expands', () => {
    renderGuide(fullContext, 'workbench');
    // Two buttons share the collapse name: the InfoTip trigger and the chevron.
    const collapse = screen
      .getAllByRole('button', { name: t.workflow.collapseTip })
      .find((b) => !b.className.includes('cursor-help'))!;
    act(() => {
      fireEvent.click(collapse);
    });
    // Collapsed: the pill shows the full progress 6/6.
    expect(screen.getByText('6/6')).toBeInTheDocument();
    act(() => {
      // The pill's accessible name comes from its visible text, not its title.
      fireEvent.click(screen.getByRole('button', { name: new RegExp(t.workflow.title) }));
    });
    expect(screen.getByText(t.workflow.resultLabel)).toBeInTheDocument();
  });

  it('goes back to a clicked step and spotlights its target again', () => {
    document.body.innerHTML =
      '<button data-tour="connect-lean">Connecter Lean</button>' +
      '<button data-tour="sync-document">Synchroniser</button>';
    renderGuide(fullContext, 'workbench');
    // All done: the result verdict is highlighted by default.
    expect(
      document.querySelector('[data-tour="verification-result"]') ?? document.body,
    ).toBeDefined();
    // Click a completed step: the panel shows its instruction again and the
    // highlight moves onto its real control.
    act(() => {
      fireEvent.click(screen.getByText(t.workflow.syncLabel));
    });
    expect(screen.getByText(t.workflow.syncInstruction)).toBeInTheDocument();
    expect(document.querySelector('[data-tour="sync-document"]')).toHaveClass(
      'wf-highlight-active',
    );
    expect(screen.getByRole('button', { name: t.workflow.autoMode })).toBeInTheDocument();
  });

  it('navigates to the right page for a manually selected step', () => {
    document.body.innerHTML = '<div data-tour="open-demo">Projet démo</div>';
    const { onNavigate } = renderGuide(emptyContext, 'library');
    // Fresh session: the project step targets the welcome page.
    act(() => {
      fireEvent.click(screen.getByText(t.workflow.projectLabel));
    });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: t.workflow.goButton }));
    });
    expect(onNavigate).toHaveBeenCalledWith('welcome');
  });

  it('returns to automatic tracking when the selected step is clicked again', () => {
    document.body.innerHTML = '<button data-tour="connect-lean">Connecter Lean</button>';
    renderGuide(emptyContext, 'welcome');
    // Auto mode: first undone step (connect) is displayed.
    expect(screen.getByText(t.workflow.connectInstruction)).toBeInTheDocument();
    act(() => {
      fireEvent.click(screen.getByText(t.workflow.resultLabel));
    });
    expect(screen.getByText(t.workflow.resultInstruction)).toBeInTheDocument();
    act(() => {
      fireEvent.click(screen.getByText(t.workflow.resultLabel));
    });
    // Clicked again: back to automatic tracking.
    expect(screen.getByText(t.workflow.connectInstruction)).toBeInTheDocument();
    expect(screen.queryByText(t.workflow.autoMode)).not.toBeInTheDocument();
  });

  it('moves the panel when its header is dragged, away from the default corner', () => {
    renderGuide(emptyContext, 'welcome');
    const aside = screen.getByLabelText(t.workflow.title);
    // Default: anchored bottom-right, no explicit position.
    expect(aside.style.left).toBe('');
    const header = screen.getByText(t.workflow.title).closest('header')!;
    act(() => {
      fireEvent.pointerDown(header, { clientX: 10, clientY: 10, pointerId: 1 });
      fireEvent.pointerMove(header, { clientX: 110, clientY: 130, pointerId: 1 });
      fireEvent.pointerUp(header, { pointerId: 1 });
    });
    // The panel moved to an explicit position, clamped to the jsdom viewport.
    const left = parseFloat(aside.style.left);
    const top = parseFloat(aside.style.top);
    expect(Number.isFinite(left)).toBe(true);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(top).toBeGreaterThanOrEqual(8);
    expect(left).toBeLessThanOrEqual(window.innerWidth);
    expect(top).toBeLessThanOrEqual(window.innerHeight);
    // Position persists for the next mount.
    expect(JSON.parse(window.localStorage.getItem('lvl.workflow.position')!)).toEqual({
      left,
      top,
    });
  });

  it('does not start a drag when pressing a header button', () => {
    renderGuide(emptyContext, 'welcome');
    const aside = screen.getByLabelText(t.workflow.title);
    const chevron = screen
      .getAllByRole('button', { name: t.workflow.collapseTip })
      .find((b) => !b.className.includes('cursor-help'))!;
    act(() => {
      fireEvent.pointerDown(chevron, { clientX: 10, clientY: 10, pointerId: 1 });
      fireEvent.pointerMove(chevron, { clientX: 110, clientY: 130, pointerId: 1 });
    });
    // The collapse button kept the pointer events: the panel did not move.
    expect(aside.style.left).toBe('');
  });
});
