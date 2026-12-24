/**
 * npm run tutorial:check               check every example with the real Lean
 * npm run tutorial:check -- --record   record Lean's answers for the page
 *                                      (only when every example behaves as expected)
 * npm run tutorial:check -- ex1 ex2    check only these examples
 */
import { writeFileSync } from 'node:fs';
import { buildRecord, checkAll, leanVersion, RECORD_FILE, resolveRunner } from './leanCheck';

const args = process.argv.slice(2);
const record = args.includes('--record');
const ids = args.filter((a) => !a.startsWith('--'));

const runner = resolveRunner();
if (runner.coreMissing) console.warn(`Core examples not run: ${runner.coreMissing}`);
if (runner.mathlibMissing) console.warn(`Mathlib examples not run: ${runner.mathlibMissing}`);

const reports = await checkAll({
  ids: ids.length > 0 && !record ? ids : undefined,
  runner,
  record: record ? null : undefined,
});
let failed = 0;
let skipped = 0;
for (const r of reports) {
  if (r.skipped) {
    skipped++;
    console.log(`SKIP  ${r.id} (${r.locale}) — ${r.skipped}`);
  } else if (r.ok) {
    console.log(`OK    ${r.id} (${r.locale})`);
  } else {
    failed++;
    console.log(`FAIL  ${r.id} (${r.locale}) — ${r.problems.join('; ')}`);
    if (args.includes('--verbose')) console.log(r.output, JSON.stringify(r.goals, null, 2));
  }
}
console.log(`\n${reports.length - failed - skipped} ok, ${failed} failed, ${skipped} not run`);

if (record) {
  if (failed > 0 || skipped > 0 || !runner.core) {
    console.error('Nothing recorded: every example must run and behave as expected.');
    process.exit(1);
  }
  const lean = await leanVersion(runner.core);
  const mathlibLean = runner.mathlib ? await leanVersion(runner.mathlib) : null;
  if (lean !== mathlibLean) {
    console.warn(`Core examples ran with Lean ${lean}, Mathlib examples with Lean ${mathlibLean}.`);
  }
  const data = buildRecord(reports, {
    lean: lean ?? 'unknown',
    mathlibRev: runner.mathlibRev,
    checkedOn: new Date().toISOString().slice(0, 10),
  });
  writeFileSync(RECORD_FILE, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(`Recorded Lean's answers in ${RECORD_FILE}`);
}
process.exit(failed > 0 || skipped > 0 ? 1 : 0);
