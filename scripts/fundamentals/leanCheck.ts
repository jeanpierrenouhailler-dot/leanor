/**
 * Compiles the examples of the "Lean fundamentals" tutorial with the real
 * Lean compiler and compares Lean's answers with the ones the page shows
 * (packages/i18n/src/learnRecorded.json).
 *
 * - Core examples run with LEARN_TOOLCHAIN (installed by elan), in a
 *   temporary folder.
 * - Mathlib examples run with the toolchain and the built Mathlib of an
 *   existing project (the mathlib-demo project by default), read only,
 *   through LEAN_PATH. Nothing is downloaded and nothing is written there.
 */
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  LEARN_EXAMPLES,
  LEARN_TOOLCHAIN,
  type LearnExample,
  type LearnLocaleText,
  type LearnRecord,
} from '../../packages/i18n/src/learnExamples';

export type Locale = 'fr' | 'en';

export const RECORD_FILE = path.resolve(
  import.meta.dirname,
  '../../packages/i18n/src/learnRecorded.json',
);

export interface LeanMessage {
  severity: 'information' | 'warning' | 'error';
  data: string;
  kind: string;
  pos: { line: number; column: number };
}

export interface ExampleReport {
  id: string;
  locale: Locale;
  ok: boolean;
  problems: string[];
  output: string;
  goals: { line: number; state: string }[];
  skipped?: string;
}

export function codeFor(text: LearnLocaleText, locale: Locale): string {
  return typeof text === 'string' ? text : text[locale];
}

/** Locales whose code differs; an example with one code is checked once (as `fr`). */
export function localesOf(example: LearnExample): Locale[] {
  return typeof example.code === 'string' ? ['fr'] : ['fr', 'en'];
}

/** Same code with `trace_state` before every line whose proof state is shown. */
export function buildTraceSource(code: string, goalLines: number[]): string {
  const lines = code.split('\n');
  for (const line of [...goalLines].sort((a, b) => b - a)) {
    const index = line - 1;
    const target = lines[index] ?? '';
    const indent = target.match(/^\s*/)?.[0] ?? '';
    if (target.trimStart().startsWith('· ')) {
      // Inside a bullet, the state is taken in the bullet, before its tactic.
      lines.splice(index, 1, `${indent}· trace_state`, `${indent}  ${target.trimStart().slice(2)}`);
    } else {
      lines.splice(index, 0, `${indent}trace_state`);
    }
  }
  return lines.join('\n');
}

/** Lean's messages as the page shows them. */
export function renderMessages(messages: LeanMessage[]): string {
  return messages
    .map((m) => (m.severity === 'information' ? m.data : `${m.severity}: ${m.data}`))
    .join('\n');
}

export function parseJsonMessages(stdout: string): LeanMessage[] {
  const messages: LeanMessage[] = [];
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      messages.push(JSON.parse(trimmed) as LeanMessage);
    } catch {
      // Not a message line.
    }
  }
  return messages;
}

interface LeanCommand {
  cmd: string;
  env: NodeJS.ProcessEnv;
}

export interface LeanRunner {
  core: LeanCommand | null;
  mathlib: LeanCommand | null;
  mathlibRev: string | null;
  coreMissing?: string;
  mathlibMissing?: string;
}

function toolchainDir(toolchain: string): string {
  return path.join(
    os.homedir(),
    '.elan',
    'toolchains',
    toolchain.replace('/', '--').replace(':', '---'),
  );
}

export function defaultMathlibProject(): string {
  return (
    process.env.LVL_MATHLIB_PROJECT ??
    path.join(os.homedir(), '.local', 'share', 'LeanVisualLab', 'workspace', 'mathlib-demo')
  );
}

/** Finds how to run Lean for core examples and for Mathlib examples. */
export function resolveRunner(mathlibProject = defaultMathlibProject()): LeanRunner {
  const runner: LeanRunner = { core: null, mathlib: null, mathlibRev: null };
  const coreBin = path.join(toolchainDir(LEARN_TOOLCHAIN), 'bin', 'lean');
  if (existsSync(coreBin)) {
    runner.core = { cmd: coreBin, env: process.env };
  } else {
    runner.coreMissing = `toolchain ${LEARN_TOOLCHAIN} not installed (elan)`;
  }
  const toolchainFile = path.join(mathlibProject, 'lean-toolchain');
  const packages = path.join(mathlibProject, '.lake', 'packages');
  if (!existsSync(toolchainFile) || !existsSync(packages)) {
    runner.mathlibMissing = `no Mathlib project at ${mathlibProject}`;
    return runner;
  }
  const toolchain = readFileSync(toolchainFile, 'utf8').trim();
  const bin = path.join(toolchainDir(toolchain), 'bin', 'lean');
  if (!existsSync(bin)) {
    runner.mathlibMissing = `toolchain ${toolchain} of ${mathlibProject} not installed`;
    return runner;
  }
  const libs = readdirSync(packages)
    .map((p) => path.join(packages, p, '.lake', 'build', 'lib', 'lean'))
    .filter((p) => existsSync(p));
  runner.mathlib = { cmd: bin, env: { ...process.env, LEAN_PATH: libs.join(path.delimiter) } };
  try {
    const manifest = JSON.parse(
      readFileSync(path.join(mathlibProject, 'lake-manifest.json'), 'utf8'),
    ) as { packages: { name: string; rev: string }[] };
    runner.mathlibRev = manifest.packages.find((p) => p.name === 'mathlib')?.rev ?? null;
  } catch {
    runner.mathlibRev = null;
  }
  return runner;
}

