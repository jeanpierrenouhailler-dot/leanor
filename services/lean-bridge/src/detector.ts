import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  LeanEnvironment,
  Project,
  ProjectFileEntry,
  ToolBinaryStatus,
} from '@lvl/proof-model';
import { assertSafeProcessArgs, resolveSafePath } from './security';

interface CommandProbeResult {
  found: boolean;
  resolvedPath: string | null;
  stdout: string;
  exitCode: number | null;
}

function getCandidateBinaryPaths(binaryName: string): string[] {
  const candidates: string[] = [];
  const elanBin = path.join(os.homedir(), '.elan', 'bin', binaryName);
  if (fs.existsSync(elanBin)) {
    candidates.push(elanBin);
  }
  const elanWinBin = `${elanBin}.exe`;
  if (process.platform === 'win32' && fs.existsSync(elanWinBin)) {
    candidates.push(elanWinBin);
  }
  candidates.push(binaryName);
  return candidates;
}

/**
 * Real binaries of every installed elan toolchain. The `~/.elan/bin` shims are
 * elan proxies: when the resolved toolchain (e.g. `stable`) is not installed
 * locally they start a download and block far beyond the probe timeout, making
 * an installed Lean setup look missing. Toolchain binaries never download.
 */
function getInstalledToolchainBinaries(binaryName: string): string[] {
  const toolchainsDir = path.join(os.homedir(), '.elan', 'toolchains');
  try {
    return fs
      .readdirSync(toolchainsDir)
      .map((toolchain) => path.join(toolchainsDir, toolchain, 'bin', binaryName))
      .filter((binaryPath) => {
        try {
          return fs.statSync(binaryPath).isFile();
        } catch {
          return false;
        }
      })
      .sort((a, b) => {
        try {
          return fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs;
        } catch {
          return 0;
        }
      });
  } catch {
    return [];
  }
}

export async function probeBinaryVersion(
  binaryName: string,
  args: string[] = ['--version'],
  timeoutMs = 4000,
): Promise<ToolBinaryStatus> {
  assertSafeProcessArgs(args);
  const candidates = [
    ...getCandidateBinaryPaths(binaryName),
    ...getInstalledToolchainBinaries(binaryName),
  ];

  for (const executable of candidates) {
    const result = await runSafeCommand(executable, args, timeoutMs);
    if (result.found && result.exitCode === 0) {
      const firstLine = result.stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.length > 0);
      return {
        installed: true,
        path: result.resolvedPath,
        version: firstLine ?? 'detected (version output empty)',
      };
    }
  }

  return {
    installed: false,
    path: null,
    version: null,
  };
}

function runSafeCommand(
  executable: string,
  args: string[],
  timeoutMs: number,
  cwd?: string,
): Promise<CommandProbeResult> {
  return new Promise((resolve) => {
    let settled = false;
    let stdout = '';

    try {
      const child = spawn(executable, args, {
        cwd,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          child.kill('SIGKILL');
          resolve({ found: false, resolvedPath: null, stdout: '', exitCode: null });
        }
      }, timeoutMs);

      child.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
      });

      child.on('error', () => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve({ found: false, resolvedPath: null, stdout: '', exitCode: null });
        }
      });

      child.on('close', (code) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve({
            found: true,
            resolvedPath: executable,
            stdout: stdout.trim(),
            exitCode: code,
          });
        }
      });
    } catch {
      if (!settled) {
        settled = true;
        resolve({ found: false, resolvedPath: null, stdout: '', exitCode: null });
      }
    }
  });
}

/**
 * Version of the Lean a project runs, asked with the command of its session: the
 * toolchain of the project may differ from the default one of the machine.
 */
export async function probeProjectLeanVersion(
  executable: string,
  leanArgs: string[],
  projectRoot: string,
  timeoutMs = 4000,
): Promise<string | null> {
  const args = [...leanArgs, '--version'];
  assertSafeProcessArgs(args);
  const result = await runSafeCommand(executable, args, timeoutMs, projectRoot);
  if (!result.found || result.exitCode !== 0) return null;
  // Lake and elan may print their own lines before the answer of Lean.
  const lines = result.stdout.split(/\r?\n/).map((line) => line.trim());
  return lines.find((line) => line.startsWith('Lean (version ')) ?? null;
}

