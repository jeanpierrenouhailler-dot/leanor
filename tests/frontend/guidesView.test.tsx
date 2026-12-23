// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDictionary, type SupportedLocale } from '@lvl/i18n';
import { GuidesView } from '../../apps/web/src/components/GuidesView';
import { TopHeader } from '../../apps/web/src/components/TopHeader';

const dictionaries = {
  fr: getDictionary('fr'),
  en: getDictionary('en'),
} as const;

describe('implementation guide content', () => {
  it('has the same structure in every locale', () => {
    const fr = dictionaries.fr.guide;
    const en = dictionaries.en.guide;
    expect(en.steps.map((s) => s.id)).toEqual(fr.steps.map((s) => s.id));
    expect(en.facts.length).toBe(fr.facts.length);
    expect(en.outcomes.map((o) => o.tone)).toEqual(fr.outcomes.map((o) => o.tone));
    expect(en.limits.length).toBe(fr.limits.length);
    expect(en.sourceUrl).toBe(fr.sourceUrl);
    fr.steps.forEach((step, idx) => {
      const other = en.steps[idx]!;
      // Commands are the same in both languages: only captions are translated.
      expect(other.commands?.map((c) => c.code)).toEqual(step.commands?.map((c) => c.code));
      expect(other.checks?.length).toBe(step.checks?.length);
      expect(Boolean(other.warning)).toBe(Boolean(step.warning));
    });
  });

  it('states that the guide was not run and keeps the facts read on GitHub', () => {
    (Object.keys(dictionaries) as SupportedLocale[]).forEach((locale) => {
      const g = dictionaries[locale].guide;
      expect(g.steps.length).toBeGreaterThanOrEqual(8);
      expect(g.notRunBody.length).toBeGreaterThan(50);
      const allCode = g.steps.flatMap((s) => s.commands ?? []).map((c) => c.code);
      expect(allCode.join('\n')).toContain('leanprover/lean4:v4.34.1');
      expect(allCode.join('\n')).toContain('d13f23b723b8a846827a245b89c10fc7d3f11612');
      expect(allCode.join('\n')).toContain('#print axioms OAI.NumberTheory.Beal.fermatLastTheorem');
      expect(g.outcomes.some((o) => o.tone === 'neutral')).toBe(true);
    });
  });
});

describe('GuidesView', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each(['fr', 'en'] as const)(
    'renders every step, the notice and the outcomes (%s)',
    (locale) => {
      const t = dictionaries[locale];
      render(<GuidesView t={t} />);
      expect(screen.getByRole('heading', { level: 1, name: t.guide.title })).toBeInTheDocument();
      expect(screen.getByText(t.guide.notRunTitle)).toBeInTheDocument();
      for (const step of t.guide.steps) {
        expect(
          screen.getByRole('heading', {
            level: 3,
            name: new RegExp(step.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
          }),
        ).toBeInTheDocument();
      }
      for (const outcome of t.guide.outcomes) {
        expect(screen.getByText(outcome.result)).toBeInTheDocument();
      }
      expect(screen.getByText(t.guide.sourceUrl)).toBeInTheDocument();
      // The source is shown as text, never as a link that would leave the app.
      expect(screen.queryAllByRole('link')).toHaveLength(0);
    },
  );

  it('copies a command and only says so once the copy worked', async () => {
    const t = dictionaries.fr;
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<GuidesView t={t} />);
    const first = t.guide.steps[0]!.commands![0]!;
    fireEvent.click(screen.getByRole('button', { name: `${t.guide.copy} — ${first.caption}` }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(first.code));
    expect(await screen.findByText(t.guide.copied)).toBeInTheDocument();
  });

  it('does not claim a copy when the clipboard refuses it', async () => {
    const t = dictionaries.fr;
    const writeText = vi.fn(async () => {
      throw new Error('denied');
    });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<GuidesView t={t} />);
    const first = t.guide.steps[0]!.commands![0]!;
    fireEvent.click(screen.getByRole('button', { name: `${t.guide.copy} — ${first.caption}` }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(screen.queryByText(t.guide.copied)).not.toBeInTheDocument();
  });
});

describe('Guides menu', () => {
  afterEach(cleanup);

  it('navigates to the guides page from both navigation bars', () => {
    const t = dictionaries.fr;
    const onNavigate = vi.fn();
    render(
      <TopHeader
        activePage="welcome"
        onNavigate={onNavigate}
        connectionState="ready"
        onPrimaryEngineAction={() => undefined}
        t={t}
      />,
    );
    const buttons = screen.getAllByRole('button', { name: t.nav.guides });
    expect(buttons).toHaveLength(2);
    buttons.forEach((button) => fireEvent.click(button));
    expect(onNavigate).toHaveBeenCalledTimes(2);
    expect(onNavigate).toHaveBeenCalledWith('guides');
  });
});
