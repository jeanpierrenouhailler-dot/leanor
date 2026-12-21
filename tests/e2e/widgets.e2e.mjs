/**
 * Lean widgets in the workspace, in a real browser with the real Lean server.
 * Needs the app on http://127.0.0.1:3000 (`npm run dev`), Lean, and a
 * Chromium-based browser. The demo project does not depend on ProofWidgets4: a
 * widget with the name and data of its `HtmlDisplayPanel` is typed in the editor,
 * and never saved.
 *
 *   node tests/e2e/widgets.e2e.mjs
 */
import assert from 'node:assert/strict';
import { openApp, pause, step } from './browser.mjs';

const HTML = {
  element: [
    'div',
    [['onclick', 'window.hacked = 1']],
    [
      { element: ['b', [], [{ text: 'Triangle <i>' }]] },
      { element: ['script', [], [{ text: 'window.hacked = 1' }]] },
      {
        element: [
          'img',
          [
            ['src', 'https://widget.invalid/a.png'],
            ['alt', 'photo'],
          ],
          [],
        ],
      },
      {
        element: [
          'svg',
          [
            ['width', '160'],
            ['height', '120'],
            ['viewBox', '0 0 160 120'],
          ],
          [
            {
              element: [
                'polygon',
                [
                  ['points', '20,100 140,100 80,15'],
                  ['fill', '#bfdbfe'],
                  ['stroke', '#1d4ed8'],
                  ['stroke-width', '3'],
                ],
                [],
              ],
            },
            {
              element: [
                'text',
                [
                  ['x', '74'],
                  ['y', '75'],
                  ['style', { 'font-size': '14px' }],
                ],
                [{ text: 'A' }],
              ],
            },
          ],
        ],
      },
    ],
  ],
};
const SOURCE = `import Lean
open Lean

namespace ProofWidgets
@[widget_module]
def HtmlDisplayPanel : Widget.Module where
  javascript := "window.hacked = 1"
end ProofWidgets

@[widget_module]
def other : Widget.Module where
  javascript := "window.hacked = 2"

#widget ProofWidgets.HtmlDisplayPanel with json% { html: ${JSON.stringify(HTML)} }
#widget other
theorem plain : True := trivial
`;

const app = await openApp();
const { evaluate, until, clickButton, shot, page, send } = app;
const CARD = `document.querySelector('section[aria-label="Widgets Lean"]')`;
const goTo = (text) =>
  evaluate(`(() => {
    const area = document.querySelector('main textarea');
    area.focus();
    const at = area.value.indexOf(${JSON.stringify(text)});
    area.setSelectionRange(at, at);
    area.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  })()`);
try {
  await clickButton('Explorateur');
  await until('empty', `document.body.innerText.includes('Aucun projet ouvert')`);
  await clickButton('Ouvrir le projet de démonstration');
  await until(
    'lean',
    `[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === 'Connecter Lean' && !b.disabled)`,
  );
  await clickButton('Connecter Lean');
  await until('map', app.READY);
  await clickButton('Espace de travail');
  await until('editor', `!!document.querySelector('main textarea')`);
  assert.equal(await evaluate(`!!${CARD}`), false);
  await evaluate(`(() => {
    const area = document.querySelector('main textarea');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(area, ${JSON.stringify(SOURCE)});
    area.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await clickButton('Synchroniser avec Lean');
  // The very start of the line, where a click in reading mode puts the cursor.
  await goTo('#widget ProofWidgets');
  await until('widget', `!!${CARD}?.querySelector('[data-lean-widget] svg polygon')`);
  await evaluate(`${CARD}.scrollIntoView({ block: 'center' })`);
  await pause(200);
  await shot('40-widget');
  const text = await evaluate(`${CARD}.innerText`);
  assert.match(text, /ProofWidgets\.HtmlDisplayPanel · L14/);
  assert.match(text, /Triangle <i>/);
  assert.match(text, /\[photo\]/);
  assert.match(text, /Une image ou un média n’est pas chargé/);
  assert.match(text, /Les liens, boutons et actions sont inactifs/);
  await evaluate(`${CARD}.querySelector('[data-lean-widget] > *').click()`);
  assert.equal(await evaluate(`!!${CARD}.querySelector('script, img')`), false);
  step('the drawing of a widget is shown, without its script, picture or action');

  await goTo('#widget other');
  await until('other', `${CARD}?.innerText.includes('a besoin de son propre JavaScript')`);
  step('a widget that is only JavaScript is named, not run');

  await goTo('theorem plain');
  await until('none', `!${CARD}`);
  assert.equal(await evaluate('window.hacked'), undefined);
  assert.equal(
    await evaluate(
      `performance.getEntriesByType('resource').some((r) => r.name.includes('widget.invalid'))`,
    ),
    false,
  );
  assert.deepEqual(page.problems, [], 'No console error');
  step('nothing ran, nothing was loaded, and other lines show no widget');
} catch (err) {
  await shot('widgets-failure').catch(() => {});
  if (page.problems.length) console.error(page.problems.join('\n'));
  throw err;
} finally {
  await clickButton('Déconnecter').catch(() => {});
  await pause(500);
  await page.close();
}
