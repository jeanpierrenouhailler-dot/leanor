import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { withElanPath } from './mathlib';

/** A new project's name: a folder and a Lean package name at once. */
export const NEW_PROJECT_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;

/** Measured on `mathlib-demo` (Mathlib, its packages and its compiled cache), 26 December 2026. */
export const MATHLIB_PROJECT_BYTES = 8.1 * 1024 ** 3;

export type ProjectCreationStep = 'lake-new' | 'cache-get' | 'build';

export interface ProjectCreationStatus {
  /** Where new projects go; null when the bridge has no user workspace. */
  workspaceRoot: string | null;
  /** Free space on the disk of the workspace, in bytes; null when unknown. */
  freeBytes: number | null;
  /** Measured size of a project with Mathlib, in bytes. */
  mathlibProjectBytes: number;
  busy: boolean;
  name: string | null;
  withMathlib: boolean;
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
) => Promise<number>;

type LogFn = (level: 'info' | 'warn' | 'error', message: string) => void;

const STEP_TIMEOUT_MS = 2 * 60 * 60_000;

const spawnRunner: CommandRunner = (command, args, cwd, onOutput, onChild) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: withElanPath(),
    });
    onChild(child);
    const timer = setTimeout(() => child.kill('SIGKILL'), STEP_TIMEOUT_MS);
    const forward = (chunk: Buffer) => {
      const lines = chunk
        .toString('utf8')
        .split('\n')
        .map((line) => line.trim());
      const last = lines.filter(Boolean).at(-1);
      if (last) onOutput(last.slice(0, 300));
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

/**
 * Creates a new Lean project in the user workspace with `lake new <name> math`
 * (Mathlib, downloaded with its compiled cache) or `lake new <name> lib`
 * (nothing downloaded). One job at a time; it never touches an existing folder.
 */
export class ProjectCreator {
  private busy = false;
  private name: string | null = null;
  private withMathlib = false;
  private step: ProjectCreationStep | null = null;
  private steps: ProjectCreationStep[] = [];
  private lastOutput: string | null = null;
  private createdPath: string | null = null;
  private error: string | null = null;
  private cancelled = false;
  private child: ChildProcess | null = null;

  public constructor(
    private readonly workspaceRoot: string | null,
    private readonly allowedRoots: readonly string[],
    private readonly log: LogFn,
    private readonly run: CommandRunner = spawnRunner,
  ) {}

  public getStatus(): ProjectCreationStatus {
    return {
      workspaceRoot: this.workspaceRoot,
      freeBytes: this.freeBytes(),
      mathlibProjectBytes: MATHLIB_PROJECT_BYTES,
      busy: this.busy,
      name: this.name,
      withMathlib: this.withMathlib,
      step: this.step,
      steps: this.steps,
      lastOutput: this.lastOutput,
      createdPath: this.createdPath,
      folderExists: Boolean(
        this.workspaceRoot && this.name && fs.existsSync(path.join(this.workspaceRoot, this.name)),
      ),
      error: this.error,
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
  public start(name: string, withMathlib: boolean): ProjectCreationStatus {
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

    fs.mkdirSync(root, { recursive: true });
    this.busy = true;
    this.name = name;
    this.withMathlib = withMathlib;
    this.steps = withMathlib ? ['lake-new', 'cache-get', 'build'] : ['lake-new'];
    this.step = null;
    this.lastOutput = null;
    this.createdPath = null;
    this.error = null;
    this.cancelled = false;
    void this.runJob(root, target, name, withMathlib)
      .then(() => {
        if (!this.cancelled) {
          this.createdPath = target;
          this.log('info', `Project '${name}' created in ${target}.`);
        }
      })
      .catch((err: unknown) => {
        if (this.cancelled) return;
        this.error = err instanceof Error ? err.message : String(err);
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
    withMathlib: boolean,
  ): Promise<void> {
    await this.runStep('lake-new', ['new', name, withMathlib ? 'math' : 'lib'], root);
    if (withMathlib) {
      await this.runStep('cache-get', ['exe', 'cache', 'get'], target);
      await this.runStep('build', ['build'], target);
    }
  }

  private async runStep(step: ProjectCreationStep, args: string[], cwd: string): Promise<void> {
    if (this.cancelled) throw new Error('cancelled');
    this.step = step;
    this.log('info', `Project creation: lake ${args.join(' ')}…`);
    const code = await this.run(
      'lake',
      args,
      cwd,
      (line) => {
        this.lastOutput = line;
      },
      (child) => {
        this.child = child;
      },
    );
    if (this.cancelled) throw new Error('cancelled');
    if (code !== 0) {
      throw new Error(
        `lake ${args.join(' ')} exited with code ${code}.${this.lastOutput ? ` ${this.lastOutput}` : ''}`,
      );
    }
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
