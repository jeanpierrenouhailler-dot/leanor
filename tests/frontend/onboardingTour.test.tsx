// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { useState } from 'react';
import {
  OnboardingTour,
  type OnboardingContext,
} from '../../apps/web/src/components/OnboardingTour';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');

/**
 * Minimal replica of the app state machine driven by the tour's auto demo:
 * data-tour anchors appear/disappear like the real panels do.
 */
const AutoDemoHarness: React.FC<{
  initial: Partial<OnboardingContext>;
  onClicked: (id: string) => void;
  onClose: () => void;
}> = ({ initial, onClicked, onClose }) => {
  const [ctx, setCtx] = useState<OnboardingContext>({
    connectionState: 'ready',
    hasSession: false,
    hasProject: false,
    hasDocument: false,
    hasDeclarations: false,
    hasInteractiveProof: false,
    aiConfigured: false,
    ...initial,
  });
  const [rightTab, setRightTab] = useState<'state' | 'flow'>('state');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const click = (id: string, effect: () => void) => () => {
    onClicked(id);
    effect();
  };

  return (
    <div>
      <div data-tour="connect-lean">
        <button
          onClick={click('connect', () => {
            // Mirrors handleConnectLean: connecting ONLY starts the session;
            // the demo project stays closed until the user opens it.
            setCtx((c) => ({
              ...c,
              hasSession: true,
              connectionState: 'connected',
            }));
          })}
        >
          Connecter Lean
        </button>
      </div>

      <button data-tour="nav-workbench" onClick={click('nav-workbench', () => undefined)}>
        Espace de travail
      </button>

      {ctx.hasProject ? (
        <div data-tour="project-panel">
          <ul>
            <li>
              <button
                onClick={click('file-entry', () => setCtx((c) => ({ ...c, hasDocument: true })))}
              >
                Phase0Demo.lean
              </button>
            </li>
            <li>
              <button
                onClick={click('file-basic', () => {
                  // The theorem file: symbols arrive once it is open.
                  setCtx((c) => ({ ...c, hasDocument: true }));
                  setTimeout(() => setCtx((c) => ({ ...c, hasDeclarations: true })), 800);
                })}
              >
                Phase0Demo/Basic.lean
              </button>
            </li>
          </ul>
        </div>
      ) : null}

      <div data-tour="open-demo">
        <button
          onClick={click('open-demo', () => {
            setCtx((c) => ({ ...c, hasProject: true, hasDocument: true }));
          })}
        >
          Ouvrir le projet de démonstration
        </button>
      </div>

      {ctx.hasDocument && ctx.hasSession ? (
        <div data-tour="declarations">
          {ctx.hasDeclarations ? (
            <ul>
              <li>
                <button onClick={click('decl-1', () => undefined)}>add_zero_demo</button>
              </li>
              <li>
                <button onClick={click('decl-2', () => undefined)}>implication_demo</button>
              </li>
            </ul>
          ) : null}
        </div>
      ) : null}

      <div data-tour="proof-state">
        {ctx.hasSession && ctx.hasDocument ? (
          ctx.hasInteractiveProof ? (
            <span role="button" onClick={click('subexpr-term', () => undefined)}>
              hP
            </span>
          ) : null
        ) : null}
      </div>

      <button
        data-tour="query-proof-state"
        onClick={click('query-proof-state', () => {
          // Querying at the cursor returns a goal with interactive terms.
          setTimeout(() => setCtx((c) => ({ ...c, hasInteractiveProof: true })), 600);
        })}
      >
        Interroger état de preuve
      </button>

      <button
        data-tour="open-settings"
        onClick={click('open-settings', () => setSettingsOpen(true))}
      >
        Paramètres
      </button>

      {settingsOpen ? (
        <div role="dialog" aria-modal="true">
          <div data-tour="ai-settings">
            <span>Assistant pédagogique</span>
            <input type="password" aria-label="Clé API OpenRouter" />
          </div>
          <button
            data-tour="settings-close"
            onClick={click('settings-close', () => setSettingsOpen(false))}
          >
            Fermer
          </button>
        </div>
      ) : null}

      <div data-tour="ai-assistant">
        <button onClick={click('explain-ai', () => undefined)}>Expliquer avec l’IA</button>
      </div>

      <div data-tour="proof-graph">
        <button
          role="tab"
          aria-selected={rightTab === 'state'}
          onClick={() => setRightTab('state')}
        >
          État courant
        </button>
        <button
          role="tab"
          aria-selected={rightTab === 'flow'}
          onClick={click('graph-tab', () => setRightTab('flow'))}
        >
          Graphe de preuve
        </button>
      </div>

      <OnboardingTour
        open
        context={ctx}
        t={t}
        onClose={() => {
          onClicked('close');
          onClose();
        }}
      />
    </div>
  );
};

