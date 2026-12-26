import { describe, expect, it } from 'vitest';
import { fill, getDictionary, pluralForm } from '@lvl/i18n';

describe('counted texts', () => {
  it('takes the singular for 0 and 1 in French, for 1 only in English', () => {
    const fr = getDictionary('fr').cockpit.verdict.errors;
    const en = getDictionary('en').cockpit.verdict.errors;
    expect([0, 1, 2].map((count) => fill(fr, { count }))).toEqual([
      '0 erreur',
      '1 erreur',
      '2 erreurs',
    ]);
    expect([0, 1, 2].map((count) => fill(en, { count }))).toEqual([
      '0 errors',
      '1 error',
      '2 errors',
    ]);
  });

  it('leaves a text without forms, and a count given as text, as they are', () => {
    expect(pluralForm('{count} élément', 5)).toBe('{count} élément');
    expect(fill('a|b', { count: '1' })).toBe('a|b');
    expect(fill('{count} x, {missing}', { count: 3 })).toBe('3 x, {missing}');
  });

  it('never shows "(s)" in a counted text of the cockpit or of the maps', () => {
    for (const locale of ['fr', 'en'] as const) {
      const t = getDictionary(locale);
      const texts = JSON.stringify([t.cockpit, t.flow.coverage, t.visualizer.openGoalsCount]);
      expect(texts).not.toMatch(/\{count\}[^"]*\((s|es)\)/);
    }
  });
});
