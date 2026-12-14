import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// probeBinaryVersion resolves the fallback through os.homedir(): mock it to a
// temporary fake HOME so the test never touches the real ~/.elan directory.
vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>();
  const homedir = () => fakeHome;
  const withHome = { ...actual, homedir } as typeof actual & { default?: unknown };
  return {
    ...withHome,
    default: { ...withHome, homedir },
  };
});

import { probeBinaryVersion } from '../../services/lean-bridge/src/detector';

let fakeHome = os.tmpdir();

/**
 * Regression: the elan proxy in ".elan/bin" starts a toolchain download when
 * the resolved default toolchain (e.g. "stable") is not installed, blocking
 * beyond the probe timeout, so an installed Lean setup used to be reported as
 * "not found". The detector must fall back to the real binaries inside the
 * installed toolchain directories.
 */
describe('detector toolchain fallback', () => {
  const cleanups: Array<() => void> = [];
  let savedPath: string | undefined;

  beforeEach(() => {
    // Isolate from the test machine's real PATH: the probe also tries the bare
    // binary name, which would otherwise resolve the system lean.
    savedPath = process.env.PATH;
    process.env.PATH = os.tmpdir();
  });

  afterEach(() => {
    process.env.PATH = savedPath;
    for (const fn of cleanups.splice(0)) {
      fn();
    }
    fakeHome = os.tmpdir();
  });

  it('finds lean via installed toolchains when the elan proxy stalls', () => {
    fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-det-'));
    cleanups.push(() => fs.rmSync(fakeHome, { recursive: true, force: true }));

    // No shim in the fake ".elan/bin" at all: the proxy would be missing or
    // stalled. Only the installed toolchain holds a real binary.
    const toolchainBin = path.join(
      fakeHome,
      '.elan',
      'toolchains',
      'leanprover--lean4---v4.36.0',
      'bin',
    );
    fs.mkdirSync(toolchainBin, { recursive: true });
    const leanPath = path.join(toolchainBin, 'lean');
    fs.writeFileSync(leanPath, '#!/bin/sh\necho "Lean (version 4.36.0, test-fallback)"\n');
    fs.chmodSync(leanPath, 0o755);

    return probeBinaryVersion('lean', ['--version'], 4000).then((status) => {
      expect(status.installed).toBe(true);
      expect(status.version).toContain('4.36.0');
      expect(status.path).toBe(leanPath);
    });
  });

  it('reports not installed when no candidate exists', () => {
    fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-det-'));
    cleanups.push(() => fs.rmSync(fakeHome, { recursive: true, force: true }));

    return probeBinaryVersion('lean', ['--version'], 4000).then((status) => {
      expect(status.installed).toBe(false);
      expect(status.version).toBeNull();
      expect(status.path).toBeNull();
    });
  });
});
