import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detectLeanEnvironment, LocalLeanBridgeService } from '@lvl/lean-bridge';
import type { VerificationResult } from '@lvl/proof-model';
import { LeanLspClient } from '../../services/lean-bridge/src/lspClient';

const REPO = process.cwd();
const env = await detectLeanEnvironment(4000);
const posix = process.platform !== 'win32';

interface ProcessInfo {
  pid: number;
  ppid: number;
  pgid: number;
  args: string;
}

function listProcesses(): ProcessInfo[] {
  return execFileSync('ps', ['-eo', 'pid=,ppid=,pgid=,args='], { encoding: 'utf8' })
    .split('\n')
    .map((line) => /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line))
    .filter((match) => match !== null)
    .map(([, pid, ppid, pgid, args]) => ({
      pid: Number(pid),
      ppid: Number(ppid),
      pgid: Number(pgid),
      args: args!,
    }));
}

/** Every process started, directly or not, by `rootPid`. */
function descendantsOf(rootPid: number): ProcessInfo[] {
  const all = listProcesses();
  const found = all.filter((p) => p.ppid === rootPid);
  for (const parent of found) {
    found.push(...all.filter((p) => p.ppid === parent.pid));
  }
  return found;
}

const survivorsOf = (before: ProcessInfo[]) =>
  listProcesses().filter((p) => before.some((b) => b.pid === p.pid && b.args === p.args));

describe.skipIf(!posix)('Stopping a process that ignores the protocol', () => {
  it('ends the launcher and the process it started', async () => {
    // Like `lake env lean --server`: a launcher, and a child that never stops.
    const child = `process.on('SIGTERM', () => {}); setInterval(() => {}, 1000);`;
    const launcher = `
      require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(child)}], { stdio: 'ignore' });
      process.stdin.once('data', () => {
        const body = JSON.stringify({ jsonrpc: '2.0', id: 1, result: { capabilities: {} } });
        process.stdout.write('Content-Length: ' + body.length + '\\r\\n\\r\\n' + body);
      });
    `.replace(/\n\s*/g, ' ');
    const client = new LeanLspClient({
      projectRoot: os.tmpdir(),
      executable: process.execPath,
      args: ['-e', launcher],
    });
    await client.startAndInitialize();
    const started = [...listProcesses().filter((p) => p.pid === client.pid)];
    started.push(...descendantsOf(client.pid!));
    expect(started).toHaveLength(2);

    await Promise.all([client.shutdown(), client.shutdown()]);
    expect(survivorsOf(started)).toEqual([]);
  });
});

