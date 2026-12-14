// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { InfoTip } from '@lvl/ui';
import { DocsView } from '../../apps/web/src/components/DocsView';
import { getDictionary, type SupportedLocale } from '@lvl/i18n';

const dictionaries = {
  fr: getDictionary('fr'),
  en: getDictionary('en'),
} as const;

describe('documentation content parity', () => {
  afterEach(cleanup);

  it('defines the same tooltip keys in every locale', () => {
    const frKeys = Object.keys(dictionaries.fr.tooltips).sort();
    const enKeys = Object.keys(dictionaries.en.tooltips).sort();
    expect(enKeys).toEqual(frKeys);
    expect(frKeys.length).toBeGreaterThan(40);
    for (const key of frKeys) {
      expect(dictionaries.fr.tooltips[key].length).toBeGreaterThan(10);
      expect(dictionaries.en.tooltips[key].length).toBeGreaterThan(10);
    }
  });

  it('defines a substantial glossary and encyclopedia in every locale', () => {
    (Object.keys(dictionaries) as SupportedLocale[]).forEach((locale) => {
      const t = dictionaries[locale];
      expect(t.glossary.length).toBeGreaterThanOrEqual(20);
      expect(t.encyclopedia.length).toBeGreaterThanOrEqual(5);
      const phases = t.encyclopedia.find((section) => section.id === 'phases');
      expect(phases).toBeDefined();
      for (const section of t.encyclopedia) {
        expect(section.paragraphs.length).toBeGreaterThan(0);
      }
    });
  });
});

describe('DocsView', () => {
  afterEach(cleanup);

  it('renders every encyclopedia section and glossary term', () => {
    render(<DocsView t={dictionaries.fr} />);
    // Glossary is the default tab: its entries are visible immediately.
    expect(screen.getByText('Lean 4')).toBeInTheDocument();
    // Switch to the encyclopedia tab.
    act(() => {
      fireEvent.click(screen.getByRole('tab', { name: dictionaries.fr.docs.encyclopediaTab }));
    });
    for (const section of dictionaries.fr.encyclopedia) {
      expect(screen.getByRole('heading', { name: new RegExp(section.title) })).toBeInTheDocument();
    }
    // Demo project theorems appear as concrete examples.
    expect(screen.getAllByText(/add_zero_demo/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/implication_demo/).length).toBeGreaterThan(0);
  });

  it('filters the glossary by search query', () => {
    render(<DocsView t={dictionaries.fr} />);
    const input = screen.getByPlaceholderText(dictionaries.fr.docs.searchPlaceholder);
    act(() => {
      fireEvent.change(input, { target: { value: 'elan' } });
    });
    expect(screen.getByText('elan')).toBeInTheDocument();
    expect(screen.queryByText('Mathlib')).not.toBeInTheDocument();
  });
});

describe('InfoTip', () => {
  afterEach(cleanup);

  it('exposes the explanation as an accessible tooltip', () => {
    render(<InfoTip text="Explication du champ" />);
    const trigger = screen.getByRole('button', { name: 'Explication du champ' });
    expect(trigger).toBeInTheDocument();
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('Explication du champ');
  });
});
