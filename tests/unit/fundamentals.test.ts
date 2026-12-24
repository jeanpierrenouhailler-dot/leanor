import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  getDictionary,
  LEARN_EXAMPLES,
  learnRecord,
  type LearnBlock,
  type SupportedLocale,
} from '@lvl/i18n';
import {
  buildTraceSource,
  localesOf,
  parseJsonMessages,
  renderMessages,
} from '../../scripts/fundamentals/leanCheck';
import { examplePath, PROJECT_DIR, projectFiles } from '../../scripts/fundamentals/export';

const locales: SupportedLocale[] = ['fr', 'en'];
const dict = { fr: getDictionary('fr'), en: getDictionary('en') };

function blocks(locale: SupportedLocale): LearnBlock[] {
  return dict[locale].learn.chapters.flatMap((c) => c.blocks);
}

function texts(block: LearnBlock): string[] {
  switch (block.kind) {
    case 'p':
      return [block.text];
    case 'list':
      return block.items;
    case 'table':
      return [...block.head, ...block.rows.flat()];
    case 'note':
      return [block.title, block.text];
    case 'example':
      return [block.title, block.intro ?? '', block.after ?? '', ...(block.steps ?? [])];
    case 'exercise':
      return [block.title, block.statement, block.hint, ...(block.steps ?? []), ...block.reasoning];
    case 'pitfall':
      return [block.title, block.why, block.fix];
  }
}

/** Example ids a block shows, with the comments given for its proof states. */
function shown(block: LearnBlock): { id: string; steps?: string[] }[] {
  if (block.kind === 'example') return [{ id: block.id, steps: block.steps }];
  if (block.kind === 'exercise')
    return [{ id: block.id }, { id: block.solution, steps: block.steps }];
  if (block.kind === 'pitfall') return [{ id: block.id }];
  return [];
}

describe('Lean fundamentals — content', () => {
  it('has the same chapters and blocks in French and English', () => {
    const fr = dict.fr.learn.chapters;
    const en = dict.en.learn.chapters;
    expect(fr.map((c) => c.id)).toEqual(en.map((c) => c.id));
    expect(fr.length).toBe(9);
    fr.forEach((chapter, idx) => {
      const other = en[idx]!;
      expect(other.minutes).toBe(chapter.minutes);
      expect(other.outcomes.length).toBe(chapter.outcomes.length);
      expect(other.blocks.map((b) => b.kind)).toEqual(chapter.blocks.map((b) => b.kind));
      const summary = (list: LearnBlock[]) =>
        list.map((block) => shown(block).map((s) => `${s.id}:${s.steps?.length ?? 0}`));
      expect(summary(other.blocks)).toEqual(summary(chapter.blocks));
    });
  });

  it('shows every example, and only examples that exist', () => {
    const used = new Set(
      blocks('fr')
        .flatMap(shown)
        .map((s) => s.id),
    );
    for (const id of used) expect(LEARN_EXAMPLES[id], id).toBeDefined();
    expect([...Object.keys(LEARN_EXAMPLES)].filter((id) => !used.has(id))).toEqual([]);
  });

  it('pairs each exercise with a statement left with sorry and a solution that compiles', () => {
    for (const block of blocks('fr')) {
      if (block.kind !== 'exercise') continue;
      expect(LEARN_EXAMPLES[block.id]!.expect, block.id).toBe('sorry');
      expect(LEARN_EXAMPLES[block.solution]!.expect, block.solution).toBe('ok');
    }
    for (const block of blocks('fr')) {
      if (block.kind === 'pitfall')
        expect(['error', 'sorry', 'ok']).toContain(LEARN_EXAMPLES[block.id]!.expect);
    }
  });

  it('links only to glossary entries that exist in the same language', () => {
    for (const locale of locales) {
      const ids = new Set(dict[locale].glossary.map((e) => e.id).filter(Boolean));
      const links = blocks(locale)
        .flatMap(texts)
        .flatMap((text) =>
          [...text.matchAll(/\[\[([a-zA-Z0-9-]+)(?:\|[^\]]+)?\]\]/g)].map((m) => m[1]!),
        );
      expect(links.length).toBeGreaterThan(40);
      for (const link of links) expect(ids.has(link), `${locale}: [[${link}]]`).toBe(true);
    }
  });

  it('gives every glossary entry the same ids in both languages', () => {
    const fr = dict.fr.glossary.map((e) => e.id);
    const en = dict.en.glossary.map((e) => e.id);
    expect(en).toEqual(fr);
    expect(fr.every(Boolean)).toBe(true);
    expect(new Set(fr).size).toBe(fr.length);
    for (const id of ['type', 'def', 'theorem', 'tactic', 'goal', 'simp', 'propNat', 'kernel']) {
      expect(fr).toContain(id);
    }
  });
});

