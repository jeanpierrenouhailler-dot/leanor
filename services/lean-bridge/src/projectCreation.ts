import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { withElanPath } from './mathlib';

/** A new project's name: a folder and a Lean package name at once. */
export const NEW_PROJECT_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;

/** Measured on `mathlib-demo` (Mathlib, its packages and its compiled cache), 26 December 2026. */
export const MATHLIB_PROJECT_BYTES = 8.1 * 1024 ** 3;

/**
 * Measured the same day: the compressed archives of `lake exe cache get` (479 Mio in
 * ~/.cache/mathlib) and the git clones of Mathlib and its packages (about 60 Mio).
 */
export const MATHLIB_DOWNLOAD_BYTES = 0.54 * 1024 ** 3;

export type ProjectCreationStep =
  'lake-new' | 'cache-get' | 'share-setup' | 'share-check' | 'build';

/** Why a job failed, when the interface has its own words for it. */
export type ProjectCreationErrorCode = 'SHARED_MATHLIB_STALE' | 'SHARED_MATHLIB_REBUILT';

/** A failure the interface explains in its own words. */
class JobError extends Error {
  public constructor(
    message: string,
    public readonly code: ProjectCreationErrorCode,
  ) {
    super(message);
  }
}

/**
 * How a new project gets Mathlib: its own copy downloaded by Lake, the copy already
 * installed in `mathlib-demo` (shared, nothing downloaded), or none.
 */
export type MathlibMode = 'download' | 'share' | 'none';

export interface SharedMathlibInfo {
  /** `mathlib-demo` is installed and built: its Mathlib can be shared. */
  available: boolean;
  /** The project whose packages are shared. */
  source: string | null;
  /** Its Lean version, which a sharing project must use. */
  toolchain: string | null;
  /** The Mathlib commit it holds. */
  mathlibRev: string | null;
}

/** A package of the shared project, required by path from the new one. */
interface SharedPackage {
  name: string;
  dir: string;
}

export interface ProjectCreationStatus {
  /** Where new projects go; null when the bridge has no user workspace. */
  workspaceRoot: string | null;
  /** Free space on the disk of the workspace, in bytes; null when unknown. */
  freeBytes: number | null;
  /** Measured size of a project with Mathlib, in bytes. */
  mathlibProjectBytes: number;
  /** Measured download for a project with Mathlib, in bytes (empty cache). */
  mathlibDownloadBytes: number;
  /** Whether a new project can share the Mathlib of `mathlib-demo`. */
  share: SharedMathlibInfo;
  busy: boolean;
  name: string | null;
  mathlib: MathlibMode;
  step: ProjectCreationStep | null;
  /** Steps of the running or last job, in order. */
  steps: ProjectCreationStep[];
  /** Last line Lake printed, to show that it is working. */
  lastOutput: string | null;
  /** The project folder once the job finished without error. */
  createdPath: string | null;
  /** The folder of the running or last job exists on disk. */
  folderExists: boolean;
  error: string | null;
  /** Set for a failure the interface explains itself. */
  errorCode: ProjectCreationErrorCode | null;
  cancelled: boolean;
}

export class ProjectCreationError extends Error {
  public constructor(
    message: string,
    public readonly code: string,
    public readonly httpStatus: number,
  ) {
    super(message);
    this.name = 'ProjectCreationError';
  }
}

/** Runs one command; resolves with its exit code. */
export type CommandRunner = (
  command: string,
  args: string[],
  cwd: string,
  onOutput: (line: string) => void,
  onChild: (child: ChildProcess | null) => void,
  env?: Record<string, string>,
) => Promise<number>;

type LogFn = (level: 'info' | 'warn' | 'error', message: string) => void;

const STEP_TIMEOUT_MS = 2 * 60 * 60_000;

const spawnRunner: CommandRunner = (command, args, cwd, onOutput, onChild, env) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...withElanPath(), ...env },
    });
    onChild(child);
    const timer = setTimeout(() => child.kill('SIGKILL'), STEP_TIMEOUT_MS);
    const forward = (chunk: Buffer) => {
      for (const line of chunk.toString('utf8').split('\n')) {
        const trimmed = line.trim();
        if (trimmed) onOutput(trimmed.slice(0, 300));
      }
    };
    child.stdout?.on('data', forward);
    child.stderr?.on('data', forward);
    child.on('error', (err) => {
      clearTimeout(timer);
      onChild(null);
      reject(err);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      onChild(null);
      resolve(code ?? -1);
    });
  });

