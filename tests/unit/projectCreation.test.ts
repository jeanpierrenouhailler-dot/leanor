import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ProjectCreator,
  readSharedMathlib,
  type CommandRunner,
} from '../../services/lean-bridge/src/projectCreation';

/** Waits until the background job is over. */
async function settled(creator: ProjectCreator): Promise<void> {
  for (let i = 0; i < 200 && creator.getStatus().busy; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

describe('ProjectCreator (lake new in the user workspace)', () => {
  let tmp: string;
  let root: string;
  let calls: Array<{ args: string[]; cwd: string; env?: Record<string, string> }>;
  const log = () => undefined;

  /** A fake Lake: `lake new` makes the folder, other commands succeed. */
  const fakeLake =
    (failOn?: string): CommandRunner =>
    async (_command, args, cwd, onOutput, _onChild, env) => {
      calls.push(env ? { args, cwd, env } : { args, cwd });
      if (args[0] === 'new') fs.mkdirSync(path.join(cwd, args[1] as string));
      onOutput(`ran ${args.join(' ')}`);
      return failOn && args.join(' ') === failOn ? 1 : 0;
    };

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-create-'));
    root = path.join(tmp, 'workspace');
    fs.mkdirSync(root);
    calls = [];
  });

  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('runs lake new math, then fetches the compiled Mathlib and builds', async () => {
    const creator = new ProjectCreator(root, [root], log, fakeLake());
    const started = creator.start('MesPreuves', 'download');
    expect(started.busy).toBe(true);
    expect(started.steps).toEqual(['lake-new', 'cache-get', 'build']);
    await settled(creator);
    expect(calls).toEqual([
      { args: ['new', 'MesPreuves', 'math'], cwd: root },
      { args: ['exe', 'cache', 'get'], cwd: path.join(root, 'MesPreuves') },
      { args: ['build'], cwd: path.join(root, 'MesPreuves') },
    ]);
    expect(creator.getStatus()).toMatchObject({
      busy: false,
      createdPath: path.join(root, 'MesPreuves'),
      error: null,
      folderExists: true,
    });
  });

  it('downloads nothing without Mathlib', async () => {
    const creator = new ProjectCreator(root, [root], log, fakeLake());
    creator.start('Seul', 'none');
    await settled(creator);
    expect(calls.map((call) => call.args)).toEqual([['new', 'Seul', 'lib']]);
  });

  it('refuses bad names, existing folders and a second job', async () => {
    const creator = new ProjectCreator(root, [root], log, fakeLake());
    for (const bad of ['', '1abc', 'a-b', '../x', 'a b', 'x'.repeat(41)]) {
      expect(() => creator.start(bad, 'none')).toThrow(
        expect.objectContaining({ code: 'INVALID_PROJECT_NAME' }),
      );
    }
    fs.mkdirSync(path.join(root, 'Existing'));
    expect(() => creator.start('existing', 'none')).toThrow(
      expect.objectContaining({ code: 'PROJECT_EXISTS' }),
    );
    creator.start('First', 'download');
    expect(() => creator.start('Second', 'download')).toThrow(
      expect.objectContaining({ code: 'PROJECT_CREATION_BUSY' }),
    );
    await settled(creator);
    expect(calls).toHaveLength(3);
  });

  it('refuses a workspace outside the allowed roots, or none', () => {
    expect(() =>
      new ProjectCreator(root, [path.join(tmp, 'other')], log).start('A', 'none'),
    ).toThrow(expect.objectContaining({ code: 'WORKSPACE_ROOT_NOT_ALLOWED' }));
    expect(() => new ProjectCreator(null, [root], log).start('A', 'none')).toThrow(
      expect.objectContaining({ code: 'NO_WORKSPACE_ROOT' }),
    );
  });

  it('reports a failed step with what Lake said, and stops there', async () => {
    const creator = new ProjectCreator(root, [root], log, fakeLake('exe cache get'));
    creator.start('Broken', 'download');
    await settled(creator);
    const status = creator.getStatus();
    expect(status.createdPath).toBeNull();
    expect(status.error).toContain('lake exe cache get exited with code 1');
    expect(status.folderExists).toBe(true);
    expect(calls.map((call) => call.args[0])).toEqual(['new', 'exe']);
  });

  it('can be stopped, without claiming the project was created', async () => {
    let release: (code: number) => void = () => undefined;
    const slow: CommandRunner = (_command, args, cwd) => {
      calls.push({ args, cwd });
      return new Promise((resolve) => {
        release = resolve;
      });
    };
    const creator = new ProjectCreator(root, [root], log, slow);
    creator.start('Long', 'download');
    expect(creator.cancel()).toBe(true);
    release(137);
    await settled(creator);
    expect(creator.getStatus()).toMatchObject({
      busy: false,
      cancelled: true,
      createdPath: null,
      error: null,
    });
    expect(calls).toHaveLength(1);
    expect(creator.cancel()).toBe(false);
  });

  it('tells the free space of the workspace disk and the measured Mathlib size', () => {
    const status = new ProjectCreator(root, [root], log).getStatus();
    expect(status.freeBytes).toBeGreaterThan(0);
    expect(status.mathlibProjectBytes).toBeGreaterThan(8 * 1024 ** 3);
  });

  describe('sharing the Mathlib of mathlib-demo', () => {
    /** A mathlib-demo with a built Mathlib and one more package, as Lake leaves it. */
    const makeDemo = (built = true) => {
      const demo = path.join(root, 'mathlib-demo');
      const packages = path.join(demo, '.lake', 'packages');
      fs.mkdirSync(path.join(packages, 'batteries'), { recursive: true });
      fs.mkdirSync(path.join(packages, 'mathlib', '.lake', built ? 'build/lib' : 'other'), {
        recursive: true,
      });
      fs.writeFileSync(path.join(demo, 'lean-toolchain'), 'leanprover/lean4:v4.37.0-rc2\n');
      fs.writeFileSync(
        path.join(demo, 'lake-manifest.json'),
        JSON.stringify({
          version: '1.3.0',
          packagesDir: '.lake/packages',
          packages: [
            { name: 'mathlib', type: 'git', rev: 'dee8aebd1fb1' },
            { name: 'batteries', type: 'git', rev: '7ff8340f517e' },
          ],
        }),
      );
      return demo;
    };

    it('tells whether mathlib-demo can be shared, with its Lean and Mathlib versions', () => {
      expect(readSharedMathlib(path.join(root, 'mathlib-demo')).info.available).toBe(false);
      const demo = makeDemo(false);
      expect(readSharedMathlib(demo).info.available).toBe(false);
      fs.mkdirSync(path.join(demo, '.lake/packages/mathlib/.lake/build/lib'), { recursive: true });
      expect(readSharedMathlib(demo).info).toEqual({
        available: true,
        source: demo,
        toolchain: 'leanprover/lean4:v4.37.0-rc2',
        mathlibRev: 'dee8aebd1fb1',
      });
    });

    it('writes a project that requires the shared packages by path, then builds it without the cache hook', async () => {
      const demo = makeDemo();
      const creator = new ProjectCreator(root, [root], log, fakeLake(), () => demo);
      expect(creator.getStatus().share.available).toBe(true);
      expect(creator.start('Partage', 'share').steps).toEqual([
        'share-setup',
        'share-check',
        'build',
      ]);
      await settled(creator);
      const target = path.join(root, 'Partage');
      const env = { MATHLIB_NO_CACHE_ON_UPDATE: '1' };
      expect(calls).toEqual([
        { args: ['build', '--no-build', 'Mathlib'], cwd: target, env },
        { args: ['build'], cwd: target, env },
      ]);
      const lakefile = fs.readFileSync(path.join(target, 'lakefile.toml'), 'utf8');
      expect(lakefile).toContain(
        'name = "mathlib"\npath = "../mathlib-demo/.lake/packages/mathlib"',
      );
      expect(lakefile).toContain(
        'name = "batteries"\npath = "../mathlib-demo/.lake/packages/batteries"',
      );
      expect(lakefile).toContain('[[lean_lib]]\nname = "Partage"');
      expect(fs.readFileSync(path.join(target, 'lean-toolchain'), 'utf8')).toBe(
        'leanprover/lean4:v4.37.0-rc2\n',
      );
      expect(fs.readFileSync(path.join(target, 'Partage.lean'), 'utf8')).toBe('import Mathlib\n\n');
      expect(creator.getStatus()).toMatchObject({
        createdPath: target,
        error: null,
        mathlib: 'share',
      });
    });

    it('refuses to share a Mathlib that is not installed', () => {
      const creator = new ProjectCreator(root, [root], log, fakeLake(), () =>
        path.join(root, 'none'),
      );
      expect(() => creator.start('Partage', 'share')).toThrow(
        expect.objectContaining({ code: 'SHARED_MATHLIB_UNAVAILABLE' }),
      );
      expect(fs.existsSync(path.join(root, 'Partage'))).toBe(false);
    });

    it('stops as soon as Lake starts rebuilding a shared module', async () => {
      const demo = makeDemo();
      let killed = false;
      const rebuilding: CommandRunner = async (_command, args, cwd, onOutput, onChild) => {
        calls.push({ args, cwd });
        if (args.includes('--no-build')) return 0;
        onChild({ kill: () => (killed = true) } as never);
        onOutput('✔ [18431/18433] Built Partage (2.7s)');
        onOutput('✔ [3/18433] Built Mathlib.Logic.Basic (1.2s)');
        return 137;
      };
      const creator = new ProjectCreator(root, [root], log, rebuilding, () => demo);
      creator.start('Partage', 'share');
      await settled(creator);
      expect(killed).toBe(true);
      expect(creator.getStatus().createdPath).toBeNull();
      expect(creator.getStatus()).toMatchObject({ errorCode: 'SHARED_MATHLIB_REBUILT' });
      expect(creator.getStatus().error).toContain('Lake started rebuilding Mathlib.Logic.Basic');
    });

    it('compiles nothing when the shared Mathlib is not up to date', async () => {
      const demo = makeDemo();
      const stale: CommandRunner = async (_command, args, cwd, onOutput) => {
        calls.push({ args, cwd });
        onOutput('error: target is out-of-date and needs to be rebuilt');
        return 3;
      };
      const creator = new ProjectCreator(root, [root], log, stale, () => demo);
      creator.start('Partage', 'share');
      await settled(creator);
      expect(calls.map((call) => call.args)).toEqual([['build', '--no-build', 'Mathlib']]);
      expect(creator.getStatus()).toMatchObject({
        createdPath: null,
        errorCode: 'SHARED_MATHLIB_STALE',
      });
    });
  });
});
