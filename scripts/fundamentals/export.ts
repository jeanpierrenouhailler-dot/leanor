/**
 * Writes the tutorial examples as the Lean project lean/examples/fundamentals.
 *
 * npm run tutorial:export            (re)write the project
 * The files are generated: change the examples in
 * packages/i18n/src/learnExamples.ts, then export again.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { LEARN_EXAMPLES, LEARN_TOOLCHAIN } from '../../packages/i18n/src/learnExamples';
import { codeFor, readRecord } from './leanCheck';

export const PROJECT_DIR = path.resolve(import.meta.dirname, '../../lean/examples/fundamentals');

/** Upper camel case module name: `ex6Sol` → `Ex6Sol`. */
export function moduleName(id: string): string {
  return id.charAt(0).toUpperCase() + id.slice(1);
}

/** Where an example goes: library modules must compile cleanly, the others stay apart. */
export function examplePath(id: string): string {
  const example = LEARN_EXAMPLES[id];
  if (example.expect === 'error') return path.join('Erreurs', `${moduleName(id)}.lean`);
  if (example.expect === 'sorry') return path.join('Enonces', `${moduleName(id)}.lean`);
  return path.join('Fondamentaux', `${moduleName(id)}.lean`);
}

export function exampleFile(id: string): string {
  const example = LEARN_EXAMPLES[id];
  const note =
    example.expect === 'error'
      ? ' Lean doit refuser ce fichier : il illustre une erreur fréquente.'
      : example.expect === 'sorry'
        ? ' Énoncé d’exercice : remplacez `sorry` par une preuve.'
        : '';
  return `-- Les Fondamentaux de Lean — exemple « ${id} ».${note}
-- Généré par \`npm run tutorial:export\` depuis packages/i18n/src/learnExamples.ts.
${codeFor(example.code, 'fr')}
`;
}

export function projectFiles(): Record<string, string> {
  const record = readRecord();
  const rev = record?.testedWith.mathlibRev ?? 'master';
  const files: Record<string, string> = {
    'lean-toolchain': `${LEARN_TOOLCHAIN}\n`,
    'lakefile.lean': `import Lake
open Lake DSL

-- Les Fondamentaux de Lean : les exemples du tutoriel de Lean Visual Lab.
-- Mathlib est fixé au commit avec lequel les exemples ont été vérifiés.
package fondamentaux

require mathlib from git
  "https://github.com/leanprover-community/mathlib4" @ "${rev}"

-- Chaque exemple est un module indépendant (aucun ne dépend d'un autre).
@[default_target]
lean_lib Fondamentaux where
  globs := #[.submodules \`Fondamentaux]
`,
    'README.md': `# Les Fondamentaux de Lean — exemples

Les exemples du tutoriel « Les Fondamentaux de Lean » de Lean Visual Lab, sous forme de projet Lean 4.

**Fichiers générés** : ne pas les modifier à la main. La source est \`packages/i18n/src/learnExamples.ts\` ; \`npm run tutorial:export\` réécrit ce dossier.

- \`Fondamentaux/\` : les exemples et les corrigés, qui compilent sans erreur ni \`sorry\` (bibliothèque du projet) ;
- \`Enonces/\` : les énoncés des exercices, avec \`sorry\` à remplacer ;
- \`Erreurs/\` : les erreurs fréquentes, que Lean doit refuser (hors bibliothèque).

Vérifiés le ${record?.testedWith.checkedOn ?? '?'} avec Lean ${record?.testedWith.lean ?? '?'} et Mathlib \`${rev}\`, par \`npm run tutorial:check\`, qui compile chaque fichier et compare les réponses de Lean à celles affichées dans la page.

Pour construire le projet (télécharge Mathlib et son cache, plusieurs Go) :

\`\`\`bash
lake exe cache get
lake build
\`\`\`

Licence : MIT, comme le reste du dépôt.
`,
  };
  for (const id of Object.keys(LEARN_EXAMPLES)) {
    files[examplePath(id)] = exampleFile(id);
  }
  return files;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  for (const dir of ['Fondamentaux', 'Enonces', 'Erreurs']) {
    rmSync(path.join(PROJECT_DIR, dir), { recursive: true, force: true });
  }
  const files = projectFiles();
  for (const [rel, content] of Object.entries(files)) {
    const target = path.join(PROJECT_DIR, rel);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content, 'utf8');
  }
  console.log(`Wrote ${Object.keys(files).length} files in ${PROJECT_DIR}`);
}