function run(command: LeanCommand, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      command.cmd,
      args,
      { env: command.env, maxBuffer: 32 * 1024 * 1024, timeout: 600_000 },
      (error, stdout) => {
        // Lean exits with 1 when the file has errors: the messages still count.
        if (error && !stdout) {
          reject(error);
          return;
        }
        resolve(stdout);
      },
    );
  });
}

/** `4.37.0-rc2` from `lean --version`. */
export async function leanVersion(command: LeanCommand): Promise<string | null> {
  const out = await run(command, ['--version']).catch(() => '');
  return out.match(/version (\d+\.\d+\.\d+[^\s,]*)/)?.[1] ?? null;
}

function sameText(a: string, b: string): boolean {
  return a.replace(/\s+$/g, '') === b.replace(/\s+$/g, '');
}

export function readRecord(): LearnRecord | null {
  if (!existsSync(RECORD_FILE)) return null;
  return JSON.parse(readFileSync(RECORD_FILE, 'utf8')) as LearnRecord;
}

export async function checkExample(
  id: string,
  locale: Locale,
  runner: LeanRunner,
  dir: string,
  record: LearnRecord | null,
): Promise<ExampleReport> {
  const example = LEARN_EXAMPLES[id];
  const report: ExampleReport = { id, locale, ok: true, problems: [], output: '', goals: [] };
  const command = example.mathlib ? runner.mathlib : runner.core;
  if (!command) {
    report.ok = false;
    report.skipped = (example.mathlib ? runner.mathlibMissing : runner.coreMissing) ?? 'not run';
    return report;
  }
  const code = codeFor(example.code, locale);
  const file = path.join(dir, `${id}_${locale}.lean`);
  await writeFile(file, `${code}\n`, 'utf8');
  const messages = parseJsonMessages(await run(command, ['--json', file]));
  report.output = renderMessages(messages);

  const errors = messages.filter((m) => m.severity === 'error');
  const sorry = messages.some((m) => m.severity === 'warning' && /sorry/.test(m.data));
  const otherWarnings = messages.filter((m) => m.severity === 'warning' && !/sorry/.test(m.data));
  if (example.expect === 'ok' && (errors.length > 0 || sorry)) {
    report.problems.push('expected to compile without error or sorry');
  }
  if (example.expect === 'error' && errors.length === 0) {
    report.problems.push('expected an error');
  }
  if (example.expect === 'sorry' && (!sorry || errors.length > 0)) {
    report.problems.push('expected a sorry warning and no error');
  }
  if (example.expect !== 'error' && otherWarnings.length > 0) {
    report.problems.push('Lean gave a warning');
  }

  const goalLines = example.goalLines ?? [];
  if (goalLines.length > 0) {
    const traceFile = path.join(dir, `${id}_${locale}_trace.lean`);
    await writeFile(traceFile, `${buildTraceSource(code, goalLines)}\n`, 'utf8');
    const traces = parseJsonMessages(await run(command, ['--json', traceFile])).filter(
      (m) => m.kind === 'trace',
    );
    const sorted = [...goalLines].sort((a, b) => a - b);
    report.goals = sorted.map((line, i) => ({ line, state: traces[i]?.data ?? '' }));
    if (traces.length !== sorted.length) {
      report.problems.push(`expected ${sorted.length} proof states, Lean gave ${traces.length}`);
    }
  }

  if (record) {
    const recorded = record.examples[id]?.[locale];
    if (!recorded) {
      report.problems.push('nothing recorded for this example');
    } else {
      if (!sameText(recorded.output, report.output)) {
        report.problems.push('Lean output differs from the recorded output');
      }
      const same =
        recorded.goals.length === report.goals.length &&
        recorded.goals.every(
          (g, i) => g.line === report.goals[i].line && sameText(g.state, report.goals[i].state),
        );
      if (!same) report.problems.push('proof states differ from the recorded ones');
    }
  }
  report.ok = report.problems.length === 0;
  return report;
}

/** Checks every example (or the given ones); runs a few Lean processes at once. */
export async function checkAll(
  options: {
    ids?: string[];
    runner?: LeanRunner;
    concurrency?: number;
    record?: LearnRecord | null;
  } = {},
): Promise<ExampleReport[]> {
  const runner = options.runner ?? resolveRunner();
  const record = options.record === undefined ? readRecord() : options.record;
  const ids = options.ids ?? Object.keys(LEARN_EXAMPLES);
  const jobs = ids.flatMap((id) => localesOf(LEARN_EXAMPLES[id]).map((locale) => ({ id, locale })));
  const dir = await mkdtemp(path.join(os.tmpdir(), 'lvl-fundamentals-'));
  const reports: ExampleReport[] = [];
  try {
    let next = 0;
    const worker = async () => {
      while (next < jobs.length) {
        const job = jobs[next++];
        reports.push(await checkExample(job.id, job.locale, runner, dir, record));
      }
    };
    const concurrency = options.concurrency ?? Math.max(1, Math.min(4, os.cpus().length));
    await Promise.all(Array.from({ length: concurrency }, worker));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  const order = new Map(jobs.map((j, i) => [`${j.id}:${j.locale}`, i]));
  return reports.sort(
    (a, b) => (order.get(`${a.id}:${a.locale}`) ?? 0) - (order.get(`${b.id}:${b.locale}`) ?? 0),
  );
}

/** The record the page reads, built from fresh reports. */
export function buildRecord(
  reports: ExampleReport[],
  testedWith: LearnRecord['testedWith'],
): LearnRecord {
  const examples: LearnRecord['examples'] = {};
  for (const r of reports) {
    examples[r.id] = { ...examples[r.id], [r.locale]: { output: r.output, goals: r.goals } };
  }
  return { testedWith, examples };
}