/** A module Lake reports it built: `✔ [12/40] Built Mathlib.Logic.Basic (2.1s)`. */
const BUILT_MODULE = /\bBuilt\s+([^\s:(]+)/;

/**
 * Reads what `mathlib-demo` can share: its Lean version and the packages of its
 * manifest, each already on disk, with Mathlib built.
 */
export function readSharedMathlib(source: string | null): {
  info: SharedMathlibInfo;
  packages: SharedPackage[];
} {
  const none = {
    info: { available: false, source, toolchain: null, mathlibRev: null },
    packages: [],
  };
  if (!source) return none;
  try {
    const toolchain = fs.readFileSync(path.join(source, 'lean-toolchain'), 'utf8').trim();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(source, 'lake-manifest.json'), 'utf8'),
    ) as { packagesDir?: string; packages?: Array<{ name?: string; rev?: string; dir?: string }> };
    const packagesDir = path.join(source, manifest.packagesDir ?? '.lake/packages');
    const packages: SharedPackage[] = [];
    for (const entry of manifest.packages ?? []) {
      if (!entry.name || !NEW_PROJECT_NAME.test(entry.name)) return none;
      const dir = entry.dir ? path.resolve(source, entry.dir) : path.join(packagesDir, entry.name);
      if (!fs.existsSync(dir)) return none;
      packages.push({ name: entry.name, dir });
    }
    const mathlib = manifest.packages?.find((entry) => entry.name === 'mathlib');
    const mathlibPackage = packages.find((entry) => entry.name === 'mathlib');
    if (!toolchain || !mathlib || !mathlibPackage) return none;
    if (!fs.existsSync(path.join(mathlibPackage.dir, '.lake', 'build', 'lib'))) return none;
    return {
      info: { available: true, source, toolchain, mathlibRev: mathlib.rev ?? null },
      packages,
    };
  } catch {
    return none;
  }
}

/** The Lake configuration of a project that requires the shared packages by path. */
export function sharedLakefile(name: string, target: string, packages: SharedPackage[]): string {
  const requires = packages
    .map(
      (entry) =>
        `[[require]]\nname = ${JSON.stringify(entry.name)}\npath = ${JSON.stringify(
          path.relative(target, entry.dir).split(path.sep).join('/'),
        )}\n`,
    )
    .join('\n');
  return `name = ${JSON.stringify(name)}
version = "0.1.0"
defaultTargets = [${JSON.stringify(name)}]

# Mathlib and its packages are shared with mathlib-demo (created by Lean Visual Lab):
# nothing is downloaded, and this project follows the Mathlib version installed there.
${requires}
[[lean_lib]]
name = ${JSON.stringify(name)}
`;
}

/**
 * Creates a new Lean project in the user workspace: `lake new <name> math` (its own
 * Mathlib, downloaded with its compiled cache), a project that shares the Mathlib of
 * `mathlib-demo` (nothing downloaded), or `lake new <name> lib`. One job at a time;
 * it never touches an existing folder, and never lets Lake rebuild a shared package.
 */
export class ProjectCreator {
  private busy = false;
  private name: string | null = null;
  private mathlib: MathlibMode = 'none';
  private step: ProjectCreationStep | null = null;
  private steps: ProjectCreationStep[] = [];
  private lastOutput: string | null = null;
  private createdPath: string | null = null;
  private error: string | null = null;
  private errorCode: ProjectCreationErrorCode | null = null;
  private cancelled = false;
  private child: ChildProcess | null = null;

  public constructor(
    private readonly workspaceRoot: string | null,
    private readonly allowedRoots: readonly string[],
    private readonly log: LogFn,
    private readonly run: CommandRunner = spawnRunner,
    /** The project whose Mathlib can be shared (`mathlib-demo`). */
    private readonly shareSource: () => string | null = () => null,
  ) {}

