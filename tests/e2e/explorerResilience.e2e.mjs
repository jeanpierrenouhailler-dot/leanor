/**
 * Validation explorer when things go wrong, with the real Lean server: page
 * reloads, broken and incomplete proofs, typing during an analysis, death of Lean, death and
 * restart of the bridge. Starts and stops the built app itself: run `npm run build`
 * first, and leave port 3000 free.
 *
 *   node tests/e2e/explorerResilience.e2e.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_URL, openApp, pause, step } from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const isUp = () =>
  fetch(`${BASE_URL}/api/bridge/health`).then(
    (res) => res.ok,
    () => false,
  );

async function startServer() {
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: ROOT,
    // Built app: in development, Vite reloads the page when its server restarts.
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100 && !(await isUp()); i += 1) await pause(200);
  assert.ok(await isUp(), 'The app server did not start');
  return child;
}
async function stopServer(child, signal = 'SIGTERM') {
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill(signal);
  await exited;
}

/** Lean processes started by our own server, and by nothing else. */
function leanChildren(pid, pattern = /\blean\b|\blake\b/) {
  const rows = execFileSync('ps', ['-eo', 'pid=,ppid=,args='], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((row) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(row).slice(1));
  const found = [];
  const visit = (parent) =>
    rows
      .filter(([, ppid]) => Number(ppid) === parent)
      .forEach(([child, , args]) => {
        if (pattern.test(args)) found.push(Number(child));
        visit(Number(child));
      });
  visit(pid);
  return found;
}

const leanServers = (pid) => leanChildren(pid, /^lean --server/).length;

async function main() {
  assert.ok(!(await isUp()), 'Port 3000 must be free');
  let server = await startServer();
  const {
    page,
    send,
    evaluate,
    until,
    shot,
    clickButton,
    choose,
    editSource,
    nodes,
    READY,
    hasNode,
  } = await openApp();
  const statusHas = (text) =>
    `document.querySelector('main [role=status]')?.textContent.includes(${JSON.stringify(text)})`;
  const noneValidated = async () =>
    assert.ok(
      (await nodes()).every((n) => !n.includes('Validé')),
      'Nothing may stay validated',
    );

  const connectAndMap = async () => {
    await clickButton('Explorateur');
    await until('demo button', `document.body.innerText.includes('Aucun projet ouvert')`);
    await clickButton('Ouvrir le projet de démonstration');
    await until(
      'Lean can be connected',
      `[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === 'Connecter Lean' && !b.disabled)`,
    );
    await clickButton('Connecter Lean');
    await until('first map', `${READY} && ${hasNode('Validé')}`);
  };

  try {
    await connectAndMap();

    // More reloads than sessions allowed at once.
    for (let reload = 0; reload < 4; reload += 1) {
      await evaluate(`void (window.beforeReload = true)`);
      await send('Page.reload');
      await until(
        'page reloaded',
        `!window.beforeReload && [...document.querySelectorAll('nav button')].length > 0`,
      );
      await connectAndMap();
    }
    await pause(6000);
    assert.equal(leanServers(server.pid), 1, 'Only the session of the current page is left');
    step('reloading the page never blocks the connection nor leaves Lean running');

    await choose(0, 'ControlledErrors');
    await until(
      'map of an unfinished proof',
      `${READY} && ${hasNode('intentional_unsolved_goal')}`,
    );
    assert.ok((await nodes())[0].includes('Erreur'));
    await noneValidated();
    await shot('10-unfinished');
    step('an unfinished proof shows its error and its open goal');

    await choose(0, 'ProgressiveExamples');
    await until('progressive file', `${READY} && ${hasNode('arith_reorder_demo')}`);
    for (const [index, name] of [
      'or_comm_and_demo',
      'quantifiers_demo',
      'zero_add_induction_demo',
    ].entries()) {
      await choose(1, name);
      await until(name, `${READY} && ${hasNode(`${name}. Validé`)}`);
      await shot(`11-progressive-${index}`);
    }
    step('branching, quantifier and induction proofs are mapped');

    // Several edits in a row, faster than Lean answers: only the last text counts.
    await editSource('| zero =>\n    rfl', '| zero =>\n    skip');
    await pause(750);
    await editSource('| zero =>\n    skip', '| zero =>\n    sorry');
    await pause(50);
    await editSource('| zero =>\n    sorry', '| zero =>\n    rfl');
    await until('last text', `${READY} && ${hasNode('zero_add_induction_demo. Validé')}`);
    await pause(1500);
    assert.ok((await nodes()).every((n) => !n.includes('skip') && !n.includes('sorry')));
    step('edits made during an analysis never leave an outdated map');

    await editSource('| zero =>\n    rfl', '| zero =>\n    sorry');
    await until('sorry', `${READY} && ${hasNode('zero_add_induction_demo. Avertissement')}`);
    await noneValidated();
    await shot('12-sorry');
    step('"sorry" is a warning, never a validated proof');
    await editSource('| zero =>\n    sorry', '| zero =>\n    rfl');
    await until('repaired', `${READY} && ${hasNode('zero_add_induction_demo. Validé')}`);

    const killed = leanChildren(server.pid);
    assert.ok(killed.length > 0, 'Lean runs below our server');
    killed.forEach((pid) => {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // Already gone with its parent.
      }
    });
    await until('session loss', statusHas('Lean non connecté'));
    await noneValidated();
    step('the death of Lean is reported and clears every status');
    await clickButton('Connecter Lean');
    await until(
      'map after Lean restart',
      `${READY} && ${hasNode('zero_add_induction_demo. Validé')}`,
    );
    step('Lean reconnects and the same map comes back');

    await editSource('theorem zero_add_induction_demo', '-- kept\ntheorem zero_add_induction_demo');
    await until('edited', `${READY} && ${hasNode('zero_add_induction_demo. Validé')}`);
    await stopServer(server, 'SIGKILL');
    await until('bridge loss', statusHas('Lean Bridge injoignable'));
    await noneValidated();
    await shot('13-bridge-lost');
    step('the loss of the bridge is reported and clears every status');

    server = await startServer();
    await until('bridge back', statusHas('Lean non connecté'));
    assert.ok(
      await evaluate(`document.querySelector('main textarea').value.includes('-- kept')`),
      'The unsaved text survives',
    );
    await clickButton('Connecter Lean');
    await until('map after restart', `${READY} && ${hasNode('zero_add_induction_demo. Validé')}`);
    step('the bridge reconnects; the unsaved text and the map are kept');
    console.log('Explorer resilience: all checks passed.');
  } catch (err) {
    await shot('failure-resilience').catch(() => {});
    throw err;
  } finally {
    await page.close();
    if (server.exitCode === null && server.signalCode === null) await stopServer(server);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
