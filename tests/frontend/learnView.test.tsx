// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDictionary, learnRecord } from '@lvl/i18n';
import { LearnView, leanVersionOf } from '../../apps/web/src/components/LearnView';
import { DocsView } from '../../apps/web/src/components/DocsView';
import { TopHeader } from '../../apps/web/src/components/TopHeader';

const fr = getDictionary('fr');
const en = getDictionary('en');
const TESTED = learnRecord.testedWith.lean;

function renderLearn(
  props: Partial<React.ComponentProps<typeof LearnView>> = {},
): ReturnType<typeof render> {
  return render(
    <LearnView
      t={fr}
      locale="fr"
      sessionLeanVersion={null}
      onOpenGlossary={() => undefined}
      {...props}
    />,
  );
}

describe('LearnView', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the title, the audience facts and the nine chapters', () => {
    renderLearn();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Les Fondamentaux de Lean' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Licence')).toBeInTheDocument();
    expect(screen.getByText('MIT, comme le reste de Lean Visual Lab.')).toBeInTheDocument();
    const toc = screen.getByRole('navigation', { name: 'Sommaire' });
    expect(within(toc).getAllByRole('button')).toHaveLength(9);
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThanOrEqual(10);
  });

  it('says which Lean checked the examples and compares it with the session', () => {
    const { rerender } = renderLearn();
    expect(
      screen.getByRole('region', { name: 'Chaque exemple a été vérifié par Lean' }),
    ).toHaveTextContent(`Lean ${TESTED}, Mathlib`);
    expect(screen.getByTestId('learn-version')).toHaveTextContent('Connectez Lean');

    const props = { t: fr, locale: 'fr' as const, onOpenGlossary: () => undefined };
    rerender(
      <LearnView {...props} sessionLeanVersion={`Lean (version ${TESTED}, x86_64, Release)`} />,
    );
    expect(screen.getByTestId('learn-version')).toHaveTextContent('la même version');

    rerender(<LearnView {...props} sessionLeanVersion="Lean (version 4.14.0, x86_64, Release)" />);
    expect(screen.getByTestId('learn-version')).toHaveTextContent('Lean 4.14.0');
  });

  it('reads the version out of the line Lean prints', () => {
    expect(
      leanVersionOf('Lean (version 4.37.0-rc2, x86_64-unknown-linux-gnu, commit 1, Release)'),
    ).toBe('4.37.0-rc2');
    expect(leanVersionOf(null)).toBeNull();
  });

  it('shows the code of an example and Lean’s recorded answer', () => {
    renderLearn();
    const figure = screen.getByRole('figure', { name: /Hello World avec #eval/ });
    expect(within(figure).getByLabelText('Hello World avec #eval')).toHaveTextContent(
      '#eval "Bonjour, Lean !"',
    );
    expect(within(figure).getByText('Réponse de Lean')).toBeInTheDocument();
    expect(within(figure).getByTestId('answer-hello')).toHaveTextContent('"Lean 4"');
  });

  it('walks through the proof states recorded by Lean, up to the closed proof', () => {
    renderLearn();
    const figure = screen.getByRole('figure', { name: /Preuve par récurrence sur Nat/ });
    fireEvent.click(within(figure).getByRole('button', { name: /Pas à pas/ }));
    const group = within(figure).getByRole('group', { name: /Pas à pas/ });
    expect(within(group).getByText(/Étape 1 \/ 5/)).toBeInTheDocument();
    expect(group).toHaveTextContent('⊢ 0 + n = n');
    expect(group.querySelector('[data-line="2"]')?.className).toContain('bg-blue-100');

    fireEvent.click(within(group).getByRole('button', { name: 'Étape suivante' }));
    expect(group).toHaveTextContent('case zero');
    for (let i = 0; i < 3; i++) {
      fireEvent.click(within(group).getByRole('button', { name: 'Étape suivante' }));
    }
    expect(within(group).getByText(/Aucun but restant/)).toBeInTheDocument();
    expect(within(group).getByRole('button', { name: 'Étape suivante' })).toBeDisabled();
  });

  it('shows Lean’s error message in a common mistake', () => {
    renderLearn();
    const pitfall = screen.getByRole('article', { name: 'Type mismatch' });
    expect(within(pitfall).getByText('Lean refuse ce code. Son message :')).toBeInTheDocument();
    expect(within(pitfall).getByTestId('answer-errTypeMismatch')).toHaveTextContent(
      'but is expected to have type',
    );
  });

  it('hides hints and solutions until asked, and remembers solved exercises', () => {
    renderLearn();
    const exercise = screen.getByRole('article', { name: /^0 \+ n = n/ });
    expect(within(exercise).queryByText(/Le raisonnement/)).not.toBeInTheDocument();
    fireEvent.click(within(exercise).getByRole('button', { name: 'Afficher un indice' }));
    expect(within(exercise).getByText(/Raisonnez par récurrence/)).toBeInTheDocument();
    fireEvent.click(within(exercise).getByRole('button', { name: 'Voir le corrigé' }));
    expect(within(exercise).getByText('Le raisonnement')).toBeInTheDocument();
    expect(within(exercise).getByTestId('answer-ex2Sol')).toHaveTextContent('sans erreur');

    expect(screen.getByTestId('learn-progress')).toHaveTextContent('0 / 10');
    fireEvent.click(within(exercise).getByRole('checkbox'));
    expect(screen.getByTestId('learn-progress')).toHaveTextContent('1 / 10');
    expect(JSON.parse(window.localStorage.getItem('lvl.learn.solved') ?? '[]')).toEqual(['ex2']);
    cleanup();
    renderLearn();
    expect(screen.getByTestId('learn-progress')).toHaveTextContent('1 / 10');
  });

  it('copies an example', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderLearn();
    fireEvent.click(screen.getByRole('button', { name: 'Copier — Hello World avec #eval' }));
    await screen.findAllByText('Copié');
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#eval 2 + 3 * 4'));
  });

  it('opens the glossary entry of a linked term', () => {
    const onOpenGlossary = vi.fn();
    renderLearn({ onOpenGlossary });
    const link = screen.getAllByRole('button', { name: 'noyau' })[0]!;
    expect(link).toHaveAttribute('title', expect.stringContaining('Noyau (kernel)'));
    fireEvent.click(link);
    expect(onOpenGlossary).toHaveBeenCalledWith('kernel');
  });

  it('is translated in English', () => {
    render(
      <LearnView t={en} locale="en" sessionLeanVersion={null} onOpenGlossary={() => undefined} />,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lean Fundamentals' }),
    ).toBeInTheDocument();
    const figure = screen.getByRole('figure', { name: /Anatomy of a file/ });
    expect(figure).toHaveTextContent('My first Lean file');
  });
});

describe('Glossary focus from the tutorial', () => {
  afterEach(cleanup);

  it('highlights the requested entry', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<DocsView t={fr} focus={{ id: 'kernel', at: 1 }} />);
    const entry = document.getElementById('glossary-kernel');
    expect(entry).toHaveAttribute('data-highlighted', 'true');
    expect(entry).toHaveTextContent('Noyau (kernel)');
  });
});

describe('Navigation', () => {
  afterEach(cleanup);

  it('offers the Fundamentals page', () => {
    const onNavigate = vi.fn();
    render(
      <TopHeader
        activePage="welcome"
        onNavigate={onNavigate}
        connectionState="ready"
        onPrimaryEngineAction={() => undefined}
        t={fr}
      />,
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Fondamentaux' })[0]!);
    expect(onNavigate).toHaveBeenCalledWith('learn');
  });
});