  public getStatus(): ProjectCreationStatus {
    return {
      workspaceRoot: this.workspaceRoot,
      freeBytes: this.freeBytes(),
      mathlibProjectBytes: MATHLIB_PROJECT_BYTES,
      mathlibDownloadBytes: MATHLIB_DOWNLOAD_BYTES,
      share: readSharedMathlib(this.shareSource()).info,
      busy: this.busy,
      name: this.name,
      mathlib: this.mathlib,
      step: this.step,
      steps: this.steps,
      lastOutput: this.lastOutput,
      createdPath: this.createdPath,
      folderExists: Boolean(
        this.workspaceRoot && this.name && fs.existsSync(path.join(this.workspaceRoot, this.name)),
      ),
      error: this.error,
      errorCode: this.errorCode,
      cancelled: this.cancelled,
    };
  }

  private freeBytes(): number | null {
    if (!this.workspaceRoot) return null;
    try {
      let dir = this.workspaceRoot;
      while (!fs.existsSync(dir) && path.dirname(dir) !== dir) dir = path.dirname(dir);
      const stats = fs.statfsSync(dir);
      return stats.bavail * stats.bsize;
    } catch {
      return null;
    }
  }

  /** Checks the request, then starts the job in the background. */
  public start(name: string, mathlib: MathlibMode): ProjectCreationStatus {
    if (mathlib !== 'download' && mathlib !== 'share' && mathlib !== 'none') {
      throw new ProjectCreationError(
        'mathlib must be download, share or none.',
        'INVALID_INPUT',
        400,
      );
    }
    if (this.busy) {
      throw new ProjectCreationError(
        'A project is already being created.',
        'PROJECT_CREATION_BUSY',
        409,
      );
    }
    if (!this.workspaceRoot) {
      throw new ProjectCreationError(
        'No user workspace is configured (LEAN_WORKSPACE_ROOT).',
        'NO_WORKSPACE_ROOT',
        400,
      );
    }
    const root = path.resolve(this.workspaceRoot);
    const allowed = this.allowedRoots.some((candidate) => {
      const resolved = path.resolve(candidate);
      return root === resolved || root.startsWith(resolved + path.sep);
    });
    if (!allowed) {
      throw new ProjectCreationError(
        'The workspace is not inside the allowed roots.',
        'WORKSPACE_ROOT_NOT_ALLOWED',
        403,
      );
    }
    if (typeof name !== 'string' || !NEW_PROJECT_NAME.test(name)) {
      throw new ProjectCreationError(
        'The project name must start with a letter and use letters, digits and "_".',
        'INVALID_PROJECT_NAME',
        400,
      );
    }
    const target = path.join(root, name);
    const taken = fs.existsSync(root)
      ? fs.readdirSync(root).some((entry) => entry.toLowerCase() === name.toLowerCase())
      : false;
    if (taken) {
      throw new ProjectCreationError(
        'A folder with this name already exists in the workspace.',
        'PROJECT_EXISTS',
        409,
      );
    }

    const shared = mathlib === 'share' ? readSharedMathlib(this.shareSource()) : null;
    if (shared && !shared.info.available) {
      throw new ProjectCreationError(
        'The Mathlib of mathlib-demo is not installed: prepare it in the Library first.',
        'SHARED_MATHLIB_UNAVAILABLE',
        409,
      );
    }

    fs.mkdirSync(root, { recursive: true });
    this.busy = true;
    this.name = name;
    this.mathlib = mathlib;
    this.steps =
      mathlib === 'download'
        ? ['lake-new', 'cache-get', 'build']
        : mathlib === 'share'
          ? ['share-setup', 'share-check', 'build']
          : ['lake-new'];
    this.step = null;
    this.lastOutput = null;
    this.createdPath = null;
    this.error = null;
    this.errorCode = null;
    this.cancelled = false;
    void this.runJob(root, target, name, mathlib, shared?.packages ?? [], shared?.info ?? null)
      .then(() => {
        if (!this.cancelled) {
          this.createdPath = target;
          this.log('info', `Project '${name}' created in ${target}.`);
        }
      })
      .catch((err: unknown) => {
        if (this.cancelled) return;
        this.error = err instanceof Error ? err.message : String(err);
        this.errorCode = err instanceof JobError ? err.code : null;
        this.log('error', `Project creation failed: ${this.error}`);
      })
      .finally(() => {
        this.busy = false;
        this.step = null;
      });
    return this.getStatus();
  }