describe('Lean fundamentals — answers recorded from Lean', () => {
  it('has an answer for every example and every language of its code', () => {
    for (const [id, example] of Object.entries(LEARN_EXAMPLES)) {
      for (const locale of localesOf(example)) {
        const recorded = learnRecord.examples[id]?.[locale];
        expect(recorded, `${id} (${locale})`).toBeDefined();
        expect(recorded!.goals.map((g) => g.line)).toEqual(
          [...(example.goalLines ?? [])].sort((a, b) => a - b),
        );
        for (const g of recorded!.goals) expect(g.state, `${id} line ${g.line}`).toContain('⊢');
      }
    }
    expect(learnRecord.testedWith.lean).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('matches what each kind of example must show', () => {
    for (const [id, example] of Object.entries(LEARN_EXAMPLES)) {
      const output = learnRecord.examples[id]!.fr!.output;
      if (example.expect === 'error') expect(output, id).toContain('error: ');
      if (example.expect === 'sorry') expect(output, id).toContain('declaration uses `sorry`');
      if (example.expect === 'ok') expect(output, id).not.toMatch(/^(error|warning): /m);
    }
  });

  it('gives one comment per recorded proof state', () => {
    for (const locale of locales) {
      for (const block of blocks(locale)) {
        for (const s of shown(block)) {
          if (!s.steps) continue;
          const goals = learnRecord.examples[s.id]?.[locale] ?? learnRecord.examples[s.id]?.fr;
          expect(s.steps.length, `${locale} ${s.id}`).toBe(goals!.goals.length);
        }
      }
    }
  });
});

describe('Lean fundamentals — checker', () => {
  it('puts trace_state before the chosen lines, inside bullets too', () => {
    const code = 'example : True ∧ True := by\n  constructor\n  · trivial\n  · trivial';
    expect(buildTraceSource(code, [2, 4])).toBe(
      'example : True ∧ True := by\n  trace_state\n  constructor\n  · trivial\n  · trace_state\n    trivial',
    );
  });

  it('renders Lean messages as the page shows them', () => {
    const stdout = [
      '{"severity":"information","data":"42","kind":"[anonymous]","pos":{"line":1,"column":0}}',
      'not json',
      '{"severity":"warning","data":"declaration uses `sorry`","kind":"hasSorry","pos":{"line":2,"column":0}}',
      '{"severity":"error","data":"Unknown identifier `x`","kind":"[anonymous]","pos":{"line":3,"column":0}}',
    ].join('\n');
    expect(renderMessages(parseJsonMessages(stdout))).toBe(
      '42\nwarning: declaration uses `sorry`\nerror: Unknown identifier `x`',
    );
  });
});

describe('Lean fundamentals — exported Lean project', () => {
  it('is in sync with the examples (run npm run tutorial:export after a change)', () => {
    for (const [rel, content] of Object.entries(projectFiles())) {
      const file = path.join(PROJECT_DIR, rel);
      expect(existsSync(file), rel).toBe(true);
      expect(readFileSync(file, 'utf8'), rel).toBe(content);
    }
  });

  it('keeps failing examples and exercise statements out of the library', () => {
    for (const [id, example] of Object.entries(LEARN_EXAMPLES)) {
      const where = examplePath(id).split(path.sep)[0];
      expect(where, id).toBe(
        example.expect === 'ok'
          ? 'Fondamentaux'
          : example.expect === 'error'
            ? 'Erreurs'
            : 'Enonces',
      );
    }
    const lakefile = readFileSync(path.join(PROJECT_DIR, 'lakefile.lean'), 'utf8');
    expect(lakefile).toContain(`@ "${learnRecord.testedWith.mathlibRev}"`);
    expect(lakefile).toContain('globs := #[.submodules `Fondamentaux]');
  });
});