export async function detectLeanEnvironment(timeoutMs = 4000): Promise<LeanEnvironment> {
  const [elan, lean, lake] = await Promise.all([
    probeBinaryVersion('elan', ['--version'], timeoutMs),
    probeBinaryVersion('lean', ['--version'], timeoutMs),
    probeBinaryVersion('lake', ['--version'], timeoutMs),
  ]);

  const notes: string[] = [];
  if (!elan.installed) {
    notes.push('elan binary not found in PATH or ~/.elan/bin.');
  }
  if (!lean.installed) {
    notes.push('lean binary not found; formal proof checking is unavailable.');
  }
  if (!lake.installed) {
    notes.push('lake build tool not found; multi-file Lake package environments unavailable.');
  }

  return {
    osPlatform: os.platform(),
    osRelease: os.release(),
    elan,
    lean,
    lake,
    readyForFormalVerification: lean.installed,
    checkedAt: new Date().toISOString(),
    origin: lean.installed ? 'lean-cli' : 'app-derived',
    notes,
  };
}

/**
 * Inspects a Lean 4 project directory strictly in read-only mode.
 * Never alters or creates files in the target project.
 */
export function inspectLeanProject(
  projectPath: string,
  allowedRoots: string[],
  isIsolatedDemo = false,
): Project {
  const safeRoot = resolveSafePath(projectPath, allowedRoots);
  if (!fs.existsSync(safeRoot) || !fs.statSync(safeRoot).isDirectory()) {
    throw new Error(`Project directory does not exist: ${path.basename(safeRoot)}`);
  }

  const toolchainPath = path.join(safeRoot, 'lean-toolchain');
  const leanToolchain = fs.existsSync(toolchainPath)
    ? fs.readFileSync(toolchainPath, 'utf8').trim()
    : null;

  const hasToml = fs.existsSync(path.join(safeRoot, 'lakefile.toml'));
  const hasLeanLakefile = fs.existsSync(path.join(safeRoot, 'lakefile.lean'));
  const lakefileKind: Project['lakefileKind'] = hasToml
    ? 'toml'
    : hasLeanLakefile
      ? 'lean'
      : 'none';

  const { hasMathlib, mathlibVersion } = detectMathlibDependency(safeRoot);
  const files = collectLeanFiles(safeRoot, safeRoot);

  return {
    id: `proj-${Buffer.from(safeRoot).toString('base64url').slice(0, 16)}`,
    name: path.basename(safeRoot),
    rootPath: safeRoot,
    isIsolatedDemo,
    readOnly: !isIsolatedDemo,
    trustStatus: isIsolatedDemo ? 'trusted-demo' : 'untrusted',
    leanToolchain,
    lakefileKind,
    hasMathlib,
    mathlibVersion,
    files,
    status: 'open',
    origin: 'app-derived',
    inspectedAt: new Date().toISOString(),
  };
}

function detectMathlibDependency(projectRoot: string): {
  hasMathlib: boolean;
  mathlibVersion: string | null;
} {
  const manifestPath = path.join(projectRoot, 'lake-manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
        packages?: Array<{ name?: string; rev?: string }>;
      };
      const mathlibPkg = parsed.packages?.find((pkg) => pkg.name === 'mathlib');
      if (mathlibPkg) {
        return { hasMathlib: true, mathlibVersion: mathlibPkg.rev ?? 'manifest-declared' };
      }
    } catch {
      // Ignore malformed manifest; do not mutate user files
    }
  }

  for (const lakefile of ['lakefile.toml', 'lakefile.lean']) {
    const full = path.join(projectRoot, lakefile);
    if (fs.existsSync(full)) {
      const content = fs.readFileSync(full, 'utf8');
      if (/\bmathlib\b/i.test(content)) {
        return { hasMathlib: true, mathlibVersion: 'declared-in-lakefile' };
      }
    }
  }

  return { hasMathlib: false, mathlibVersion: null };
}

/**
 * Lean sources now on disk, without the Lake configuration. Looks deeper than the
 * file list of a project, so that no file of the project passes for a library.
 */
export function listLeanSources(projectRoot: string): string[] {
  return collectLeanFiles(projectRoot, projectRoot, 0, 12)
    .filter((file) => file.extension === '.lean' && file.relativePath !== 'lakefile.lean')
    .map((file) => file.relativePath);
}

function collectLeanFiles(
  rootDir: string,
  currentDir: string,
  depth = 0,
  maxDepth = 4,
): ProjectFileEntry[] {
  if (depth > maxDepth) {
    return [];
  }
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  const results: ProjectFileEntry[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === '.lake' || entry.name === 'build') {
      continue;
    }
    const absPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectLeanFiles(rootDir, absPath, depth + 1, maxDepth));
    } else if (
      entry.isFile() &&
      (entry.name.endsWith('.lean') ||
        entry.name === 'lean-toolchain' ||
        entry.name === 'lakefile.toml')
    ) {
      const stat = fs.statSync(absPath);
      const rel = path.relative(rootDir, absPath).split(path.sep).join('/');
      results.push({
        relativePath: rel,
        name: entry.name,
        extension: path.extname(entry.name),
        sizeBytes: stat.size,
      });
    }
  }

  return results.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}
