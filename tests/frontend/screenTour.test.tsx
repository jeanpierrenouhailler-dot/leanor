// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import App from '../../apps/web/src/App';
import {
  ScreenTour,
  ScreenTourPrompt,
  STORAGE_SCREEN_TOUR_PROMPTS_KEY,
  STORAGE_SCREEN_TOUR_SEEN_KEY,
} from '../../apps/web/src/components/ScreenTour';
import { SCREEN_TOUR_IDS, getDictionary, screenTourTranslations } from '@lvl/i18n';

const fr = getDictionary('fr');
const en = getDictionary('en');
const root = join(__dirname, '..', '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'dist') {
      return [];
    }
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Gives every element a visible box: jsdom lays nothing out. */
function stubLayout() {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top: 100,
    left: 100,
    width: 200,
    height: 40,
    right: 300,
    bottom: 140,
    x: 100,
    y: 100,
    toJSON: () => ({}),
  });
}

function stubBridge() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return new Response(JSON.stringify({ status: 'ok', phase: 1 }), { status: 200 });
      }
      if (url.endsWith('/bootstrap')) {
        return new Response(
          JSON.stringify({
            token: 'tok-12345678901234567890123456789012',
            expiresAt: new Date(Date.now() + 60000).toISOString(),
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/logs')) {
        return new Response(JSON.stringify({ logs: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({ projects: [] }), { status: 200 });
    }),
  );
}

describe('contextual screen tours — content', () => {
  it('offers one tour per screen, with the same structure in French and English', () => {
    for (const id of SCREEN_TOUR_IDS) {
      const a = screenTourTranslations.fr.screens[id];
      const b = screenTourTranslations.en.screens[id];
      expect(a.steps.length).toBeGreaterThanOrEqual(3);
      expect(a.steps.map((s) => [s.id, s.target])).toEqual(b.steps.map((s) => [s.id, s.target]));
      for (const step of [...a.steps, ...b.steps]) {
        expect(step.title.length).toBeGreaterThan(3);
        expect(step.body.length).toBeGreaterThan(20);
      }
    }
    expect(fr.screenTour).toBe(screenTourTranslations.fr);
    expect(en.screenTour).toBe(screenTourTranslations.en);
  });

  it('points only at anchors that exist in the application code', () => {
    const code = [
      ...sourceFiles(join(root, 'apps', 'web', 'src')),
      ...sourceFiles(join(root, 'packages', 'visualizations', 'src')),
    ]
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    for (const id of SCREEN_TOUR_IDS) {
      for (const step of screenTourTranslations.fr.screens[id].steps) {
        expect(code, `${id} › ${step.id}`).toContain(`data-tour="${step.target}"`);
      }
    }
  });

  it('has tooltips for the new button and setting in both languages', () => {
    for (const t of [fr, en]) {
      expect(t.tooltips.tbScreenHelp.length).toBeGreaterThan(10);
      expect(t.tooltips.stScreenTourPrompts.length).toBeGreaterThan(10);
    }
  });
});

describe('ScreenTour', () => {
  beforeEach(() => {
    stubLayout();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('highlights the element of each step and moves with Next and Previous', () => {
    const onClose = vi.fn();
    render(
      <div>
        <div data-tour="docs-header">header</div>
        <div data-tour="docs-tabs">tabs</div>
        <input data-tour="docs-search" />
        <ScreenTour open screen="docs" t={fr} onClose={onClose} />
      </div>,
    );
    const steps = fr.screenTour.screens.docs.steps;
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(steps[0].title)).toBeInTheDocument();
    expect(within(dialog).getByText(/Étape 1\/3/)).toBeInTheDocument();
    expect(screen.getByTestId('screen-tour-highlight')).toBeInTheDocument();
    expect(within(dialog).queryByText(fr.screenTour.notShown)).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Suivant' }));
    expect(within(dialog).getByText(steps[1].title)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Précédent' }));
    expect(within(dialog).getByText(steps[0].title)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Suivant' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Suivant' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Terminer' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('explains when the element of a step is not on screen', () => {
    render(<ScreenTour open screen="explorer" t={fr} onClose={() => undefined} />);
    expect(screen.getByText(fr.screenTour.notShown)).toBeInTheDocument();
    expect(screen.queryByTestId('screen-tour-highlight')).not.toBeInTheDocument();
  });

  it('closes with Escape and supports the arrow keys', () => {
    const onClose = vi.fn();
    render(<ScreenTour open screen="guides" t={en} onClose={onClose} />);
    const steps = en.screenTour.screens.guides.steps;
    const card = screen.getByText(steps[0].title).closest('[tabindex="-1"]')!;
    fireEvent.keyDown(card, { key: 'ArrowRight' });
    expect(screen.getByText(steps[1].title)).toBeInTheDocument();
    fireEvent.keyDown(card, { key: 'ArrowLeft' });
    expect(screen.getByText(steps[0].title)).toBeInTheDocument();
    fireEvent.keyDown(card, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when closed', () => {
    render(<ScreenTour open={false} screen="welcome" t={fr} onClose={() => undefined} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('ScreenTourPrompt', () => {
  afterEach(() => cleanup());

  it('names the screen and the number of steps', () => {
    const onStart = vi.fn();
    const onDismiss = vi.fn();
    render(<ScreenTourPrompt screen="library" t={fr} onStart={onStart} onDismiss={onDismiss} />);
    const card = screen.getByRole('complementary', { name: fr.screenTour.promptLabel });
    expect(within(card).getByText('Première visite : Bibliothèque')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Découvrir (6 étapes)' }));
    expect(onStart).toHaveBeenCalledTimes(1);
    fireEvent.click(within(card).getByRole('button', { name: 'Plus tard' }));
    fireEvent.click(within(card).getByRole('button', { name: fr.screenTour.closePrompt }));
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });
});

describe('contextual screen tours in the application', () => {
  beforeEach(() => {
    window.localStorage.clear();
    // The full guided tour has already been seen.
    window.localStorage.setItem('lvl.onboarding.seen', '1');
    stubLayout();
    stubBridge();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const prompt = () => screen.queryByRole('complementary', { name: fr.screenTour.promptLabel });

  it('offers the help once per screen and remembers the screens seen', async () => {
    const { unmount } = render(<App />);
    expect(prompt()).toHaveTextContent('Première visite : Accueil');

    fireEvent.click(within(prompt()!).getByRole('button', { name: 'Plus tard' }));
    expect(prompt()).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(STORAGE_SCREEN_TOUR_SEEN_KEY)!)).toEqual([
      'welcome',
    ]);

    fireEvent.click(screen.getAllByRole('button', { name: 'Guides' })[0]);
    await waitFor(() => expect(prompt()).toHaveTextContent('Première visite : Guides'));
    fireEvent.click(within(prompt()!).getByRole('button', { name: /^Découvrir/ }));
    const dialog = screen.getByRole('dialog', { name: /Guides/ });
    expect(
      within(dialog).getByText(fr.screenTour.screens.guides.steps[0].title),
    ).toBeInTheDocument();
    expect(prompt()).not.toBeInTheDocument();

    // Changing screen closes the tour of the previous one.
    fireEvent.click(screen.getAllByRole('button', { name: 'Accueil' })[0]);
    expect(screen.queryByRole('dialog', { name: /Guides/ })).not.toBeInTheDocument();
    expect(prompt()).not.toBeInTheDocument();

    unmount();
    render(<App />);
    expect(prompt()).not.toBeInTheDocument();
  });

  it('starts the help of the current screen from the toolbar, even after it was seen', () => {
    window.localStorage.setItem(STORAGE_SCREEN_TOUR_SEEN_KEY, JSON.stringify(['welcome']));
    render(<App />);
    expect(prompt()).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: fr.screenTour.helpButton }));
    const dialog = screen.getByRole('dialog', { name: /Accueil/ });
    expect(
      within(dialog).getByText(fr.screenTour.screens.welcome.steps[0].title),
    ).toBeInTheDocument();
  });

  it('does not offer the help while the full guided tour is open', () => {
    window.localStorage.removeItem('lvl.onboarding.seen');
    render(<App />);
    expect(prompt()).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: fr.onboarding.skip }));
    // Closing the full tour marks the welcome screen as seen.
    expect(prompt()).not.toBeInTheDocument();
  });

  it('can be turned off and offered again from the settings', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Paramètres/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Désactivée' }));
    expect(window.localStorage.getItem(STORAGE_SCREEN_TOUR_PROMPTS_KEY)).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: fr.settings.screenTourReset }));
    expect(screen.getByText(fr.settings.screenTourResetDone)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Proposée' }));
    expect(window.localStorage.getItem(STORAGE_SCREEN_TOUR_PROMPTS_KEY)).toBe('1');
  });
});
