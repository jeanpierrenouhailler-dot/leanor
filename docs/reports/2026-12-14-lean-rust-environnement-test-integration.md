# Compte rendu — Installation toolchains Lean/Rust et test d'intégration Lean réel

> Rapport destiné à un agent de coding travaillant sans accès à un environnement local.
> Il décrit l'état de l'environnement d'exécution local et les changements récents du dépôt.

- **Projet** : Lean Visual Lab (`main`, commit de référence : `9e571eb`)
- **Environnement** : Debian 13 (trixie), x86_64, Node v22.24.0
- **Date** : 2026-12-14 (mise à jour : validation du commit `9e571eb`)

## 1. Installations effectuées dans l'environnement local

| Outil         | Version                                                | Installation                                         | Emplacement           |
| ------------- | ------------------------------------------------------ | ---------------------------------------------------- | --------------------- |
| elan          | 4.5.0                                                  | script `elan-init.sh` (`--default-toolchain stable`) | `~/.elan`             |
| lean          | 4.36.0 (stable) **et 4.14.0** (épinglée par le projet) | via elan                                             | `~/.elan/toolchains/` |
| lake          | 5.0.0                                                  | fourni par elan                                      | `~/.elan/bin`         |
| rustup        | 1.29.3                                                 | script `sh.rustup.rs` (`--profile minimal`)          | `~/.cargo`            |
| rustc / cargo | 1.100.1                                                | via rustup                                           | `~/.cargo/bin`        |

Points importants pour reproduire ou comprendre l'environnement :

- Le `~/.profile` exporte déjà `PATH="$HOME/.elan/bin:$PATH"` ; dans un shell courant, faire
  `source "$HOME/.elan/env"` et `source "$HOME/.cargo/env"`.
- Le projet démo `lean/examples/phase0-demo` épingle `leanprover/lean4:v4.14.0` via son fichier
  `lean-toolchain` : elan télécharge cette toolchain au **premier** appel de `lean`/`lake` dans ce
  dossier (plusieurs centaines de Mo), ce qui faisait exploser le timeout de 15 s du test. Elle est
  désormais pré-installée et le projet démo a été pré-compilé (`lake build` réussi ;
  `lake-manifest.json` généré et versionné).
- `npm install --legacy-peer-deps` est requis (conflit de peer dependency esbuild entre `vite` 8 et
  `vitest` 5). Conséquence : npm n'installe plus les peer dependencies automatiquement. Il a fallu
  ajouter explicitement `@testing-library/dom` (peer obligatoire de `@testing-library/react` 16) —
  sans lui, le typecheck et le test frontend échouent. Un `package-lock.json` a été créé.

## 2. Bug découvert et corrigé grâce au test avec le vrai binaire Lean

**Symptôme** : le test d'intégration `tests/integration/leanLsp.integration.test.ts` (activé
automatiquement quand un binaire `lean` est détecté dans le PATH, sinon ignoré) échouait : aucun
diagnostic d'erreur reçu sur `Phase0Demo/ControlledErrors.lean`.

**Cause racine** — ordre réel des messages LSP observé avec Lean 4.14 (trace horodatée) :

1. `$/lean/fileProgress` avec `processing: [{kind: 1}]` (traitement en cours)
2. `textDocument/publishDiagnostics` avec un lot **vide**
3. `$/lean/fileProgress` avec `processing: []` (fin de traitement)
4. `publishDiagnostics` avec l'erreur — environ **1 ms après** le marqueur done

`LeanLspClient.waitForDiagnostics()` résolvait au **premier** événement publish (le lot vide), donc
perdait l'erreur qui arrivait ensuite.

**Correctif** (dans `services/lean-bridge/src/lspClient.ts`, méthode `waitForDiagnostics`) : ne
résoudre que sur

- un lot de diagnostics **non vide** pour l'URI, **ou**
- le marqueur fileProgress done **suivi d'une période de stabilisation de 200 ms**, annulée si un
  publish non vide arrive entre-temps ;
