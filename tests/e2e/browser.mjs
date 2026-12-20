/** Minimal DevTools-protocol driver shared by the browser checks. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000';
const CHROMIUM = process.env.CHROMIUM_BIN ?? '/usr/bin/chromium';
const SHOTS = process.env.E2E_SCREENSHOTS ?? null;

export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function launch() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-e2e-'));
  const browser = spawn(
    CHROMIUM,
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const endpoint = await new Promise((resolve, reject) => {
    let text = '';
    const timer = setTimeout(() => reject(new Error(`Browser did not start:\n${text}`)), 20_000);
    browser.stderr.on('data', (chunk) => {
      text += chunk;
      const match = /DevTools listening on (ws:\S+)/.exec(text);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
  });
  const host = new URL(endpoint).host;
  const targets = await (await fetch(`http://${host}/json`)).json();
  const socket = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
  const pending = new Map();
  const problems = [];
  let nextId = 0;
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      problems.push(message.params.exceptionDetails.exception?.description ?? 'exception');
    } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      problems.push(message.params.args.map((a) => a.value ?? a.description).join(' '));
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  await send('Runtime.enable');
  await send('Page.enable');
  return {
    send,
    problems,
    close: async () => {
      const exited = new Promise((resolve) => browser.once('exit', resolve));
      void send('Browser.close').catch(() => {});
      await Promise.race([exited, pause(5000).then(() => browser.kill())]);
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/** Starts a browser on the app and returns the actions used by the scenarios. */
export async function openApp() {
  const page = await launch();
  const { send } = page;
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
    return result.value;
  };
  const until = async (label, expression, timeout = 60_000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (await evaluate(expression)) return;
      await pause(100);
    }
    const text = await evaluate('document.body.innerText.slice(0, 2500)');
    throw new Error(`Timed out: ${label}\n--- page ---\n${text}`);
  };
  const shot = async (name) => {
    if (!SHOTS) return;
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const size = (width, height) =>
    send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
  const clickButton = (text) =>
    evaluate(`(() => {
      const button = [...document.querySelectorAll('button')].find(
        (b) => b.offsetParent && (b.textContent.trim() === ${JSON.stringify(text)} ||
          b.getAttribute('aria-label') === ${JSON.stringify(text)}));
      if (!button) throw new Error('No button ' + ${JSON.stringify(text)});
      button.click();
    })()`);
  const key = async (name, text) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, text });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name });
  };
  const choose = (index, label) =>
    evaluate(`(() => {
      const select = document.querySelectorAll('main select')[${index}];
      const option = [...select.options].find((o) => o.textContent.includes(${JSON.stringify(label)}));
      if (!option) throw new Error('No option ' + ${JSON.stringify(label)});
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, option.value);
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
  const editSource = (from, to) =>
    evaluate(`(() => {
      const area = document.querySelector('main textarea');
      const next = area.value.replace(${JSON.stringify(from)}, ${JSON.stringify(to)});
      if (next === area.value) throw new Error('Nothing replaced');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(area, next);
      area.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
  const nodes = () =>
    evaluate(
      `[...document.querySelectorAll('[data-flow-node]')].map((n) => n.getAttribute('aria-label'))`,
    );
  const READY = `document.querySelector('main [role=status]')?.textContent.includes('Synchronisé avec Lean')`;
  const hasNode = (text) =>
    `[...document.querySelectorAll('[data-flow-node]')].some((n) => n.getAttribute('aria-label').includes(${JSON.stringify(text)}))`;
  await size(1440, 900);
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('lvl.onboarding.seen', '1')`,
  });
  await send('Page.navigate', { url: BASE_URL });
  await until('app loaded', `[...document.querySelectorAll('nav button')].length > 0`);
  return {
    page,
    send,
    evaluate,
    until,
    shot,
    size,
    clickButton,
    key,
    choose,
    editSource,
    nodes,
    READY,
    hasNode,
  };
}

export const step = (text) => console.log(`✓ ${text}`);
