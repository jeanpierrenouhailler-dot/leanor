import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectCreator, type CommandRunner } from '../../services/lean-bridge/src/projectCreation';

/** Waits until the background job is over. */
async function settled(creator: ProjectCreator): Promise<void> {
  for (let i = 0; i < 200 && creator.getStatus().busy; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

describe('ProjectCreator (lake new in the user workspace)', () => {
  let tmp: string;
  let root: string;
  let calls: Array<{ args: string[]; cwd: string }>;
  const log = () => undefined;

  /** A fake Lake: `lake new` makes the folder, other commands succeed. */
  const fakeLake =
    (failOn?: string): CommandRunner =>
    async (_command, args, cwd, onOutput) => {
      calls.push({ args, cwd });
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
    const started = creator.start('MesPreuves', true);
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
    creator.start('Seul', false);
    await settled(creator);
    expect(calls.map((call) => call.args)).toEqual([['new', 'Seul', 'lib']]);
  });

  it('refuses bad names, existing folders and a second job', async () => {
    const creator = new ProjectCreator(root, [root], log, fakeLake());
    for (const bad of ['', '1abc', 'a-b', '../x', 'a b', 'x'.repeat(41)]) {
      expect(() => creator.start(bad, false)).toThrow(
        expect.objectContaining({ code: 'INVALID_PROJECT_NAME' }),
      );
    }
    fs.mkdirSync(path.join(root, 'Existing'));
    expect(() => creator.start('existing', false)).toThrow(
      expect.objectContaining({ code: 'PROJECT_EXISTS' }),
    );
    creator.start('First', true);
    expect(() => creator.start('Second', true)).toThrow(
      expect.objectContaining({ code: 'PROJECT_CREATION_BUSY' }),
    );
    await settled(creator);
    expect(calls).toHaveLength(3);
  });

  it('refuses a workspace outside the allowed roots, or none', () => {
    expect(() =>
      new ProjectCreator(root, [path.join(tmp, 'other')], log).start('A', false),
    ).toThrow(expect.objectContaining({ code: 'WORKSPACE_ROOT_NOT_ALLOWED' }));
    expect(() => new ProjectCreator(null, [root], log).start('A', false)).toThrow(
      expect.objectContaining({ code: 'NO_WORKSPACE_ROOT' }),
    );
  });

  it('reports a failed step with what Lake said, and stops there', async () => {
    const creator = new ProjectCreator(root, [root], log, fakeLake('exe cache get'));
    creator.start('Broken', true);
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
    creator.start('Long', true);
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
});