  private async runJob(
    root: string,
    target: string,
    name: string,
    mathlib: MathlibMode,
    packages: SharedPackage[],
    share: SharedMathlibInfo | null,
  ): Promise<void> {
    if (mathlib === 'share' && share?.toolchain) {
      this.step = 'share-setup';
      this.writeSharedProject(target, name, packages, share.toolchain);
      // Mathlib's update hook would fetch its cache into the shared folder: skip it.
      const env = { MATHLIB_NO_CACHE_ON_UPDATE: '1' };
      // Before anything is compiled: is the shared Mathlib up to date? `--no-build`
      // only reads, and fails if one of its modules would have to be rebuilt.
      const code = await this.runCommand(
        'share-check',
        ['build', '--no-build', 'Mathlib'],
        target,
        {
          env,
        },
      );
      if (code !== 0) {
        throw new JobError(
          `The Mathlib of mathlib-demo is not up to date (lake build --no-build Mathlib exited with code ${code}): nothing was compiled.`,
          'SHARED_MATHLIB_STALE',
        );
      }
      await this.runStep('build', ['build'], target, { env, onlyModulesOf: name });
      return;
    }
    await this.runStep('lake-new', ['new', name, mathlib === 'download' ? 'math' : 'lib'], root);
    if (mathlib === 'download') {
      await this.runStep('cache-get', ['exe', 'cache', 'get'], target);
      await this.runStep('build', ['build'], target);
    }
  }

  /** Writes the files of a project that shares the packages of `mathlib-demo`. */
  private writeSharedProject(
    target: string,
    name: string,
    packages: SharedPackage[],
    toolchain: string,
  ): void {
    fs.mkdirSync(target);
    const write = (file: string, content: string) =>
      fs.writeFileSync(path.join(target, file), content, { encoding: 'utf8', flag: 'wx' });
    write('lakefile.toml', sharedLakefile(name, target, packages));
    write('lean-toolchain', `${toolchain}\n`);
    write(`${name}.lean`, 'import Mathlib\n\n');
    write('.gitignore', '/.lake\n');
    this.log(
      'info',
      `Project '${name}' written, sharing the Mathlib of ${packages[0]?.dir ?? ''}.`,
    );
  }

  private async runStep(
    step: ProjectCreationStep,
    args: string[],
    cwd: string,
    options: { env?: Record<string, string>; onlyModulesOf?: string } = {},
  ): Promise<void> {
    const code = await this.runCommand(step, args, cwd, options);
    if (code !== 0) {
      throw new Error(
        `lake ${args.join(' ')} exited with code ${code}.${this.lastOutput ? ` ${this.lastOutput}` : ''}`,
      );
    }
  }

  /** Runs one Lake command as a step; resolves with its exit code. */
  private async runCommand(
    step: ProjectCreationStep,
    args: string[],
    cwd: string,
    options: { env?: Record<string, string>; onlyModulesOf?: string } = {},
  ): Promise<number> {
    if (this.cancelled) throw new Error('cancelled');
    this.step = step;
    this.log('info', `Project creation: lake ${args.join(' ')}…`);
    let foreign: string | null = null;
    const code = await this.run(
      'lake',
      args,
      cwd,
      (line) => {
        this.lastOutput = line;
        // A shared package must never be rebuilt from here: it lives in another project.
        const built = options.onlyModulesOf ? BUILT_MODULE.exec(line)?.[1] : undefined;
        if (built && !foreign && built.split('.')[0] !== options.onlyModulesOf) {
          foreign = built;
          this.child?.kill('SIGKILL');
        }
      },
      (child) => {
        this.child = child;
      },
      options.env,
    );
    if (this.cancelled) throw new Error('cancelled');
    if (foreign) {
      throw new JobError(
        `Lake started rebuilding ${foreign}, which belongs to the shared Mathlib: stopped.`,
        'SHARED_MATHLIB_REBUILT',
      );
    }
    return code;
  }

  /** Stops the running job; the folder created so far is left as it is. */
  public cancel(): boolean {
    if (!this.busy) return false;
    this.cancelled = true;
    this.child?.kill('SIGKILL');
    this.child = null;
    this.log('warn', `Project creation of '${this.name}' cancelled.`);
    return true;
  }

  public stop(): void {
    if (this.busy) this.cancel();
  }
}
