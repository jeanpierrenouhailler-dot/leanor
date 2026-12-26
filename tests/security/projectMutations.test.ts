import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalLeanBridgeService } from '@lvl/lean-bridge';
import type { BridgeConfig } from '@lvl/lean-bridge';

/**
 * Project mutations (rename / delete / save) must stay strictly inside the
 * authorized roots, never touch the isolated demo project, and preserve the
 * trust model (renamed projects are untrusted again, saving requires trust).
 */
describe('Lean Bridge project mutations', () => {
  let tmpDir: string;
  let demoDir: string;
  let workspaceRoot: string;
  let service: LocalLeanBridgeService;

  const makeProject = (name: string) => {
    const dir = path.join(workspaceRoot, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'lean-toolchain'), 'leanprover/lean4:v4.14.0\n');
    fs.writeFileSync(path.join(dir, 'lakefile.toml'), 'name = "demo"\n');
    fs.writeFileSync(path.join(dir, 'Main.lean'), 'theorem demo : True := trivial\n');
    return dir;
  };

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-mut-'));
    demoDir = path.join(tmpDir, 'phase0-demo');
    workspaceRoot = path.join(tmpDir, 'workspace');
    fs.mkdirSync(demoDir, { recursive: true });
    fs.mkdirSync(workspaceRoot, { recursive: true });
    fs.writeFileSync(path.join(demoDir, 'lean-toolchain'), 'leanprover/lean4:v4.14.0\n');
    fs.writeFileSync(path.join(demoDir, 'Main.lean'), 'theorem demo : True := trivial\n');

    const config: BridgeConfig = {
      host: '127.0.0.1',
      port: 0,
      allowedRoots: [demoDir, workspaceRoot],
      allowedOrigins: ['http://localhost:3000'],
      maxConcurrentSessions: 1,
      commandTimeoutMs: 2000,
      lspRequestTimeoutMs: 400,
      tokenTtlMs: 5000,
      mathlibWorkspaceRoot: workspaceRoot,
    };
    service = new LocalLeanBridgeService({ config, demoProjectPath: demoDir });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('lists the isolated demo project and every workspace Lean project', async () => {
    makeProject('alpha');
    makeProject('beta');
    fs.mkdirSync(path.join(workspaceRoot, 'not-a-project'));
    fs.writeFileSync(path.join(workspaceRoot, 'not-a-project', 'readme.md'), 'x');

    const projects = await service.listAvailableProjects();
    const names = projects.map((p) => p.name).sort();
    expect(names).toContain('phase0-demo');
    expect(names).toContain('alpha');
    expect(names).toContain('beta');
    expect(names).not.toContain('not-a-project');
  });

  it('discovers Lean projects nested inside workspace subdirectories while skipping .lake and build trees', async () => {
    const nested = makeProject(path.join('courses', 'week1', 'nested-proof'));
    // Simulated dependency inside the project's .lake must NOT appear as a separate project
    const lakePkg = path.join(nested, '.lake', 'packages', 'mathlib');
    fs.mkdirSync(lakePkg, { recursive: true });
    fs.writeFileSync(path.join(lakePkg, 'lakefile.toml'), 'name = "mathlib"\n');
    // Ignored directory at workspace level
    const ignored = path.join(workspaceRoot, 'node_modules', 'fake-lean');
    fs.mkdirSync(ignored, { recursive: true });
    fs.writeFileSync(path.join(ignored, 'lakefile.toml'), 'name = "fake"\n');

    const projects = await service.listAvailableProjects();
    const names = projects.map((p) => p.name);
    expect(names).toContain('nested-proof');
    expect(names).not.toContain('mathlib');
    expect(names).not.toContain('fake-lean');
  });

  it('renames a workspace project and resets its trust to untrusted', async () => {
    const dir = makeProject('renamable');
    const trusted = await service.trustProject(dir);
    expect(trusted.trustStatus).toBe('trusted-user');

    const renamed = await service.renameProject(dir, 'renamed-project');
    expect(renamed.name).toBe('renamed-project');
    expect(renamed.trustStatus).toBe('untrusted');
    expect(fs.existsSync(path.join(workspaceRoot, 'renamed-project', 'Main.lean'))).toBe(true);
    expect(fs.existsSync(dir)).toBe(false);

    const projects = await service.listAvailableProjects();
    expect(projects.map((p) => p.name)).toContain('renamed-project');
    expect(projects.map((p) => p.name)).not.toContain('renamable');
  });

  it('refuses to rename the isolated demo project, invalid names, or onto an existing project', async () => {
    await expect(service.renameProject(demoDir, 'evil')).rejects.toMatchObject({
      code: 'DEMO_PROJECT_PROTECTED',
    });
    const dir = makeProject('valid-name');
    await expect(service.renameProject(dir, '../escape')).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    await expect(service.renameProject(dir, '..')).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    makeProject('taken');
    await expect(service.renameProject(dir, 'taken')).rejects.toMatchObject({
      code: 'TARGET_EXISTS',
    });
  });

  it('deletes a workspace project permanently and revokes its trust', async () => {
    const dir = makeProject('deletable');
    await service.trustProject(dir);

    const result = await service.deleteProject(dir);
    expect(result.deleted).toBe(true);
    expect(result.name).toBe('deletable');
    expect(fs.existsSync(dir)).toBe(false);
    await expect(service.inspectProject(dir)).rejects.toThrow();
  });

  it('refuses to delete the isolated demo project', async () => {
    await expect(service.deleteProject(demoDir)).rejects.toMatchObject({
      code: 'DEMO_PROJECT_PROTECTED',
    });
  });

  it('saves a file only in a trusted user project, never in the demo, never via traversal', async () => {
    const dir = makeProject('savable');
    await expect(service.saveProjectFile(dir, 'Main.lean', 'x')).rejects.toMatchObject({
      code: 'PROJECT_NOT_TRUSTED',
    });

    await service.trustProject(dir);
    const saved = await service.saveProjectFile(
      dir,
      'Main.lean',
      'theorem saved : True := trivial\n',
    );
    expect(saved.content).toBe('theorem saved : True := trivial\n');
    expect(fs.readFileSync(path.join(dir, 'Main.lean'), 'utf8')).toBe(
      'theorem saved : True := trivial\n',
    );

    await expect(service.saveProjectFile(dir, '../outside.lean', 'x')).rejects.toThrow();
    await expect(service.saveProjectFile(demoDir, 'Main.lean', 'x')).rejects.toMatchObject({
      code: 'DEMO_PROJECT_PROTECTED',
    });
  });

  it('creates a new Lean file only in a trusted user project, never over an existing file', async () => {
    const dir = makeProject('creatable');
    await expect(service.createProjectFile(dir, 'Notes.lean')).rejects.toMatchObject({
      code: 'PROJECT_NOT_TRUSTED',
    });
    await expect(service.createProjectFile(demoDir, 'Notes.lean')).rejects.toMatchObject({
      code: 'DEMO_PROJECT_PROTECTED',
    });

    await service.trustProject(dir);
    const created = await service.createProjectFile(dir, 'Notes.lean');
    expect(created.relativePath).toBe('Notes.lean');
    expect(fs.readFileSync(path.join(dir, 'Notes.lean'), 'utf8')).toBe('');

    // Never overwrites, whatever is there.
    await expect(service.createProjectFile(dir, 'Main.lean')).rejects.toMatchObject({
      code: 'FILE_EXISTS',
    });
    expect(fs.readFileSync(path.join(dir, 'Main.lean'), 'utf8')).toBe(
      'theorem demo : True := trivial\n',
    );

    // Only Lean module paths, in a folder that already exists.
    for (const bad of [
      '../x.lean',
      '.hidden.lean',
      'a b.lean',
      'x.txt',
      'Dir/.lake.lean',
      '1x.lean',
    ]) {
      await expect(service.createProjectFile(dir, bad)).rejects.toMatchObject({
        code: 'INVALID_FILE_NAME',
      });
    }
    await expect(service.createProjectFile(dir, 'Missing/New.lean')).rejects.toMatchObject({
      code: 'FOLDER_NOT_FOUND',
    });
    fs.mkdirSync(path.join(dir, 'Sub'));
    await service.createProjectFile(dir, 'Sub/New.lean');
    expect(fs.existsSync(path.join(dir, 'Sub', 'New.lean'))).toBe(true);

    // A folder that links outside the project is refused.
    const outside = path.join(tmpDir, 'outside-dir');
    fs.mkdirSync(outside);
    fs.symlinkSync(outside, path.join(dir, 'Link'));
    await expect(service.createProjectFile(dir, 'Link/Escape.lean')).rejects.toThrow();
    expect(fs.readdirSync(outside)).toEqual([]);
  });

  it('starts a new file with import Mathlib when the project depends on Mathlib', async () => {
    const dir = makeProject('with-mathlib');
    fs.writeFileSync(
      path.join(dir, 'lakefile.toml'),
      'name = "m"\n[[require]]\nname = "mathlib"\ngit = "x"\n',
    );
    await service.trustProject(dir);
    await service.createProjectFile(dir, 'Uses.lean');
    expect(fs.readFileSync(path.join(dir, 'Uses.lean'), 'utf8')).toBe('import Mathlib\n\n');
  });

  it('forbids deleting or renaming a workspace root and rejects hidden/symlink/oversized file saves', async () => {
    await expect(service.deleteProject(workspaceRoot)).rejects.toMatchObject({
      code: 'WORKSPACE_ROOT_PROTECTED',
    });
    await expect(service.renameProject(workspaceRoot, 'renamed-root')).rejects.toMatchObject({
      code: 'WORKSPACE_ROOT_PROTECTED',
    });

    const dir = makeProject('hardened-save');
    await service.trustProject(dir);

    await expect(service.saveProjectFile(dir, '.git/config', 'evil')).rejects.toMatchObject({
      code: 'FORBIDDEN_FILE_PATH',
    });
    await expect(
      service.saveProjectFile(dir, '.lake/build/Main.lean', 'evil'),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN_FILE_PATH',
    });

    const outsideTarget = path.join(tmpDir, 'outside-target.lean');
    fs.writeFileSync(outsideTarget, '-- outside\n');
    fs.mkdirSync(path.join(dir, 'links'), { recursive: true });
    fs.symlinkSync(outsideTarget, path.join(dir, 'links', 'sym.lean'));
    await expect(service.saveProjectFile(dir, 'links/sym.lean', 'evil')).rejects.toThrow();

    const oversizedContent = 'a'.repeat(1024 * 1024 + 1);
    await expect(service.saveProjectFile(dir, 'Main.lean', oversizedContent)).rejects.toMatchObject(
      {
        code: 'FILE_TOO_LARGE',
      },
    );
  });
});