describe.skipIf(!env.lean.installed || !posix)(
  'Process lifecycle with the real Lean 4 server (requires installed lean binary)',
  () => {
    let root: string;
    let project: string;

    beforeAll(() => {
      root = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-lifecycle-'));
      project = path.join(root, 'phase0-demo');
      fs.cpSync(path.join(REPO, 'lean/examples/phase0-demo'), project, {
        recursive: true,
        filter: (source) => path.basename(source) !== '.lake',
      });
    });
    afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

    const createService = () =>
      new LocalLeanBridgeService({
        config: {
          host: '127.0.0.1',
          port: 0,
          allowedRoots: [root],
          allowedOrigins: [],
          maxConcurrentSessions: 2,
          commandTimeoutMs: 5000,
          lspRequestTimeoutMs: 20000,
          tokenTtlMs: 60000,
        },
        demoProjectPath: project,
      });

    const REOPENED = ['Basic', 'ProgressiveExamples', 'ControlledErrors', 'Basic'].map(
      (name) => `Phase0Demo/${name}.lean`,
    );

    it('leaves no Lean process after a file was reopened', async () => {
      const service = createService();
      try {
        const session = await service.startSession(project);
        const versions: number[] = [];
        for (const file of REOPENED) {
          versions.push((await service.openDocument(session.id, file)).document.version);
        }
        expect(versions).toEqual([1, 1, 1, 2]);

        const started = descendantsOf(process.pid).filter((p) => p.args.includes('lean'));
        // One worker per open file: reopening one must not add another.
        expect(started.filter((p) => p.args.includes('--worker'))).toHaveLength(3);
        await service.stopSession(session.id);
        expect(survivorsOf(started)).toEqual([]);
        expect(service.getLogs().some((l) => l.message.includes('(code=0, signal=null)'))).toBe(
          true,
        );
      } finally {
        await service.shutdownAll();
      }
    }, 60_000);

    it('never announces "verified" before Lean finished the exact version', async () => {
      const service = createService();
      const verdicts: VerificationResult[] = [];
      service.on('verification', (event: { verification: VerificationResult }) =>
        verdicts.push(event.verification),
      );
      try {
        const { id } = await service.startSession(project);
        const file = 'Phase0Demo/Basic.lean';
        // The answer comes after 2.5 s at most; Lean needs longer than that. The
        // delays differ because Lean reuses the results of unchanged commands.
        const slow = (claim: string, ms: number) =>
          `#eval IO.sleep ${ms}\n\ntheorem t : ${claim} := by decide\n`;

        const wrong = await service.openDocument(id, file, slow('1 = 2', 4000));
        expect(wrong.diagnostics).toEqual([]);
        expect(wrong.verification.status).toBe('checking');
        await expect.poll(() => verdicts, { timeout: 15_000 }).toHaveLength(1);
        expect(verdicts[0]).toMatchObject({ status: 'failed_in_lean', documentVersion: 1 });

        const right = await service.updateDocument(id, file, slow('1 = 1', 4001), 2);
        expect(right.verification.status).toBe('checking');
        await expect.poll(() => verdicts, { timeout: 15_000 }).toHaveLength(2);
        expect(verdicts[1]).toMatchObject({ status: 'verified_by_lean', documentVersion: 2 });
      } finally {
        await service.shutdownAll();
      }
    }, 60_000);

    describe('bridge started by the desktop application', () => {
      const bundle = () => path.join(root, 'lean-bridge.cjs');

      beforeAll(() => {
        execFileSync(path.join(REPO, 'node_modules/.bin/esbuild'), [
          'services/lean-bridge/src/cli.ts',
          '--bundle',
          '--platform=node',
          '--format=cjs',
          '--tsconfig=tsconfig.json',
          '--log-level=error',
          `--outfile=${bundle()}`,
        ]);
      });

      async function freePort(): Promise<number> {
        const server = net.createServer();
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
        const { port } = server.address() as net.AddressInfo;
        await new Promise((resolve) => server.close(resolve));
        return port;
      }

      const closeStdin = (bridge: ChildProcess) => bridge.stdin!.end();
      const terminate = (bridge: ChildProcess) => bridge.kill('SIGTERM');
      const kill = (bridge: ChildProcess) => bridge.kill('SIGKILL');
      const fromSources = () => ['--import', 'tsx', 'services/lean-bridge/src/cli.ts'];
      const fromBundle = () => [bundle()];

      it.each([
        ['repository mode, window closed', fromSources, closeStdin, 0],
        ['packaged mode, window closed', fromBundle, closeStdin, 0],
        ['packaged mode, SIGTERM', fromBundle, terminate, 0],
        ['packaged mode, bridge killed', fromBundle, kill, null],
      ])(
        'ends the bridge and Lean: %s',
        async (_name, args, stop, expectedCode) => {
          const port = await freePort();
          const bridge = spawn(process.execPath, args(), {
            cwd: REPO,
            env: {
              ...process.env,
              LEAN_BRIDGE_PORT: String(port),
              LEAN_BRIDGE_DEMO_ROOT: root,
              LEAN_BRIDGE_EXIT_WITH_STDIN: '1',
            },
            stdio: ['pipe', 'ignore', 'inherit'],
          });
          const exited = new Promise<number | null>((resolve) => bridge.once('exit', resolve));
          try {
            const url = `http://127.0.0.1:${port}/api/bridge`;
            await expect
              .poll(
                () =>
                  fetch(`${url}/health`).then(
                    (r) => r.ok,
                    () => false,
                  ),
                { timeout: 15_000 },
              )
              .toBe(true);
            const { token } = (await (await fetch(`${url}/bootstrap`)).json()) as { token: string };
            const post = async (route: string, body: unknown) => {
              const res = await fetch(`${url}${route}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(body),
              });
              expect(res.status).toBe(200);
              return (await res.json()) as { session: { id: string } };
            };
            // The page still has its event stream open when the window closes.
            const stream = new WebSocket(`ws://127.0.0.1:${port}/api/bridge/ws?token=${token}`);
            await new Promise((resolve) => stream.addEventListener('open', resolve));
            const { session } = await post('/sessions/start', { projectPath: project });
            for (const relativePath of REOPENED) {
              await post('/documents/open', { sessionId: session.id, relativePath });
            }
            const started = descendantsOf(bridge.pid!);
            expect(started.filter((p) => p.args.includes('--worker'))).toHaveLength(3);

            stop(bridge);
            expect(await exited).toBe(expectedCode);
            await expect.poll(() => survivorsOf(started), { timeout: 5000 }).toEqual([]);
          } finally {
            bridge.kill('SIGKILL');
          }
        },
        60_000,
      );
    });
  },
);
