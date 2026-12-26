import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MATHLIB_CATALOG_FILE, buildMathlibCatalogFile } from '@lvl/proof-model';

export type MathlibSetupState = 'not_created' | 'ready' | 'incompatible_toolchain' | 'error';

export interface MathlibStatus {
  /** Configured user workspace root (LEAN_WORKSPACE_ROOT), null when absent. */
  workspaceRoot: string | null;
  /** mathlib-demo project path inside the workspace root, null when no root. */
  projectPath: string | null;
  exists: boolean;
  hasMathlibDep: boolean;
  toolchain: string | null;
  hostLeanVersion: string | null;
  state: MathlibSetupState;
  /** True while a setup job (lake update / cache / build) is running. */
  busy: boolean;
  /** Current step label of the running job, null when idle. */
  step: string | null;
  lastError: string | null;
  /** Project-relative path of the ready-to-use catalog file, null when absent. */
  catalogFile: string | null;
}

export interface MathlibManagerOptions {
  hostLeanVersion?: string | null;
  elanInstalled?: boolean;
  skipHostProbe?: boolean;
}

export class MathlibSetupError extends Error {
  readonly code: string;
  readonly httpStatus: number;

  constructor(message: string, code: string, httpStatus = 400) {
    super(message);
    this.name = 'MathlibSetupError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

const MATHLIB_TOOLCHAIN_URL =
  'https://raw.githubusercontent.com/leanprover-community/mathlib4/master/lean-toolchain';
const MATHLIB_GIT_URL = 'https://github.com/leanprover-community/mathlib4';

const LAKEFILE_TEMPLATE = `name = "mathlib-demo"
version = "0.1.0"

# Community mathematical library: thousands of theorems, fetched on demand.
[[require]]
name = "mathlib"
git = "${MATHLIB_GIT_URL}"
rev = "master"

[[lean_lib]]
name = "MathlibDemo"
`;

const DEMO_FILE_TEMPLATE = `import Mathlib.Tactic

namespace MathlibDemo

end MathlibDemo
`;

type LogFn = (level: 'info' | 'warn' | 'error', message: string) => void;

export function normalizeLeanToolchainVersion(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const match = /v?(\d+\.\d+\.\d+(?:-[a-zA-Z0-9._-]+)?)/.exec(raw);
  return match?.[1] ?? null;
}

/**
 * Creates and prepares the isolated `mathlib-demo` project inside the user
 * workspace root (LEAN_WORKSPACE_ROOT): pins Mathlib's toolchain, requires
 * Mathlib, then runs `lake update`, `lake exe cache get` and `lake build`.
 * The whole job may take tens of minutes and download ~2 GB once; progress is
 * streamed to the bridge technical logs.
 */
export class MathlibProjectManager {
  private busy = false;
  private cancelled = false;
  private step: string | null = null;
  private lastError: string | null = null;
  private child: ChildProcess | null = null;
  private hostLeanVersion: string | null;
  private elanInstalled: boolean;

  constructor(
    private readonly workspaceRoot: string | null,
    private readonly allowedRoots: readonly string[],
    private readonly log: LogFn,
    options: MathlibManagerOptions = {},
  ) {
    this.hostLeanVersion = options.hostLeanVersion ?? null;
    this.elanInstalled = options.elanInstalled ?? false;
    if (!options.skipHostProbe && options.hostLeanVersion === undefined) {
      void this.probeHostTools();
    }
  }

  get projectPath(): string | null {
    return this.workspaceRoot ? path.join(this.workspaceRoot, 'mathlib-demo') : null;
  }

  private async probeHostTools(): Promise<{
    hasElan: boolean;
    hasLake: boolean;
    leanVersion: string | null;
  }> {
    const env = withElanPath();
    const runProbe = (cmd: string, args: string[]): Promise<string | null> =>
      new Promise((resolve) => {
        execFile(cmd, args, { env, timeout: 3000 }, (err, stdout) => {
          if (err) {
            resolve(null);
            return;
          }
          resolve(stdout.trim() || null);
        });
      });

    const [elanOut, lakeOut, leanOut] = await Promise.all([
      runProbe('elan', ['--version']),
      runProbe('lake', ['--version']),
      runProbe('lean', ['--version']),
    ]);
    this.elanInstalled = elanOut !== null;
    this.hostLeanVersion = leanOut;
    return {
      hasElan: elanOut !== null,
      hasLake: lakeOut !== null,
      leanVersion: leanOut,
    };
  }

  getStatus(): MathlibStatus {
    const projectPath = this.projectPath;
    const exists = projectPath !== null && fs.existsSync(path.join(projectPath, 'lakefile.toml'));
    let toolchain: string | null = null;
    let hasMathlibDep = false;
    if (projectPath !== null && exists) {
      try {
        toolchain =
          fs.readFileSync(path.join(projectPath, 'lean-toolchain'), 'utf8').trim() || null;
      } catch {
        toolchain = null;
      }
      try {
        const lakefile = fs.readFileSync(path.join(projectPath, 'lakefile.toml'), 'utf8');
        hasMathlibDep = /name\s*=\s*"mathlib"/.test(lakefile);
      } catch {
        hasMathlibDep = false;
      }
    }

    const normalizedProject = normalizeLeanToolchainVersion(toolchain);
    const normalizedHost = normalizeLeanToolchainVersion(this.hostLeanVersion);
    const hasToolchainMismatch =
      exists &&
      hasMathlibDep &&
      !this.elanInstalled &&
      normalizedProject !== null &&
      normalizedHost !== null &&
      normalizedProject !== normalizedHost;

    let state: MathlibSetupState = 'not_created';
    if (hasToolchainMismatch) {
      state = 'incompatible_toolchain';
    } else if (
      exists &&
      hasMathlibDep &&
      projectPath !== null &&
      fs.existsSync(path.join(projectPath, 'lake-manifest.json'))
    ) {
      state = 'ready';
    } else if (this.lastError !== null) {
      state = /toolchain|elan/i.test(this.lastError) ? 'incompatible_toolchain' : 'error';
    }
    // A project prepared before the catalog file existed gets it once, here.
    if (state === 'ready' && !this.busy && projectPath !== null) {
      this.ensureCatalogFile(projectPath);
    }
    const catalogFile =
      projectPath !== null && fs.existsSync(path.join(projectPath, MATHLIB_CATALOG_FILE))
        ? MATHLIB_CATALOG_FILE
        : null;
    return {
      workspaceRoot: this.workspaceRoot,
      projectPath,
      exists,
      hasMathlibDep,
      toolchain,
      hostLeanVersion: this.hostLeanVersion,
      state,
      busy: this.busy,
      step: this.step,
      lastError: this.lastError,
      catalogFile,
    };
  }

  /**
   * Writes the catalog file of ready-to-use Mathlib examples when it is
   * missing. An existing file is never overwritten: it belongs to the user.
   */
  private ensureCatalogFile(projectPath: string): void {
    const target = path.join(projectPath, MATHLIB_CATALOG_FILE);
    if (fs.existsSync(target)) {
      return;
    }
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, buildMathlibCatalogFile(), { encoding: 'utf8', flag: 'wx' });
      this.log('info', `Mathlib catalog examples written to ${target}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.log('warn', `Could not write the Mathlib catalog examples: ${message}`);
    }
  }

  async startSetup(): Promise<void> {
    if (this.busy) {
      throw new MathlibSetupError(
        'A Mathlib setup job is already running.',
        'MATHLIB_SETUP_BUSY',
        409,
      );
    }
    if (!this.projectPath || !this.workspaceRoot) {
      throw new MathlibSetupError(
        'No user workspace root configured (LEAN_WORKSPACE_ROOT is missing).',
        'MATHLIB_NO_WORKSPACE_ROOT',
        400,
      );
    }
    const resolvedRoot = path.resolve(this.workspaceRoot);
    const allowed = this.allowedRoots.some((root) => {
      const resolved = path.resolve(root);
      return resolvedRoot === resolved || resolvedRoot.startsWith(resolved + path.sep);
    });
    if (!allowed) {
      throw new MathlibSetupError(
        'Workspace root is not inside the bridge allowed roots.',
        'MATHLIB_ROOT_NOT_ALLOWED',
        403,
      );
    }

    this.busy = true;
    this.cancelled = false;
    this.lastError = null;
    void this.runSetup()
      .catch((err: unknown) => {
        if (this.cancelled) {
          this.lastError = 'Mathlib setup cancelled by user.';
          return;
        }
        const message = err instanceof Error ? err.message : String(err);
        this.lastError = message;
        this.log('error', `Mathlib setup failed: ${message}`);
      })
      .finally(() => {
        this.busy = false;
        this.step = null;
      });
  }

  cancel(): boolean {
    if (!this.busy && !this.child) {
      return false;
    }
    this.cancelled = true;
    this.child?.kill('SIGKILL');
    this.child = null;
    this.busy = false;
    this.step = null;
    this.lastError = 'Mathlib setup cancelled by user.';
    this.log('warn', 'Mathlib setup cancelled by user.');
    return true;
  }

  private async runSetup(): Promise<void> {
    const projectPath = this.projectPath;
    if (!projectPath) {
      throw new MathlibSetupError('No project path.', 'MATHLIB_NO_PROJECT', 500);
    }
    const tools = await this.probeHostTools();
    if (!tools.hasLake) {
      throw new MathlibSetupError(
        'Lake / Lean 4 tools were not found on PATH (install elan and lake first).',
        'MATHLIB_TOOLS_MISSING',
        400,
      );
    }
    this.log('info', `Mathlib setup started in ${projectPath}`);
    this.step = 'Préparation du projet / Preparing project';
    fs.mkdirSync(projectPath, { recursive: true });
    fs.writeFileSync(path.join(projectPath, 'lakefile.toml'), LAKEFILE_TEMPLATE, 'utf8');
    fs.writeFileSync(path.join(projectPath, 'MathlibDemo.lean'), DEMO_FILE_TEMPLATE, 'utf8');
    this.ensureCatalogFile(projectPath);

    this.step = 'Récupération de la toolchain Mathlib / Fetching Mathlib toolchain';
    const toolchain = await fetchMathlibToolchain();
    if (this.cancelled) {
      return;
    }
    fs.writeFileSync(path.join(projectPath, 'lean-toolchain'), `${toolchain}\n`, 'utf8');
    this.log('info', `Mathlib toolchain pinned: ${toolchain}`);

    await this.runLakeStep(projectPath, 'lake update', 30 * 60_000);
    if (this.cancelled) return;
    await this.runLakeStep(projectPath, 'lake exe cache get', 60 * 60_000);
    if (this.cancelled) return;
    await this.runLakeStep(projectPath, 'lake build MathlibDemo', 60 * 60_000);
    this.log('info', 'Mathlib setup completed: project ready.');
  }

  private runLakeStep(projectPath: string, command: string, timeoutMs: number): Promise<void> {
    if (this.cancelled) {
      return Promise.reject(
        new MathlibSetupError('Mathlib setup cancelled by user.', 'MATHLIB_CANCELLED', 499),
      );
    }
    this.step = command;
    this.log('info', `Mathlib setup: running ${command}…`);
    return new Promise((resolve, reject) => {
      const [executable, ...args] = command.split(' ');
      const child = spawn(executable ?? 'lake', args, {
        cwd: projectPath,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: withElanPath(),
      });
      this.child = child;
      let output = '';
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          child.kill('SIGKILL');
          reject(new MathlibSetupError(`${command} timed out.`, 'MATHLIB_STEP_TIMEOUT', 500));
        }
      }, timeoutMs);

      child.stdout?.on('data', (chunk: Buffer) =>
        appendLogLine(this.log, command, (output += chunk.toString('utf8')), 'info'),
      );
      child.stderr?.on('data', (chunk: Buffer) =>
        appendLogLine(this.log, command, (output += chunk.toString('utf8')), 'info'),
      );
      child.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(
          new MathlibSetupError(
            `${command} failed to start: ${err.message}`,
            'MATHLIB_STEP_FAILED',
            500,
          ),
        );
      });
      child.on('exit', (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.child = null;
        if (this.cancelled) {
          reject(
            new MathlibSetupError('Mathlib setup cancelled by user.', 'MATHLIB_CANCELLED', 499),
          );
          return;
        }
        if (code === 0) {
          resolve();
        } else {
          reject(
            new MathlibSetupError(
              `${command} exited with code ${code}. Last output: ${output.slice(-400)}`,
              'MATHLIB_STEP_FAILED',
              500,
            ),
          );
        }
      });
    });
  }

  stop(): void {
    this.cancelled = true;
    this.child?.kill('SIGKILL');
    this.child = null;
    this.busy = false;
    this.step = null;
  }
}

function appendLogLine(
  log: LogFn,
  command: string,
  buffer: string,
  level: 'info' | 'warn' | 'error',
): void {
  const lines = buffer.split('\n');
  const last = lines[lines.length - 1] ?? lines[0] ?? '';
  const trimmed = last.trim();
  if (trimmed.length > 0) {
    log(level, `[mathlib] ${command} — ${trimmed.slice(0, 200)}`);
  }
}

export function withElanPath(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  const elanBin = path.join(os.homedir(), '.elan', 'bin');
  env.PATH = `${elanBin}${path.delimiter}${env.PATH ?? ''}`;
  return env;
}

async function fetchMathlibToolchain(): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(MATHLIB_TOOLCHAIN_URL, { signal: controller.signal });
    if (!response.ok) {
      throw new MathlibSetupError(
        `Could not fetch Mathlib lean-toolchain (HTTP ${response.status}).`,
        'MATHLIB_TOOLCHAIN_FETCH_FAILED',
        502,
      );
    }
    const text = (await response.text()).trim();
    if (!/^leanprover\/lean4:v[\w.-]+$/.test(text)) {
      throw new MathlibSetupError(
        `Unexpected Mathlib toolchain value: ${text.slice(0, 100)}`,
        'MATHLIB_TOOLCHAIN_UNEXPECTED',
        502,
      );
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}
