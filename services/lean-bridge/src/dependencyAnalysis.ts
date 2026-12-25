import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  CommandObservation,
  DependencyObservation,
  DocumentPosition,
  DocumentRange,
  FileObservation,
  KernelObservation,
  KernelScope,
  LakeOption,
  LeanConstantKind,
  ObservedDependency,
  ObservedError,
  ObservedHeader,
  ObservedUses,
} from '@lvl/proof-model';
import { DEPENDENCY_PROBE_SOURCE } from './dependencyProbe';
import { isProcessTreeRunning, killProcessTree, OWN_PROCESS_GROUP } from './processTree';
import { assertSafeProcessArgs, BridgeSecurityError } from './security';

const MAX_RESULT_BYTES = 8 * 1_048_576;
const MAX_LOG_CHARS = 2000;
/** Answer of `lake setup-file`; about 8 MB for a file importing all of Mathlib. */
const MAX_SETUP_BYTES = 128 * 1_048_576;
const PROBE_FILE = 'DependencyProbe.lean';
const INPUT_FILE = 'Input.lean';
const REQUEST_FILE = 'request.json';
const RESULT_FILE = 'result.json';
const OPTIONS_FILE = 'options.json';

const CONSTANT_KINDS: ReadonlySet<string> = new Set<LeanConstantKind>([
  'theorem',
  'def',
  'axiom',
  'inductive',
  'constructor',
  'recursor',
  'opaque',
  'quotient',
  'unknown',
]);

export interface ProbeParams {
  projectRoot: string;
  /** `lake` or `lean`, with the arguments that lead to the `lean` command. */
  executable: string;
  leanArgs: string[];
  timeoutMs: number;
  signal: AbortSignal;
  /** Options Lake gives the file, applied by the probe as Lean's server does. */
  lakeOptions?: LakeOption[] | null;
}

/** A result, or the output of a run that yielded none, for the log. */
export type ProbeOutcome<T> = { result: T; failure: null } | { result: null; failure: string };

/** Names of the options the probe applied, and its Lean version. */
export interface ProbeRun {
  leanVersion: string;
  appliedOptions: string[];
}

export interface DeclarationAnalysis {
  run: ProbeRun;
  /** 0-based lines of the errors Lean reported while elaborating the text again. */
  errorLines: number[];
  /** Errors of the command holding the declaration; null when it was not found. */
  command: CommandObservation | null;
  /** Null when Lean's environment holds no constant for this declaration. */
  observation: DependencyObservation | null;
}

export interface FileAnalysis {
  run: ProbeRun;
  errorLines: number[];
  observation: FileObservation;
}