async function runAutoDemoToCompletion() {
  // Start the auto demo.
  act(() => {
    fireEventClick(screen.getByRole('button', { name: t.onboarding.autoDemo }));
  });

  // Advance simulated time until the tour leaves auto mode (stop button gone).
  for (let i = 0; i < 400; i++) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    if (!screen.queryByRole('button', { name: t.onboarding.autoDemoStop })) {
      return;
    }
  }
  throw new Error('Auto demo did not complete within the simulated time budget');
}

function fireEventClick(el: HTMLElement) {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

describe('OnboardingTour auto demo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('performs the real actions in order, letting the user open the project', async () => {
    const clicks: string[] = [];
    render(
      <AutoDemoHarness
        initial={{}}
        onClicked={(id) => clicks.push(id)}
        onClose={() => undefined}
      />,
    );

    await runAutoDemoToCompletion();

    expect(clicks).toContain('connect');
    // Connecting no longer opens anything: the demo step opens the project.
    expect(clicks).toContain('open-demo');
    // The entry file has no symbols: the declarations step opens Basic.lean.
    expect(clicks).toContain('file-basic');
    expect(clicks).toContain('decl-1');
    // No goal displayed after the selection: query state, then click a term.
    expect(clicks).toContain('query-proof-state');
    expect(clicks).toContain('subexpr-term');
    expect(clicks).toContain('graph-tab');
    // The AI settings step opens the modal, then closes it to carry on.
    expect(clicks).toContain('open-settings');
    expect(clicks).toContain('settings-close');
    expect(clicks.indexOf('settings-close')).toBeGreaterThan(clicks.indexOf('open-settings'));
    expect(clicks).not.toContain('nav-workbench');
  });

  it('opens the demo project itself when connected but no project is open', async () => {
    const clicks: string[] = [];
    render(
      <AutoDemoHarness
        initial={{ hasSession: true, connectionState: 'connected' }}
        onClicked={(id) => clicks.push(id)}
        onClose={() => undefined}
      />,
    );

    await runAutoDemoToCompletion();

    expect(clicks).toContain('open-demo');
    expect(clicks).not.toContain('connect');
    expect(clicks).toContain('file-basic');
    expect(clicks).toContain('decl-1');
    expect(clicks).toContain('subexpr-term');
    expect(clicks).toContain('graph-tab');
  });

  it('clicks a theorem directly when declarations are already listed', async () => {
    const clicks: string[] = [];
    render(
      <AutoDemoHarness
        initial={{
          hasSession: true,
          hasProject: true,
          hasDocument: true,
          hasDeclarations: true,
          hasInteractiveProof: true,
          connectionState: 'connected',
        }}
        onClicked={(id) => clicks.push(id)}
        onClose={() => undefined}
      />,
    );

    await runAutoDemoToCompletion();

    expect(clicks).not.toContain('connect');
    expect(clicks).not.toContain('open-demo');
    expect(clicks).not.toContain('file-basic');
    expect(clicks).not.toContain('query-proof-state');
    expect(clicks).toContain('subexpr-term');
    expect(clicks).toContain('decl-1');
    expect(screen.getByText(t.onboarding.doneTitle)).toBeInTheDocument();
  });

  it('adapts the AI settings step text when the assistant is already configured', () => {
    render(
      <AutoDemoHarness
        initial={{
          hasSession: true,
          hasProject: true,
          hasDocument: true,
          hasDeclarations: true,
          hasInteractiveProof: true,
          connectionState: 'connected',
          aiConfigured: true,
        }}
        onClicked={() => undefined}
        onClose={() => undefined}
      />,
    );

    // Walk manually to the ai-settings step (index 7 with all panels present).
    for (let i = 0; i < 7; i++) {
      act(() => {
        fireEventClick(screen.getByRole('button', { name: t.onboarding.next }));
      });
    }
    expect(screen.getByText(t.onboarding.aiSettingsTitle)).toBeInTheDocument();
    expect(screen.getByText(t.onboarding.aiSettingsBodyConfigured)).toBeInTheDocument();
  });

  it('finishes on the last step and reports close', async () => {
    const clicks: string[] = [];
    render(
      <AutoDemoHarness
        initial={{}}
        onClicked={(id) => clicks.push(id)}
        onClose={() => undefined}
      />,
    );

    await runAutoDemoToCompletion();

    expect(screen.getByText(t.onboarding.doneTitle)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.onboarding.finish })).toBeInTheDocument();
  });
});
