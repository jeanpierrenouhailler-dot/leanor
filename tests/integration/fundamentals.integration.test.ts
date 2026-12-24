import { describe, expect, it } from 'vitest';
import { LEARN_EXAMPLES } from '@lvl/i18n';
import { checkAll, resolveRunner } from '../../scripts/fundamentals/leanCheck';

/**
 * Compiles every example of the "Lean fundamentals" page with the real Lean
 * and compares Lean's answers with the recorded ones. Core examples need the
 * tutorial toolchain; Mathlib examples need the mathlib-demo project (read
 * only). What cannot run here is skipped, never reported as passed.
 */
const runner = resolveRunner();
const ids = (mathlib: boolean) =>
  Object.keys(LEARN_EXAMPLES).filter((id) => Boolean(LEARN_EXAMPLES[id]!.mathlib) === mathlib);

describe('Lean fundamentals — every example, with the real Lean', () => {
  it.skipIf(!runner.core)(
    'core examples behave as the page says',
    async () => {
      const reports = await checkAll({ runner, ids: ids(false) });
      expect(reports.length).toBeGreaterThan(50);
      expect(reports.filter((r) => !r.ok).map((r) => `${r.id}: ${r.problems.join('; ')}`)).toEqual(
        [],
      );
    },
    300_000,
  );

  it.skipIf(!runner.mathlib)(
    'Mathlib examples behave as the page says',
    async () => {
      const reports = await checkAll({ runner, ids: ids(true) });
      expect(reports.length).toBeGreaterThanOrEqual(6);
      expect(reports.filter((r) => !r.ok).map((r) => `${r.id}: ${r.problems.join('; ')}`)).toEqual(
        [],
      );
    },
    600_000,
  );
});