- à défaut, le timeout (retourne l'état courant des diagnostics).

Détail de protocole à connaître : la fin de traitement est signalée par `processing: []`
(tableau vide) et non par `kind: 2`.

## 3. Résultats de vérification (tous passants)

- **Tests** : `npm test` → **25/25 passent** sur 6 fichiers, dont le test d'intégration Lean réel
  (1,4 s) : `Basic.lean` compilé proprement (`verified_by_lean`), erreur réelle reçue sur
  `ControlledErrors.lean` (`failed_in_lean`).
- **Typecheck** : `tsc --noEmit` → 0 erreur.
- **Format** : `prettier --check` → conforme.

## 4. État git

- Commit `f4a4e4e` (« fix(lean-bridge): wait for diagnostic settlement before resolving
  waitForDiagnostics ») poussé sur `origin/main`. Contenu :
  - correctif de `services/lean-bridge/src/lspClient.ts` ;
  - `package.json` (+ `@testing-library/dom`) ;
  - `package-lock.json` (nouveau) ;
  - `lean/examples/phase0-demo/lake-manifest.json` (nouveau, généré par `lake build`).

## 5. Validation du commit `9e571eb` (consolidation waitForDiagnostics) — environnement réel

Le commit `9e571eb` (« feat(lean-bridge): track file progress state and add LSP test cases »),
développé sans binaire Lean, a été **entièrement validé dans l'environnement réel** :

| Vérification                               | Résultat                                                                                                       |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Tests Vitest complets (`npm test`)         | **25/25 passent**, dont le test d'intégration **Lean réel** (1,3 s)                                            |
| Test d'intégration Lean réel               | `getProofTimeline` vérifié avec le vrai `lean --server` 4.14.0 (3 étapes, disponibilité `available`/`partial`) |
| Typecheck (`tsc --noEmit`)                 | 0 erreur                                                                                                       |
| Format (`prettier --check`)                | conforme                                                                                                       |
| Smoke E2E HTTP (`tests/e2e/smoke.e2e.mjs`) | **réussi** contre `http://127.0.0.1:3000` (serveur démarré puis arrêté proprement)                             |

Revue du code de la consolidation — les deux points annoncés sont bien implémentés et corrects :

- **Suivi `fileProgressDoneByUri`** (Set) : marqué done/undone à chaque `$/lean/fileProgress`, et
  **réinitialisé** sur `openDocument`, `updateDocument` et `closeDocument` — élimine les faux
  positifs sur diagnostics obsolètes après édition.
- **Événements antérieurs aux écouteurs** : `sawDone` est capturé au moment de l'attachement des
  écouteurs (`fileProgressDoneByUri.has(uri)`), donc un done arrivé avant l'attente est bien pris en
  compte. Le fast-path exige `hasReceivedDiagnosticsFor(uri) && diagnostics.length > 0`.
- Les tests de non-régression (`tests/fixtures/stdioLspFixture.ts`,
  `tests/integration/lspTransport.test.ts`) reproduisent la séquence différée.

## 6. Note d'environnement — port 3000

Le smoke E2E exige le port 3000 (codé en dur dans `server.ts`). Sur la machine locale, ce port était
occupé par un conteneur Docker `chromium` (image linuxserver/chromium) publiant 3000-3001 ; il a été
arrêté (`docker stop chromium`, réversible via `docker start chromium`) pour permettre l'exécution
du smoke E2E. Si le port 3000 est de nouveau occupé, le smoke E2E échouera avec `ECONNRESET` ou
`EADDRINUSE`.

## 7. Compilation desktop Tauri (commit `360cf80`) — réussie

La compilation desktop Tauri, jusque-là impossible faute d'outillage, **réussit désormais** :
binaire release produit sur
`apps/desktop/src-tauri/target/release/lean-visual-lab-desktop` (13 Mo).

Prérequis installés dans l'environnement :

- Paquets système Debian 13 (Tauri 2) : `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`,
  `libsoup-3.0-dev`, `libjavascriptcoregtk-4.1-dev` (**préfixe `lib` obligatoire** — le nom
  `javascriptcoregtk-4.1-dev` n'existe pas), `librsvg2-dev`, `libayatana-appindicator3-dev`,
  `libxdo-dev`, `libssl-dev`, `build-essential`.
- `@tauri-apps/cli` 2.13.1 ajouté en devDependency de `apps/desktop`.

Corrections apportées au dépôt (commit `360cf80`) :

1. **E0597** dans `apps/desktop/src-tauri/src/lib.rs` (handler `RunEvent::Exit`) : le temporaire
   `Result` renvoyé par `Mutex::lock` survivait à la fin du bloc alors que l'emprunt `state` était
   libéré. Correctif : point-virgule après le `if let` pour abréger la vie du temporaire.
2. **Icône manquante** : `apps/desktop/src-tauri/icons/icon.png` (512×512 RGBA, placeholder « Σ »)
   n'était pas versionnée alors que `tauri.conf.json` l'exige.
3. `Cargo.lock` versionné, et `.gitignore` complété (`src-tauri/target/`, `src-tauri/gen/`).

Commande de build : `npm run build` dans `apps/desktop` (= `tauri build` ; `beforeBuildCommand`
reconstruit le frontend Vite vers `dist/`). Le bundling est désactivé
(`bundle.active = false` dans `tauri.conf.json`) : la compilation produit le binaire seul, pas
d'installateur. L'app n'a pas été lancée (GUI) ; `cargo check` et le build release passent sans
erreur ni warning.

## 8. App desktop connectée à Lean en conditions réelles (commit `a330024`)

Après la compilation réussie, l'app desktop a été lancée et **connectée à Lean avec succès** :
« Connecté à Lean 4 » (Lean 4.36.0), projet démo ouvert, document vérifié
(« Vérifié par Lean 4, 0 erreur »). Quatre problèmes cumulés ont été corrigés (commit `a330024`) :

1. **URL du bridge** : `App.tsx` utilisait `/api/bridge` (relatif), valable uniquement derrière le
   serveur Express — la webview Tauri ne sert pas ce chemin. Correction : détection de
   `__TAURI_INTERNALS__` et bascule vers `http://127.0.0.1:43120/api/bridge`.
2. **CORS/origine** : le middleware de sécurité du bridge rejetait l'origine webview
   `http://tauri.localhost` (ni loopback, ni protocole `tauri:` dans `isOriginAllowed`).
   Correction : `spawn_local_bridge` (dans `apps/desktop/src-tauri/src/lib.rs`) transmet
   `LEAN_BRIDGE_ALLOWED_ORIGINS` avec les variantes Tauri — le bridge reste loopback-only.
3. **Bootstrap cross-site** : `/bootstrap` refusait tout `Sec-Fetch-Site: cross-site`
   (protection CSRF navigateur). Or la webview (`http://tauri.localhost`) appelle le bridge
   (`127.0.0.1:43120`) — structurellement cross-site. Correction
   (`services/lean-bridge/src/httpServer.ts`) : bootstrap cross-site autorisé **uniquement** pour
   les origines Tauri vérifiées ; toute autre origine cross-site reste rejetée 403 (vérifié).
4. **Race au démarrage** : la vérification d'environnement de l'UI s'exécutait avant que le bridge
   spawné asynchronement (`npx tsx`, 1-2 s) soit à l'écoute, et sans retry — l'UI restait bloquée
   sur « Service Lean non installé » sans jamais appeler le bridge. Correction
   (`apps/web/src/App.tsx`) : au montage, `refreshEnvironment` retente jusqu'à 10 fois (1 s
   d'intervalle) ; le bouton « Vérifier environnement » reste immédiat.

Notes d'environnement pour lancer le binaire :

- Lancer depuis la **racine du projet** : le bridge est spawné avec des chemins relatifs
  (`services/lean-bridge/src/cli.ts`) ; sinon la fenêtre s'ouvre sans bridge, silencieusement.
- Dans un shell où `LD_LIBRARY_PATH` pointe vers les bibliothèques embarquées d'une application
  (cas de Vibe Desktop), lancer avec `env -u LD_LIBRARY_PATH -u LD_PRELOAD …` pour éviter un
  échec de chargement de `libstdc++.so.6`.
- Idée d'amélioration UX relevée : le libellé « Service indisponible » correspond en réalité à
  l'état de veille « prêt, aucune session active » — un libellé plus explicite éviterait la
  confusion. De même, résoudre le chemin absolu du projet côté Rust rendrait le lancement
  indépendant du répertoire courant.

## 9. Reste à vérifier

- Le test d'intégration Lean réel reste dépendant de la présence de `lean` dans le PATH : sans
  outilchain, il est ignoré (`skipIf`), ce qui est le comportement attendu.
- Le bundling (`bundle.active = true`) pour produire des installateurs desktop n'a pas été activé ;
  l'app a été validée en exécutant directement le binaire release.

## 10. Onboarding intégré + démo automatique (Phase 2) — commits `1863683`..`e979190`

### 10.1 Ce qui a été livré

- **Visite guidée intégrée à l'app** (`apps/web/src/components/OnboardingTour.tsx`) : carte flottante
  qui surligne les vrais éléments de l'UI (ancres `data-tour`), étapes contextuelles selon l'état
  (connecté, projet ouvert, document ouvert), bilingue FR/EN (section `onboarding` de
  `packages/i18n`), ouverture auto au premier lancement (localStorage `lvl.onboarding.seen`),
  réouvrable via le bouton boussole de la barre d'outils.
- **Mode « Démo automatique »** : l'app clique elle-même les vrais boutons au rythme lent
  (déplacement de curseur ~1 s, pause ~2,5 s après chaque action), avec un **curseur agrandi**
  superposé (flèche bleue + anneau de clic à impulsion unique). L'utilisateur peut arrêter à tout
  moment (« Arrêter la démo »). La démo attend les vrais changements d'état avant de poursuivre
  (connexion LSP, ouverture projet/document, peuplement des déclarations, but interactif affiché).
- **Tests** : `tests/frontend/onboardingTour.test.tsx` (4 scénarios, timers simulés) — suite
  complète 32/32.

### 10.2 Sémantique Lean découverte (important pour la suite)

Vérifié en direct contre le moteur (LSP réel, `$lean/plainGoal`) :

- **Aucun but n'existe** sur la ligne de déclaration d'un théorème, ni au début de la ligne
  `:= by` : `plainGoal` ne rapporte des buts que **sur les lignes de tactic, avant leur
  exécution** (ex. `Basic.lean` : « unavailable » en L4:C0–L4:C16, but `n + 0 = n` avec
  hypothèse `n : Nat` uniquement à l'entrée de la ligne `rfl` L5:C0).
- Conséquence : après sélection d'un théorème dans l'outline, `handleSelectDeclaration` parcourt
  les étapes de chronologie et interroge chaque position d'entrée jusqu'à trouver un but, puis
  affiche ce snapshot et y déplace le curseur (`App.tsx`).
- **`Phase0Demo.lean` (racine) ne contient qu'un import et des commentaires** : `documentSymbol`
  y renvoie légitimement zéro symbole. Les théorèmes sont dans `Phase0Demo/Basic.lean`.
- `getDocumentSymbols` renvoie souvent vide juste après l'ouverture du document (LSP encore en
  train d'indexer) : `selectFile` réessaie pendant ~9 s.
- La fiche d'inspection de sous-expression fonctionne (RPC hover) à la position du but, y compris
  sur des termes d'hypothèses (ex. `Nat` → docString/type renvoyés par le moteur).

### 10.3 Pièges UI découverts pendant le développement de la démo

- Ne jamais recalculer les étapes de la visite à chaque rendu sans `useMemo` : la callback de
  surlignage change d'identité et relance l'effet en boucle (freeze UI).
- Les ancres `data-tour` : certaines sont posées directement sur l'élément interactif
  (`nav-workbench`), d'autres sur un conteneur (`connect-lean`, `open-demo`). La résolution de
  cible de clic passe par `closest('button, [role="button"]')` pour couvrir les deux cas.
- L'anneau de clic utilisait `animate-ping` (infini) : un seul clic paraissait répété.
  Impulsion unique désormais (`animationIterationCount: 1`).

### 10.4 État de validation

- Exécution complète de la démo automatique validée par l'utilisateur sur l'app desktop réelle
  (connecter → ouvrir projet → Basic.lean → sélection théorème → inspection sous-expression →
  graphe de preuve → étape finale).
- Chaîne moteur validée par API (session LSP réelle) : chronologie, état de preuve porteur de but,
  `subexpr-info` à la position du but.
- Reste (hors périmètre actuel) : bundling desktop (installateurs), libellé « Service
  indisponible » trompeur (voir §8), et les éléments du §9.

## 11. Validation locale du commit `2adaee0` (finitions Phase 2 + démarrage Phase 3)

Validation effectuée sur le poste local avec Lean 4.36.0 (épinglé v4.14.0 pour le projet démo)
et la toolchain Rust/Tauri — toutes les deux absentes du conteneur Web de l'agent.

### 11.1 Résultats

| Contrôle                                                                                         | Résultat                                                     |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `npm run typecheck` (racine)                                                                     | ✅ propre                                                    |
| `npm test` (unitaires + sécurité + LSP + UI)                                                     | ✅ 35/35                                                     |
| `npm run format:check` (périmètre officiel)                                                      | ✅ conforme                                                  |
| `npm run test:integration` (Lean réel)                                                           | ✅ 2/2 — session LSP réelle 4.36.0, `Basic.lean` compile     |
| proprement, diagnostics réels sur `ControlledErrors.lean`, et **résolution de la dépendance      |
| `Nat.zero_add`** sur la ligne `rw [Nat.zero_add]` (`dependencies` alimentée, origine `lean-lsp`) |
| `npm --prefix apps/desktop run build`                                                            | ✅ 4 installateurs générés : DEB (3,39 Mio), RPM (3,40 Mio), |
| AppImage (92,98 Mio), tar.gz pacman. Le DEB embarque `lean-bridge.cjs` (1,4 Mio) et les          |
| ressources `lean/examples/phase0-demo` sous `usr/lib/Lean Visual Lab/`                           |
| App desktop relancée depuis le nouveau binaire                                                   | ✅ bridge opérationnel (`/health` → `phase: 2`)              |

### 11.2 Vérification Phase 3 par API (session LSP réelle)

- `POST /proof-timeline` renvoie bien `timeline.graph` avec la nouvelle structure :
  `branches[]` (`goalKey`, `mvarId`, `parentGoalKey`, `bornAtStepIndex`, `closedAtStepIndex`,
  `status`), nœuds avec `addedHypotheses`/`removedHypotheses`, `maxBranchWidth`.
- La chaîne complète (chronologie → but → `subexpr-info` par RPC hover) reste fonctionnelle
  après les changements (retesté sur `Phase0Demo/Basic.lean`).

### 11.3 Remarques pour l'agent (rien de bloquant)

- `npx prettier --check .` depuis la racine (périmètre élargi) signale 12 fichiers non formatés :
  docs Markdown (`DATA_MODEL.md`, `PHASE_3.md`, `THREAT_MODEL.md`…), `lake-manifest.json`,
  `vitest.config.ts`, `src/index.css`, `src/main.tsx`, `apps/desktop/README.md` et
  `tests/frontend/webApp.test.tsx`. Le périmètre officiel (`format:check`) est propre : aucun
  reformatage massif appliqué pour éviter le bruit dans le dépôt, à harmoniser si souhaité.
- Sonde API ad hoc sur `implication_demo` avec des positions approximatives : un nœud de graphe a
  repris le texte du commentaire doc `/-- … -/` comme libellé, et un autre s'est libellé « L14 ».
  Probablement lié aux positions d'essai (hors lignes de tactic), mais à surveiller si cela
  apparaît en conditions réelles depuis l'UI.
