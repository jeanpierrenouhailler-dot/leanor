/**
 * AI explanations in the validation explorer, with the real Lean server and a
 * local stand-in for OpenRouter (fakeOpenRouter.cjs): no network, no key. Starts
 * and stops the built app itself: run `npm run build` first,
 * and leave port 3000 free.
 *
 *   node tests/e2e/explorerAi.e2e.mjs
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_URL, openApp, pause, step } from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOG = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-e2e-ai-')), 'requests.jsonl');

const isUp = () =>
  fetch(`${BASE_URL}/api/bridge/health`).then(
    (res) => res.ok,
    () => false,
  );
const server = spawn(
  process.execPath,
  ['--require', path.join(ROOT, 'tests/e2e/fakeOpenRouter.cjs'), '--import', 'tsx', 'server.ts'],
  {
    cwd: ROOT,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      FAKE_OPENROUTER_LOG: LOG,
      OPENROUTER_API_KEY: '',
    },
    stdio: 'ignore',
  },
);
async function stopServer(child) {
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill('SIGTERM');
  await exited;
}
for (let i = 0; i < 100 && !(await isUp()); i += 1) await pause(200);
assert.ok(await isUp(), 'The app server did not start');

const app = await openApp();
const { evaluate, until, clickButton, shot, READY, page, send } = app;
const SECTION = `document.querySelector('section[aria-label="Explication par l’IA"]')`;
try {
  await clickButton('Explorateur');
  await until('empty', `document.body.innerText.includes('Aucun projet ouvert')`);
  await clickButton('Ouvrir le projet de démonstration');
  await until(
    'lean',
    `[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === 'Connecter Lean' && !b.disabled)`,
  );
  await clickButton('Connecter Lean');
  await until('map', `${READY} && document.querySelectorAll('[data-flow-node]').length > 3`);
  // Not configured: the panel says so, and offers no button.
  await evaluate(
    `[...document.querySelectorAll('[data-flow-node]')].find((n) => n.getAttribute('data-flow-node').startsWith('step')).click()`,
  );
  await until('panel', `!!${SECTION}`);
  const text = await evaluate(`${SECTION}.innerText`);
  assert.match(text, /Assistant non configuré/);
  assert.match(text, /Proposition d’IA/);
  assert.equal(await evaluate(`!!${SECTION}.querySelector('button')`), false);
  step('without a key, the panel explains how to configure it');
  // Configure with a test key: the bridge answers from the local stand-in.
  await evaluate(`(async () => {
    const { token } = await (await fetch('/api/bridge/bootstrap')).json();
    const res = await fetch('/api/bridge/ai/config', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey: 'test-key-not-real-0000', model: 'test/fake-model:free' }) });
    return res.status;
  })()`);
  // The app reads the status when the settings open or the bridge comes back: open and close them.
  await evaluate(
    `[...document.querySelectorAll('button')].find((b) => /Paramètres/.test(b.getAttribute('aria-label') || b.textContent)).click()`,
  );
  await pause(800);
  await send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await until(
    'configured',
    `${SECTION} && [...${SECTION}.querySelectorAll('button')].some((b) => b.textContent.includes('Expliquer cet élément'))`,
  );
  assert.match(await evaluate(`${SECTION}.innerText`), /test\/fake-model:free/);
  await evaluate(
    `[...${SECTION}.querySelectorAll('button')].find((b) => b.textContent.includes('Expliquer cet élément')).click()`,
  );
  await until(
    'explained',
    `${SECTION}.innerText.includes('FAKE EXPLANATION about one tactic step')`,
  );
  assert.match(await evaluate(`${SECTION}.innerText`), /non vérifiée par Lean/);
  // Statuses unchanged by the explanation.
  const before = await evaluate(`document.querySelectorAll('[data-flow-node]').length`);
  await evaluate(`${SECTION}.scrollIntoView()`);
  await pause(200);
  await shot('30-ai');
  step('an element is explained, as an AI proposal, and the map is unchanged');
  // The verdict too.
  await evaluate(
    `[...document.querySelectorAll('[data-flow-node]')].find((n) => n.getAttribute('aria-label').startsWith('Verdict')).click()`,
  );
  await until(
    'verdict panel',
    `${SECTION} && [...${SECTION}.querySelectorAll('button')].some((b) => b.textContent.includes('Expliquer cet élément'))`,
  );
  await evaluate(
    `[...${SECTION}.querySelectorAll('button')].find((b) => b.textContent.includes('Expliquer cet élément')).click()`,
  );
  await until(
    'verdict explained',
    `${SECTION}.innerText.includes('FAKE EXPLANATION about the verdict of Lean')`,
  );
  assert.equal(await evaluate(`document.querySelectorAll('[data-flow-node]').length`), before);
  // Attached to an export, outside the map; or not, as the reader chooses.
  await evaluate(`(() => {
    window.exported = [];
    const create = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => (window.exported.push(blob), create(blob));
  })()`);
  const exportJson = async (count) => {
    await evaluate(
      `[...document.querySelectorAll('[role=group] button')].find((b) => b.textContent.startsWith('json')).click()`,
    );
    await until('exported', `window.exported.length === ${count}`);
    return JSON.parse(await evaluate(`window.exported[${count - 1}].text()`));
  };
  await clickButton('Exporter');
  await shot('31-ai-export');
  const withAi = await exportJson(1);
  assert.equal(withAi.aiExplanations.length, 2);
  assert.ok(withAi.aiExplanations.every((e) => e.origin === 'ai-proposal' && !e.verifiedByLean));
  assert.ok(!JSON.stringify(withAi.map).includes('FAKE EXPLANATION'));
  await evaluate(
    `[...document.querySelectorAll('[role=group] button')].find((b) => b.textContent.startsWith('png')).click()`,
  );
  await until('image', `window.exported.at(-1).type === 'image/png'`);
  if (process.env.E2E_SCREENSHOTS) {
    const image = await evaluate(
      `new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(window.exported.at(-1)); })`,
    );
    fs.writeFileSync(
      path.join(process.env.E2E_SCREENSHOTS, '32-ai-export-file.png'),
      Buffer.from(image.split(',')[1], 'base64'),
    );
  }
  const count = await evaluate('window.exported.length');
  await evaluate(`document.querySelector('[role=group] input[type=checkbox]').click()`);
  assert.equal((await exportJson(count + 1)).aiExplanations, undefined);
  await clickButton('Exporter');
  step('the explanations are attached to an export only when wanted, apart from the map');
  // Edited code: the panel waits for Lean.
  await app.editSource('constructor\n  exact hP', 'constructor\n  exact hQ');
  await until(
    'stale or error',
    `${SECTION} && !${SECTION}.innerText.includes('FAKE') || ${SECTION}.innerText.includes('version précédente') || ${SECTION}.innerText.includes('Disponible quand')`,
  );
  await app.editSource('constructor\n  exact hQ', 'constructor\n  exact hP');
  await until('repaired', `${READY}`);
  step('the verdict is explained too, and an edit withdraws the offer until Lean answers');
  const sent = fs
    .readFileSync(LOG, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  assert.equal(sent.length, 2);
  for (const body of sent) {
    assert.equal(body.model, 'test/fake-model:free');
    assert.ok(!JSON.stringify(body).includes(os.homedir()), 'No folder path sent');
    assert.ok(!JSON.stringify(body).includes(ROOT), 'No folder path sent');
  }
  step('only the data of the element was sent, without any folder path');
} finally {
  await clickButton('Déconnecter').catch(() => {});
  await pause(500);
  await page.close();
  await stopServer(server);
  fs.rmSync(path.dirname(LOG), { recursive: true, force: true });
}
