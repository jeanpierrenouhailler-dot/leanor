/**
 * End-to-end check of the validation explorer, in a real browser with the real
 * Lean server. Needs the app on http://127.0.0.1:3000 (`npm run dev`), Lean, and
 * a Chromium-based browser. Uses the DevTools protocol directly: no dependency.
 *
 *   node tests/e2e/explorer.e2e.mjs
 *
 * Environment: E2E_BASE_URL, CHROMIUM_BIN, E2E_SCREENSHOTS (folder, optional).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE_URL, openApp, pause, step } from './browser.mjs';

async function main() {
  const {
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
  } = await openApp();

  try {
    await clickButton('Explorateur');
    await until('empty state', `document.body.innerText.includes('Aucun projet ouvert')`);
    await clickButton('Ouvrir le projet de démonstration');
    await until('project opened', `document.querySelectorAll('main select').length === 2`);
    assert.equal((await nodes()).length, 0, 'No map may exist without Lean');
    await until(
      'Lean can be connected',
      `[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === 'Connecter Lean' && !b.disabled)`,
    );
    step('without Lean, no map is shown');

    await clickButton('Connecter Lean');
    await until(
      'first map',
      `${READY} && document.querySelectorAll('[data-flow-node]').length > 3`,
    );
    await shot('01-first-map');
    step('a real theorem is opened automatically');

    await choose(1, 'and_intro_demo');
    await until('branching map', `${READY} && ${hasNode('and_intro_demo')}`);
    const branching = await nodes();
    assert.ok(branching[0].includes('Validé'), branching[0]);
    assert.ok(branching.filter((n) => n.startsWith('But :')).length >= 2, branching.join('\n'));
    await shot('02-branches');
    step(`branches and subgoals are drawn (${branching.length} nodes)`);

    // Keyboard: root → initial goal → first step, then its details.
    await evaluate(`document.querySelector('[data-flow-node]').focus()`);
    await key('ArrowDown');
    await key('ArrowDown');
    await pause(200);
    const focused = await evaluate(`document.activeElement.getAttribute('aria-label')`);
    assert.match(focused, /^Étape/, focused);
    await until(
      'highlighted source',
      `document.querySelector('[data-testid=source-highlight]') !== null`,
    );
    await key('Enter');
    await until('details focused', `document.activeElement.tagName === 'H2'`);
    await shot('03-step-details');
    step('keyboard navigation reaches a step, its details and its source');

    await clickButton('Voir dans le code');
    await until('caret in source', `document.activeElement.tagName === 'TEXTAREA'`);
    const caretLine = await evaluate(`(() => {
      const area = document.activeElement;
      return area.value.split('\\n')[area.value.slice(0, area.selectionStart).split('\\n').length - 1];
    })()`);
    assert.ok(focused.includes(caretLine.trim()), `${caretLine} / ${focused}`);
    step('the source is reached from a node');

    await evaluate(
      `document.querySelector('[data-flow-edge-hit]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`,
    );
    await until(
      'origin of a relation',
      `document.querySelector('aside').innerText.includes('Provenance')`,
    );
    await evaluate(`[...document.querySelectorAll('aside li button')].length`);
    const origin = await evaluate(`document.querySelector('aside').innerText`);
    assert.match(origin, /Fourni directement par Lean|Calculé à partir de données de Lean/);
    await shot('04-relation');
    step('a relation shows its origin');

    const before = await nodes();
    await evaluate(`document.querySelector('[data-flow-node="goal:initial:0"]').focus()`);
    await key('c', 'c');
    await until(
      'collapsed',
      `document.querySelectorAll('[data-flow-node]').length < ${before.length}`,
    );
    await key('c', 'c');
    await until(
      'expanded',
      `document.querySelectorAll('[data-flow-node]').length === ${before.length}`,
    );
    step('a branch collapses and expands');

    const transform = () =>
      evaluate(
        `document.querySelector('[data-flow-node]').parentElement.parentElement.style.transform`,
      );
    await evaluate(`scrollTo(0, 0)`);
    await pause(100);
    const start = await transform();
    await send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: 80,
      y: 700,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 140,
      y: 660,
      button: 'left',
      buttons: 1,
    });
    await send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: 140,
      y: 660,
      button: 'left',
      clickCount: 1,
    });
    await pause(100);
    const panned = await transform();
    assert.notEqual(panned, start, 'Dragging pans the map');
    await send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: 400,
      y: 600,
      deltaX: 0,
      deltaY: -200,
      modifiers: 2,
    });
    await pause(200);
    assert.notEqual(await transform(), panned, 'Ctrl + wheel zooms');
    await clickButton('Zoom arrière');
    await clickButton('Ajuster à la fenêtre');
    await clickButton('Réinitialiser la vue');
    step('pan, zoom, fit and reset work');

    // An edit must invalidate the statuses at once, then Lean's verdict arrives.
    const viewBefore = await transform();
    await editSource('theorem and_intro_demo', '-- note\ntheorem and_intro_demo');
    const immediate = await evaluate(
      `new Promise((resolve) => requestAnimationFrame(() => resolve([...document.querySelectorAll('[data-flow-node]')].map((n) => n.getAttribute('aria-label')))))`,
    );
    assert.ok(
      immediate.every((n) => !n.includes('Validé')),
      'No stale "validated" status',
    );
    await shot('05-stale');
    await until('validated again', `${READY} && ${hasNode('Validé')}`);
    assert.equal(await transform(), viewBefore, 'The reading position is kept');
    step('an edit invalidates the map, which Lean then validates again in place');

    await editSource('constructor\n  exact hP', 'constructor\n  exact hQ');
    await until('error in the map', `${READY} && ${hasNode('. Erreur')}`);
    const failed = await nodes();
    assert.ok(failed[0].includes('Erreur'), failed[0]);
    assert.ok(
      failed.some((n) => n.startsWith('Étape') && n.includes('Erreur')),
      failed.join('\n'),
    );
    await shot('06-error');
    step('a Lean error appears on the declaration and on the failing step');

    await editSource('constructor\n  exact hQ', 'constructor\n  exact hP');
    await until('repaired', `${READY} && ${hasNode('and_intro_demo. Validé')}`);
    await editSource('theorem and_intro_demo', 'theorem renamed_demo');
    await until(
      'missing element',
      `document.querySelector('main [role=status]').textContent.includes('Élément absent')`,
    );
    assert.ok((await nodes()).every((n) => !n.includes('Validé')));
    await editSource('theorem renamed_demo', 'theorem and_intro_demo');
    await until('found again', `${READY} && ${hasNode('and_intro_demo. Validé')}`);
    step('a renamed theorem is reported as missing, never as validated');

    for (const [name, width, height] of [
      ['tablet', 820, 1180],
      ['mobile', 390, 844],
    ]) {
      await size(width, height);
      await pause(300);
      const overflow = await evaluate(
        `document.documentElement.scrollWidth - document.documentElement.clientWidth`,
      );
      assert.ok(overflow <= 0, `${name}: the page overflows by ${overflow}px`);
      await evaluate(`document.querySelector('main').scrollIntoView()`);
      await shot(`07-${name}`);
    }
    await size(1440, 900);
    await evaluate(`document.documentElement.classList.add('dark')`);
    await evaluate(
      `document.querySelector('[data-flow-node="goal:initial:0"]').click(); scrollTo(0, 0)`,
    );
    await pause(300);
    await shot('08-dark');
    await evaluate(`document.documentElement.classList.remove('dark')`);
    step('no horizontal overflow on tablet and mobile widths');

    // Stages: the kernel stays unobserved until the analysis checks it again.
    const stage = (label) =>
      evaluate(
        `[...document.querySelectorAll('section[aria-label="Étapes de la validation"] li button')].find((b) => b.textContent.startsWith(${JSON.stringify(label)}))?.textContent ?? ''`,
      );
    assert.match(await stage('Noyau'), /non observable/);
    assert.match(await stage('Analyse syntaxique'), /confirmée/);

    // Dependencies: on request, folded, then invalidated by an edit.
    await clickButton('Analyser les dépendances');
    await until(
      'dependencies',
      `document.body.innerText.includes('Aucun « sorry » ni axiome ajouté.') && ${hasNode('Bibliothèque : Init')}`,
      60000,
    );
    assert.ok(
      (await nodes()).every((n) => !n.startsWith('Module :')),
      'Libraries start folded',
    );
    assert.match(await stage('Noyau'), /confirmée/);
    assert.match(await stage('Terme'), /confirmée/);
    await evaluate(`scrollTo(0, 0)`);
    await shot('10-dependencies');
    await evaluate(
      `document.querySelector('[data-flow-node="dependencies:library:Init"]').focus()`,
    );
    await key('c');
    await until('modules', hasNode('Module : Init.'));
    await evaluate(`document.querySelector('[data-flow-node^="dependencies:module:"]').focus()`);
    await key('c');
    await until('constants', `!!document.querySelector('[data-flow-node^="dependency:"]')`);
    await evaluate(`document.querySelector('[data-flow-node^="dependency:"]').click(); true`);
    await until('details', `document.querySelector('aside').innerText.includes('Utilisation')`);
    await pause(300);
    await shot('11-dependency-details');
    await editSource('theorem and_intro_demo', 'theorem  and_intro_demo');
    await until(
      'dependencies withdrawn',
      `${READY} && !document.querySelector('[data-flow-node^="dependencies:"]')`,
    );
    assert.match(await stage('Noyau'), /non observable/);
    step('dependencies are analysed on request, folded, and withdrawn by an edit');

    // A syntax error is told apart from the others by the analysis only.
    const openStage = (label) =>
      evaluate(
        `[...document.querySelectorAll('section[aria-label="Étapes de la validation"] li button')].find((b) => b.textContent.startsWith(${JSON.stringify(label)})).click()`,
      );
    await editSource('constructor\n  exact hP', 'constructor\n  exact (hP');
    await until('syntax error', `${READY} && ${hasNode('. Erreur')}`);
    assert.match(await stage('Analyse syntaxique'), /non observable/);
    await clickButton('Analyser les dépendances');
    const failedStage = `[...document.querySelectorAll('section[aria-label="Étapes de la validation"] li button')].some((b) => /^Analyse syntaxique.*échouée/.test(b.textContent))`;
    await until('parsing stage', failedStage, 60000);
    await openStage('Analyse syntaxique');
    await until('message of Lean', `document.body.innerText.includes('unexpected')`);
    await evaluate(`scrollTo(0, 0)`);
    await shot('14-syntax-stage');
    await editSource('constructor\n  exact (hP', 'constructor\n  exact hP');
    await until('repaired syntax', `${READY} && ${hasNode('and_intro_demo. Validé')}`);

    // Lean gives up on the header: the page says so, and recovers.
    const firstLine = await evaluate(
      `document.querySelector('main textarea').value.split('\\n')[0]`,
    );
    await editSource(firstLine, `import Nope.Missing\n${firstLine}`);
    await until(
      'failed header',
      `document.querySelector('main [role=status]').textContent.includes('Imports du fichier en échec')`,
    );
    assert.match(await stage('Lecture et imports'), /échouée/);
    assert.match(await stage('Noyau'), /non applicable/);
    assert.ok((await nodes()).every((n) => !n.includes('Validé')));
    await openStage('Lecture et imports');
    await evaluate(`scrollTo(0, 0)`);
    await shot('15-header');
    await editSource(`import Nope.Missing\n${firstLine}`, firstLine);
    await until('header repaired', `${READY} && ${hasNode('and_intro_demo. Validé')}`);
    step('the stages tell a syntax error and a failed import apart from the rest');

    // Three levels: project, file, element.
    const goToLevel = (index) =>
      evaluate(
        `document.querySelectorAll('nav[aria-label="Niveau de la carte"] button')[${index}].click()`,
      );
    await goToLevel(0);
    await until(
      'project map',
      `${hasNode('Fichier : Phase0Demo/Basic.lean')} && document.querySelectorAll('[data-flow-edge]').length >= 2`,
    );
    assert.ok(
      (await nodes()).every((n) => !n.includes('Validé')),
      'Reading imports validates nothing',
    );
    await evaluate(
      `scrollTo(0, 0); document.querySelector('[data-flow-node="file:Phase0Demo/Basic.lean"]').click()`,
    );
    await pause(300);
    await shot('12-project');
    step('the files of the project and their imports are shown');

    await clickButton('Voir les déclarations de ce fichier');
    await until(
      'file can be analysed',
      `[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Analyser le fichier' && !b.disabled)`,
    );
    await clickButton('Analyser le fichier');
    await until('file map', hasNode('and_intro_demo. Validé'));
    await evaluate(
      `scrollTo(0, 0); document.querySelector('[data-flow-node$="and_intro_demo"]').click()`,
    );
    await pause(300);
    await shot('13-file');
    await clickButton('Ouvrir la carte de cet élément');
    await until('element map', `${READY} && ${hasNode('But initial')}`);
    step('a file leads to its declarations, and a declaration to its proof');

    // Search, filters, overview and levels of detail.
    const search = (text) =>
      evaluate(`(() => {
        const field = document.querySelector('[role=search] input');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, ${JSON.stringify(text)});
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.focus();
      })()`);
    const all = (await nodes()).length;
    await search('exact');
    await until('results', `document.body.innerText.includes('Résultats : 2')`);
    assert.equal((await nodes()).length, all, 'A search removes nothing from the map');
    await key('Enter');
    await until(
      'first result',
      `document.querySelector('[data-flow-node][aria-pressed=true]')?.getAttribute('aria-label').startsWith('Étape : exact')`,
    );
    await clickButton('Filtres');
    await evaluate(`scrollTo(0, 0)`);
    await pause(200);
    await shot('16-search');
    await clickButton('Filtres');
    for (let i = 0; i < 4; i += 1) await clickButton('Zoom avant');
    await until('overview', `!!document.querySelector('[data-flow-minimap]')`);
    const beforeJump = await transform();
    const corner = await evaluate(`(() => {
      const box = document.querySelector('[data-flow-minimap] svg').getBoundingClientRect();
      return { x: box.right - 4, y: box.bottom - 4 };
    })()`);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', { type, ...corner, button: 'left', clickCount: 1 });
    }
    await pause(200);
    assert.notEqual(await transform(), beforeJump, 'The overview moves the map');
    await shot('17-minimap');
    await clickButton('Effacer la recherche et les filtres');
    await clickButton('Réinitialiser la vue');
    await clickButton('Découverte');
    await evaluate(`document.querySelector('[data-flow-node]').click()`);
    await until('beginner', `!!document.querySelector('aside details:not([open])')`);
    await shot('18-discovery');
    await clickButton('Expert');
    await until('expert', `document.querySelector('aside').innerText.includes('Données brutes')`);
    await shot('19-expert');
    await clickButton('Intermédiaire');
    step('search, filters, overview and levels of detail work');

    // Exports are real files; the comparison lists what an edit changed.
    const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-e2e-export-'));
    await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    for (const format of ['json', 'svg', 'png']) {
      await clickButton('Exporter');
      await evaluate(
        `[...document.querySelectorAll('[role=group] button')].find((b) => b.textContent.toLowerCase().startsWith('${format}')).click()`,
      );
      await until(`${format} file`, `document.body.innerText.includes('.${format}')`);
      await clickButton('Exporter');
    }
    const files = await (async () => {
      for (let i = 0; i < 50; i += 1) {
        const names = fs.readdirSync(downloads).filter((n) => !n.endsWith('.crdownload'));
        if (names.length === 3) return names;
        await pause(100);
      }
      throw new Error(`Downloads: ${fs.readdirSync(downloads).join(', ')}`);
    })();
    const read = (ext) =>
      fs.readFileSync(
        path.join(
          downloads,
          files.find((n) => n.endsWith(ext)),
        ),
      );
    const json = JSON.parse(read('.json').toString());
    assert.equal(json.format, 'lean-visual-lab/validation-map');
    assert.ok(!read('.json').toString().includes(os.homedir()), 'No folder path in the JSON');
    assert.match(read('.svg').toString(), /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.deepEqual([...read('.png').subarray(1, 4)], [...Buffer.from('PNG')]);
    fs.rmSync(downloads, { recursive: true, force: true });
    step('the map is exported as JSON without folder path, SVG and PNG');

    await editSource('constructor\n  exact hP', 'constructor\n  exact hQ');
    await until('error to compare', `${READY} && ${hasNode('. Erreur')}`);
    await until(
      'earlier version',
      `!!document.querySelector('section[aria-label="Comparer avec une version précédente"] button')`,
    );
    await evaluate(
      `document.querySelector('section[aria-label="Comparer avec une version précédente"] button').click()`,
    );
    await until(
      'comparison',
      `document.querySelector('section[aria-label="Comparer avec une version précédente"]').innerText.includes('Retiré :')`,
    );
    await evaluate(
      `document.querySelector('section[aria-label="Comparer avec une version précédente"]').scrollIntoView()`,
    );
    await pause(200);
    await shot('20-compare');
    await editSource('constructor\n  exact hQ', 'constructor\n  exact hP');
    await until('repaired again', `${READY} && ${hasNode('and_intro_demo. Validé')}`);
    step('an edit can be compared with the version before it');

    // Reopened: the versions come back, only to be compared.
    await pause(500);
    await clickButton('Déconnecter');
    await pause(500);
    await evaluate('window.isOldPage = true');
    await send('Page.navigate', { url: BASE_URL });
    await until(
      'app reopened',
      `!window.isOldPage && [...document.querySelectorAll('nav button')].length > 0`,
    );
    await clickButton('Explorateur');
    await until('no project', `document.body.innerText.includes('Aucun projet ouvert')`);
    await clickButton('Ouvrir le projet de démonstration');
    await until(
      'Lean available',
      `[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === 'Connecter Lean' && !b.disabled)`,
    );
    assert.equal((await nodes()).length, 0, 'The history must not stand for Lean');
    await clickButton('Connecter Lean');
    await until(
      'map reopened',
      `${READY} && document.querySelectorAll('[data-flow-node]').length > 3`,
    );
    await choose(1, 'and_intro_demo');
    await until('same theorem', `${READY} && ${hasNode('and_intro_demo. Validé')}`);
    const COMPARE = `document.querySelector('section[aria-label="Comparer avec une version précédente"]')`;
    await until('kept versions', `!!${COMPARE}?.querySelector('button')`);
    await evaluate(`${COMPARE}.querySelector('button').click()`);
    // The version in error, left before closing.
    await evaluate(`(() => {
      const select = ${COMPARE}.querySelector('select');
      const option = [...select.options].find((o) => o.textContent.includes('Erreur'));
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, option.value);
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await until('kept comparison', `${COMPARE}.innerText.includes('Retiré : exact hQ')`);
    await evaluate(`${COMPARE}.scrollIntoView()`);
    await pause(200);
    await shot('21-history');
    await clickButton('Oublier tous les éléments');
    await until('forgotten', `!${COMPARE}`);
    step('earlier versions survive a restart, and can be forgotten');

    // The other pages still work on the same session.
    await clickButton('Espace de travail');
    await until('workbench', `document.body.innerText.includes('and_intro_demo')`);
    await shot('09-workbench');
    await clickButton('Explorateur');
    await until('back to the map', `${READY} && ${hasNode('and_intro_demo. Validé')}`);
    step('leaving the page and coming back keeps the map');

    await clickButton('Déconnecter');
    await until('disconnected', `document.body.innerText.includes('Lean n’est pas connecté')`);
    assert.ok((await nodes()).every((n) => !n.includes('Validé')));
    step('disconnecting Lean removes every confirmed status');

    assert.deepEqual(page.problems, [], 'No console error');
    console.log('Explorer E2E: all checks passed.');
  } catch (err) {
    await shot('failure').catch(() => {});
    if (page.problems.length) console.error(page.problems.join('\n'));
    throw err;
  } finally {
    // A session left open would count against the bridge's limit.
    await clickButton('Déconnecter').catch(() => {});
    await pause(500);
    await page.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
