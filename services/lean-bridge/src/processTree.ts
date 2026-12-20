import { spawn, type ChildProcess } from 'node:child_process';

/**
 * `lake env lean --server` is a chain of processes: signalling the direct child
 * only ends `lake` and leaves Lean running. The child therefore leads its own
 * process group (`detached`), which is signalled as a whole. Windows has no such
 * group: `taskkill /T` walks the tree, and only while the direct child is alive.
 */
export const OWN_PROCESS_GROUP = process.platform !== 'win32';

export function killProcessTree(child: ChildProcess, signal: NodeJS.Signals): boolean {
  if (child.pid === undefined) {
    return false;
  }
  if (!OWN_PROCESS_GROUP) {
    if (child.exitCode !== null || child.signalCode !== null) {
      return false;
    }
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      shell: false,
      stdio: 'ignore',
      windowsHide: true,
    }).on('error', () => child.kill(signal));
    return true;
  }
  try {
    return process.kill(-child.pid, signal);
  } catch {
    return false; // The whole group is already gone.
  }
}

/** True while the child, or any process it left in its group, is running. */
export function isProcessTreeRunning(child: ChildProcess): boolean {
  if (child.pid === undefined) {
    return false;
  }
  if (!OWN_PROCESS_GROUP) {
    return child.exitCode === null && child.signalCode === null;
  }
  try {
    return process.kill(-child.pid, 0);
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}