/** File of the project, with the text to read in place of the one on disk. */
export interface ProbeFile {
  relativePath: string;
  text: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

function parseRange(value: unknown): DocumentRange | null {
  return isRecord(value)
    ? {
        start: { line: Number(value.line), character: Number(value.character) },
        end: { line: Number(value.endLine), character: Number(value.endCharacter) },
      }
    : null;
}

const unexpected = () => new Error('Unexpected probe result.');

const kindOf = (value: unknown): LeanConstantKind =>
  CONSTANT_KINDS.has(String(value)) ? (value as LeanConstantKind) : 'unknown';

function parseKernel(value: unknown): KernelObservation {
  if (isRecord(value)) {
    if (value.verdict === 'accepted' || value.verdict === 'unknown') {
      return { verdict: value.verdict };
    }
    if (value.verdict === 'refused' && typeof value.constant === 'string') {
      return { verdict: 'refused', constant: value.constant, text: String(value.text ?? '') };
    }
  }
  throw unexpected();
}

const count = (value: unknown): number =>
  Number.isInteger(value) && Number(value) >= 0 ? Number(value) : 0;

/** Reach of the kernel check over imported constants; null from older probes. */
export function parseKernelScope(value: unknown): KernelScope | null {
  if (!isRecord(value)) {
    return null;
  }
  return {
    projectBuild: value.projectBuild === true,
    projectChecked: count(value.projectChecked),
    projectNotChecked: strings(value.projectNotChecked),
    projectNotCheckedCount: count(value.projectNotCheckedCount),
    undecided: strings(value.undecided),
    undecidedCount: count(value.undecidedCount),
    libraryConstants: count(value.libraryConstants),
  };
}

const runOf = (data: Record<string, unknown>): ProbeRun => ({
  leanVersion: String(data.lean),
  appliedOptions: strings(data.options),
});

function parseErrors(value: unknown): ObservedError[] {
  if (!Array.isArray(value)) {
    throw unexpected();
  }
  return value.map((item: unknown) => {
    if (
      !isRecord(item) ||
      !Number.isInteger(item.line) ||
      !Number.isInteger(item.character) ||
      typeof item.text !== 'string'
    ) {
      throw unexpected();
    }
    return {
      position: { line: Number(item.line), character: Number(item.character) },
      text: item.text,
      unknownName: item.unknownName === true,
    };
  });
}

function parseCommand(value: unknown): CommandObservation | null {
  if (value === null) {
    return null;
  }
  if (!isRecord(value)) {
    throw unexpected();
  }
  return {
    marksUnknownNames: value.marksUnknownNames === true,
    parse: parseErrors(value.parse),
    elaboration: parseErrors(value.elaboration),
  };
}

function parseDependency(value: unknown): ObservedDependency | null {
  if (!isRecord(value) || typeof value.name !== 'string') {
    return null;
  }
  return {
    name: value.name,
    kind: kindOf(value.kind),
    module: typeof value.module === 'string' ? value.module : null,
    inStatement: value.inStatement === true,
    inProof: value.inProof === true,
    usesSorry: typeof value.usesSorry === 'boolean' ? value.usesSorry : null,
    refused: value.refused === true,
    signature: typeof value.signature === 'string' ? value.signature : null,
    range: parseRange(value.range),
  };
}

/** Reads the probe's result file. Throws on anything unexpected. */
export function parseProbeResult(text: string): DeclarationAnalysis {
  const data: unknown = JSON.parse(text);
  if (!isRecord(data) || !Array.isArray(data.errorLines)) {
    throw unexpected();
  }
  const errorLines = data.errorLines.map(Number);
  const command = parseCommand(data.command);
  if (data.target === null) {
    return { run: runOf(data), errorLines, command, observation: null };
  }
  if (!isRecord(data.target) || !Array.isArray(data.target.dependencies)) {
    throw unexpected();
  }
  const dependencies = data.target.dependencies.map(parseDependency);
  if (
    !Array.isArray(data.target.axioms) ||
    !data.target.axioms.every((name) => typeof name === 'string') ||
    typeof data.target.name !== 'string' ||
    dependencies.some((dependency) => dependency === null)
  ) {
    throw unexpected();
  }
  return {
    run: runOf(data),
    errorLines,
    command,
    observation: {
      leanVersion: String(data.lean),
      name: data.target.name,
      kind: kindOf(data.target.kind),
      hasValue: data.target.hasValue === true,
      incomplete: data.target.incompleteStatement === true || data.target.incompleteProof === true,
      kernel: parseKernel(data.target.kernel),
      axioms: strings(data.target.axioms),
      dependencyCount: Number(data.target.dependencyCount),
      dependencies: dependencies as ObservedDependency[],
      capturedAt: new Date().toISOString(),
      kernelScope: parseKernelScope(data.target.kernelScope),
    },
  };
}

const indexes = (value: unknown, size: number): number[] => {
  if (!Array.isArray(value) || !value.every((i) => Number.isInteger(i) && i >= 0 && i < size)) {
    throw unexpected();
  }
  return value as number[];
};

export function parseHeaders(
  text: string,
  files: ProbeFile[],
): { leanVersion: string; files: ObservedHeader[] } {
  const data: unknown = JSON.parse(text);
  if (!isRecord(data) || !Array.isArray(data.files) || data.files.length !== files.length) {
    throw unexpected();
  }
  return {
    leanVersion: String(data.lean),
    files: data.files.map((entry: unknown, index): ObservedHeader => {
      if (!isRecord(entry) || !Array.isArray(entry.imports)) {
        throw unexpected();
      }
      return {
        relativePath: files[index]!.relativePath,
        readable: entry.readable === true,
        headerError: entry.headerError === true,
        imports: entry.imports.map((item: unknown) => {
          if (!isRecord(item) || typeof item.module !== 'string') {
            throw unexpected();
          }
          const file = item.file === null ? null : files[Number(item.file)];
          if (file === undefined) {
            throw unexpected();
          }
          return {
            module: item.module,
            relativePath: file?.relativePath ?? null,
            found: item.found === true,
          };
        }),
      };
    }),
  };
}

export function parseFileAnalysis(text: string, files: ProbeFile[]): FileAnalysis {
  const data: unknown = JSON.parse(text);
  if (
    !isRecord(data) ||
    !Array.isArray(data.errorLines) ||
    !Array.isArray(data.constants) ||
    !Array.isArray(data.imported)
  ) {
    throw unexpected();
  }
  const { constants, imported } = data;
  const uses = (value: unknown): ObservedUses => {
    if (!isRecord(value)) {
      throw unexpected();
    }
    return {
      local: indexes(value.local, constants.length),
      imported: indexes(value.imported, imported.length),
    };
  };
  const hiddenRefusals = Array.isArray(data.hiddenRefusals)
    ? data.hiddenRefusals.flatMap((item: unknown) =>
        isRecord(item) && typeof item.constant === 'string'
          ? [{ constant: item.constant, text: String(item.text ?? '') }]
          : [],
      )
    : [];
  return {
    run: runOf(data),
    errorLines: data.errorLines.map(Number),
    observation: {
      leanVersion: String(data.lean),
      hiddenRefusals,
      kernelScope: parseKernelScope(data.kernelScope),
      capturedAt: new Date().toISOString(),
      constants: constants.map((item: unknown) => {
        const range = isRecord(item) ? parseRange(item.range) : null;
        const nameRange = isRecord(item) ? parseRange(item.nameRange) : null;
        if (!isRecord(item) || typeof item.name !== 'string' || !range || !nameRange) {
          throw unexpected();
        }
        return {
          name: item.name,
          kind: kindOf(item.kind),
          position: nameRange.start,
          range,
          statement: uses(item.statement),
          proof: uses(item.proof),
          axioms: Array.isArray(item.axioms) ? strings(item.axioms) : null,
          kernel: parseKernel(item.kernel),
          // Older probes do not send them.
          sourceCalls:
            item.sourceCalls === undefined ? [] : indexes(item.sourceCalls, constants.length),
        };
      }),
      imported: imported.map((item: unknown) => {
        const file = isRecord(item) ? files[Number(item.file)] : undefined;
        if (!isRecord(item) || typeof item.name !== 'string' || !file) {
          throw unexpected();
        }
        return {
          name: item.name,
          module: String(item.module),
          relativePath: file.relativePath,
          usesSorry: typeof item.usesSorry === 'boolean' ? item.usesSorry : null,
        };
      }),
    },
  };
}

/**
 * Runs the Lean probe outside the language server. It runs the project's lakefile
 * and, when a text is elaborated, its macros, exactly like its Lean session: the
 * caller must have checked the project is trusted. Writes nothing in the project.
 * Resolves once the process is really gone.
 */
async function runProbe<T>(
  params: ProbeParams,
  inputs: Record<string, string>,
  argsFor: (pathOf: (name: string) => string) => string[],
  parse: (text: string) => T,
): Promise<ProbeOutcome<T>> {
  const { signal } = params;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-dependencies-'));
  try {
    const pathOf = (name: string) => path.join(dir, name);
    const output = pathOf(RESULT_FILE);
    const files: Record<string, string> = { ...inputs, [PROBE_FILE]: DEPENDENCY_PROBE_SOURCE };
    if (params.lakeOptions && params.lakeOptions.length > 0) {
      files[OPTIONS_FILE] = JSON.stringify(params.lakeOptions);
    }
    for (const [name, text] of Object.entries(files)) {
      fs.writeFileSync(pathOf(name), text, { mode: 0o600 });
    }
    const args = [...params.leanArgs, '--run', pathOf(PROBE_FILE), ...argsFor(pathOf)];
    assertSafeProcessArgs(args);

    let log = '';
    let timedOut = false;
    const code = await new Promise<number | null>((resolve, reject) => {
      const child = spawn(params.executable, args, {
        cwd: params.projectRoot,
        shell: false,
        detached: OWN_PROCESS_GROUP,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env:
          OPTIONS_FILE in files
            ? { ...process.env, LVL_PROBE_OPTIONS: pathOf(OPTIONS_FILE) }
            : process.env,
      });
      const kill = () => killProcessTree(child, 'SIGKILL');
      const timer = setTimeout(() => {
        timedOut = true;
        kill();
      }, params.timeoutMs);
      const finish = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', kill);
      };
      const keep = (chunk: Buffer) => {
        log = (log + chunk.toString('utf8')).slice(0, MAX_LOG_CHARS);
      };
      child.stdout.on('data', keep);
      child.stderr.on('data', keep);
      child.on('error', (err) => {
        finish();
        reject(err);
      });
      child.on('close', (exitCode) => {
        finish();
        if (isProcessTreeRunning(child)) {
          kill();
        }
        resolve(exitCode);
      });
      signal.addEventListener('abort', kill, { once: true });
      if (signal.aborted) {
        kill();
      }
    });

    if (signal.aborted) {
      throw new BridgeSecurityError('The analysis was cancelled.', 'ANALYSIS_CANCELLED', 409);
    }
    if (timedOut) {
      throw new BridgeSecurityError(
        `The analysis exceeded ${Math.round(params.timeoutMs / 1000)} s.`,
        'ANALYSIS_TIMEOUT',
        504,
      );
    }
    if (code !== 0 || !fs.existsSync(output) || fs.statSync(output).size > MAX_RESULT_BYTES) {
      return { result: null, failure: log || `exit code ${code}` };
    }
    try {
      return { result: parse(fs.readFileSync(output, 'utf8')), failure: null };
    } catch (err) {
      return { result: null, failure: String(err) };
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const requestOf = (projectRoot: string, files: ProbeFile[]) =>
  JSON.stringify({
    files: files.map((file) => ({
      path: path.join(projectRoot, file.relativePath),
      ...(file.text === null ? {} : { text: file.text }),
    })),
  });

/** Stages, constants and axioms of one declaration; elaborates the text a second time. */
export const analyseDependencies = (
  params: ProbeParams & {
    content: string;
    /** Declaration name, as located and spelled by the language server. */
    position: DocumentPosition;
    declarationName: string;
  },
): Promise<ProbeOutcome<DeclarationAnalysis>> =>
  runProbe(
    params,
    { [INPUT_FILE]: params.content },
    (pathOf) => [
      'declaration',
      pathOf(INPUT_FILE),
      pathOf(RESULT_FILE),
      String(params.position.line),
      String(params.position.character),
      params.declarationName,
    ],
    parseProbeResult,
  );

/** Relations between the declarations of a text; elaborates it a second time. */
export const analyseFile = (
  params: ProbeParams & { content: string; files: ProbeFile[] },
): Promise<ProbeOutcome<FileAnalysis>> =>
  runProbe(
    params,
    {
      [INPUT_FILE]: params.content,
      // Sources are not read here: only their paths matter.
      [REQUEST_FILE]: requestOf(
        params.projectRoot,
        params.files.map((file) => ({ ...file, text: null })),
      ),
    },
    (pathOf) => ['file', pathOf(INPUT_FILE), pathOf(RESULT_FILE), pathOf(REQUEST_FILE)],
    (text) => parseFileAnalysis(text, params.files),
  );

/** Imports of the project's files, read in their headers. Elaborates nothing. */
export const readProjectImports = (
  params: ProbeParams & { files: ProbeFile[] },
): Promise<ProbeOutcome<{ leanVersion: string; files: ObservedHeader[] }>> =>
  runProbe(
    params,
    { [REQUEST_FILE]: requestOf(params.projectRoot, params.files) },
    (pathOf) => ['imports', pathOf(REQUEST_FILE), pathOf(RESULT_FILE)],
    (text) => parseHeaders(text, params.files),
  );

const isOptionValue = (value: unknown): value is LakeOption['value'] =>
  typeof value === 'boolean' || typeof value === 'string' || Number.isInteger(value);

/** Options in the answer of `lake setup-file`: `setupOptions` before Lake 5, `options` since. */
export function parseLakeSetup(stdout: string): LakeOption[] | null {
  const line = stdout
    .split(/\r?\n/)
    .map((item) => item.trim())
    .reverse()
    .find((item) => item.startsWith('{'));
  if (!line) {
    return null;
  }
  try {
    const data: unknown = JSON.parse(line);
    if (!isRecord(data)) {
      return null;
    }
    const options = data.setupOptions ?? data.options ?? {};
    if (!isRecord(options) || Array.isArray(options)) {
      return null;
    }
    return Object.entries(options).flatMap(([name, value]) =>
      isOptionValue(value) ? [{ name, value }] : [],
    );
  } catch {
    return null;
  }
}

/**
 * Options Lake gives a file, as Lean's server reads them when it opens it. Lake may
 * build the file's imports first, as the server does. Null when Lake does not answer.
 */
export async function readLakeOptions(params: {
  projectRoot: string;
  lakeExecutable: string;
  file: string;
  timeoutMs: number;
  signal: AbortSignal;
}): Promise<LakeOption[] | null> {
  const args = ['setup-file', params.file];
  assertSafeProcessArgs(args);
  return new Promise((resolve) => {
    // With Mathlib, Lake 5 lists every imported compiled file: megabytes.
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;
    const child = spawn(params.lakeExecutable, args, {
      cwd: params.projectRoot,
      shell: false,
      detached: OWN_PROCESS_GROUP,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const kill = () => killProcessTree(child, 'SIGKILL');
    const timer = setTimeout(kill, params.timeoutMs);
    params.signal.addEventListener('abort', kill, { once: true });
    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_SETUP_BYTES) {
        tooLarge = true;
        kill();
      } else {
        chunks.push(chunk);
      }
    });
    const done = (code: number | null) => {
      clearTimeout(timer);
      params.signal.removeEventListener('abort', kill);
      resolve(
        code === 0 && !tooLarge ? parseLakeSetup(Buffer.concat(chunks).toString('utf8')) : null,
      );
    };
    child.on('error', () => done(null));
    child.on('close', done);
  });
}
