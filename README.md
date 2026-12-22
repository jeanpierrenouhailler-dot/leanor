# Lean Visual Lab — version 0.2.0

Application publique d'exploration et de visualisation pédagogique des preuves formelles produites par **Lean 4**.

> **Règle d'autorité formelle** : Lean 4 est le seul moteur autorisé à confirmer la validité d'une preuve. L'application ne simule jamais une vérification formelle et distingue explicitement les réponses issues de Lean 4, les données dérivées, les exemples statiques et les futures propositions IA.

## État du projet

- **Phase 0 — Fondation** ✅ : bridge Lean (`services/lean-bridge`), serveur Express + WebSocket, démonstrateur web.
- **Phase 1 — Visualisation interactive & Workspace Trust** ✅ : `ProofFlowVisualizer` (chronologie de tactiques jouable), cycle RPC complet (`connect`/`keepAlive`/`release`), suivi `fileProgress`, workspace trust (lecture seule par défaut, approbation explicite des projets externes).
- **Phase 2 — Arbres de preuve & inspection de sous-expressions** ✅ : symboles de document via `textDocument/documentSymbol`, inspection de sous-expressions via Lean RPC (`infoToInteractive`) avec repli `hover`, diffs de contexte par étape, graphe d'arbre de preuve ramifié (`ProofTreeGraph`), onboarding intégré avec mode démo automatique.
- **Phase 3 — Dépendances réelles & arbre de buts `mvarId`** ✅ : résolution réelle des dépendances Lean (`textDocument/definition` + `hover`, classées `lean-lsp` sans invention, signatures dépliables, étapes référençantes), théorème ramifié réel dans le projet démo (`and_intro_demo`), arbre de buts par `mvarId`/case (`ProofGoalBranch`), sélection d'une branche synchronisée avec la chronologie et l'éditeur, bannière « but fermé », état « non résolu » explicite en cas d'échec LSP.
- **Après la phase 3** : assistant pédagogique IA OpenRouter (`:free` uniquement, facultatif), bibliothèque Mathlib à la demande, parcours guidé (`GuidedWorkflow`), exemples progressifs (`ProgressiveExamples.lean`), niveaux d'affichage progressif, et durcissement complet de l'audit (sécurité, versionnage LSP, accessibilité).
- **Explorateur de validation (version 0.2.0, 21 décembre 2026)** ✅ : carte de ce que Lean a observé pour un théorème, un fichier ou le projet, avec dépendances, axiomes, étapes de la validation, exports, comparaison de versions conservées après la fermeture, explications de l'IA et widgets `ProofWidgets4` (HTML et SVG seulement).

Dernière version : [v0.2.0](https://github.com/jeanpierrenouhailler-dot/leanor/releases/tag/v0.2.0), paquet Debian/Ubuntu (amd64). Ce qui reste à faire est listé dans `CONTEXT.md`.

Voir `docs/specifications/PHASE_{0..3}.md` pour les spécifications détaillées, `docs/reports/` pour les comptes rendus d'audit et de validation locale, ainsi que `CONTRIBUTING.md`, `SECURITY.md` et `docs/RELEASE_READINESS.md`.

## Fonctionnalités principales

- **Connexion à un vrai moteur Lean 4** : session LSP (`lean --server`) pilotée par le bridge Node, état de preuve interrogé en direct (`$/lean/plainGoal`, RPC `Lean.Widget`).
- **Chronologie de preuve interactive** : étapes de tactiques avec lecture/pause, synchronisation du curseur, diffs d'hypothèses et de buts entre étapes.
- **Graphe d'arbre de preuve** : vue linéaire ou ramifiée, branches identifiées par `mvarId`, clic sur une branche pour inspecter son but.
- **Inspection de sous-expressions** : type, forme explicite et documentation renvoyés par Lean RPC / hover au survol d'un terme.
- **Contour de document autoritatif** : théorèmes et définitions listés via `documentSymbol`, jamais devinés côté client.
- **Explorateur de validation** : carte interactive d'un théorème (buts, tactiques, branches, verdict), construite uniquement à partir des réponses de Lean, avec la provenance de chaque relation, analyse à la demande de ses dépendances et axiomes, étapes de sa validation jusqu'au noyau, cartes du projet et de ses fichiers, recherche, filtres et mini-carte, exports SVG, PNG et JSON, comparaison avec les versions précédentes, explication d'un élément par l'IA, toujours marquée comme proposition ([spécification](docs/specifications/VALIDATION_FLOW_MAP.md)).
- **Widgets Lean** : dans l'espace de travail, le contenu HTML et SVG de `ProofWidgets4` (`#html`, `HtmlDisplay`, panneaux de preuve) s'affiche à la ligne du curseur, sans exécuter de JavaScript ([spécification](docs/specifications/LEAN_WIDGETS.md)).
- **Parcours guidé & verdict visuel** : panneau d'aide contextuelle en 6 étapes (masqué par défaut, à afficher dans Paramètres → « Parcours guidé » ; déplaçable, surbrillance en direct, retour en arrière), badge de verdict vert/rouge dans la barre d'éditeur, distinction claire des fichiers de configuration (`lakefile.toml`, `lean-toolchain`…) non exécutables et garde-fou de 3 min sur l'attente LSP.
- **Bibliothèque Mathlib** : catalogue curaté de théorèmes réels par domaine, création à la demande d'un projet isolé `mathlib-demo` dans `LEAN_WORKSPACE_ROOT`, fichier `MathlibDemo/Catalogue.lean` livré avec les 18 théorèmes prêts à l'emploi (bouton « Ouvrir les exemples »), et rapatriement vérifié par Lean + Mathlib dans l'éditeur.
- **Documentation & infobulles bilingues** : page Documentation intégrée (Glossaire de 24 termes + Encyclopédie Lean en 6 chapitres) et infobulles pédagogiques sur chaque contrôle, ainsi qu'une visite guidée avec mode démo automatique (réouvrable via le bouton boussole).
- **Gestion dynamique des projets** : liste filtrable de tous les projets de `LEAN_WORKSPACE_ROOT`, enregistrement du fichier courant (projets utilisateur approuvés), renommage et suppression avec confirmations, et repli de détection directe sur `~/.elan/toolchains/*/bin`.
- **Ouverture non destructive** : le projet de démonstration est protégé (`trusted-demo`) et les projets Lean externes sont ouverts en lecture seule avec approbation de confiance explicite (modale) avant toute session ou écriture.
- **Application Desktop Tauri 2** : paquet Debian/Ubuntu publié avec chaque version, embarquant le bridge bundle et le projet de démonstration ; Tauri sait aussi produire RPM, AppImage et pacman.

## Prérequis

- **Node.js** `>= 22` et **npm** `>= 10` (ou `pnpm` via `corepack`).
- **Lean 4 / Elan / Lake** (optionnel pour démarrer l'interface, **indispensable** pour la vérification formelle réelle et les tests d'intégration Lean).
- **Rust / Cargo + WebView système** (uniquement pour compiler l'application Desktop Tauri 2).

## Installation de Lean 4 (Elan)

```bash
curl https://elan.lean-lang.org/elan-init.sh -sSf | sh
source "$HOME/.elan/env"
elan --version
lean --version
lake --version
```

## Installation et configuration

```bash
npm install
cp .env.example .env
```

Variables disponibles dans `.env` :

- `LEAN_BRIDGE_HOST` : adresse de boucle locale par défaut (`127.0.0.1`).
- `LEAN_BRIDGE_PORT` : port du démon autonome (`43120`).
- `LEAN_WORKSPACE_ROOT` : répertoire autorisé supplémentaire pour l'inspection non destructive de projets Lean (par défaut seul `lean/examples` est accessible).
- `LEAN_BRIDGE_ALLOWED_ORIGINS` : origines HTTP supplémentaires autorisées.
- `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` : clés du **l'assistant pédagogique IA** (facultatif, modèles gratuits OpenRouter uniquement) ; configurable aussi dans les Paramètres de l'application (mémoire du bridge, jamais persistée).

## Assistant pédagogique IA (OpenRouter, gratuit)

L'application intègre un assistant IA **pédagogique et honnête** : il explique les buts, hypothèses et tactiques à partir des données réellement renvoyées par Lean 4, mais **ne vérifie jamais rien** — toute sortie IA est tracée `origin: 'ai-proposal'`, `isFormalProof: false` et affichée avec un avertissement explicite. Seuls les modèles gratuits OpenRouter (ids `:free`) peuvent être utilisés ; la liste est récupérée dynamiquement (prix d'entrée et de sortie nuls) et aucune clé n'est jamais écrite sur disque ni renvoyée par l'API.

Configuration : Paramètres → « Assistant pédagogique (IA OpenRouter) » (clé + modèle), ou `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` dans `.env`.

## Lancement Web

Démarre le serveur Express (hébergeant `/api/bridge` + WebSocket) et Vite sur le port `3000` :

```bash
npm run dev
```

Build de production :

```bash
npm run build
npm run build:bridge   # bundle autonome du bridge : dist-bridge/lean-bridge.cjs
```

## Installer l'application de bureau (Debian/Ubuntu)

Téléchargez `Lean.Visual.Lab_0.2.0_amd64.deb` depuis la [page de la version](https://github.com/jeanpierrenouhailler-dot/leanor/releases/tag/v0.2.0), puis :

```bash
sudo apt install ./Lean.Visual.Lab_0.2.0_amd64.deb
```

Le paquet remplace une version 0.1.x. L'application se lance depuis le menu ou avec `lean-visual-lab-desktop`. Elle a besoin de Node.js pour son service et de Lean 4 (elan) pour vérifier les preuves. Les projets Mathlib sont créés dans `~/.local/share/LeanVisualLab/workspace`.

## Lancement Desktop (Tauri 2)

Depuis un environnement disposant de Rust (`rustc`, `cargo`) et des bibliothèques WebView du système (voir `apps/desktop/README.md`) :

```bash
npm --workspace=@lvl/desktop run dev     # développement
npm --prefix apps/desktop run build      # installateurs (bundle Tauri activé)
```

En mode packagé, le shell Tauri lance `node <resource_dir>/lean-bridge.cjs` (bridge bundle embarqué + ressources `phase0-demo`), même sur un ordinateur qui contient aussi le dépôt ; `LEAN_VISUAL_LAB_ROOT` permet de lui faire utiliser les sources. Une compilation de développement utilise les sources du dépôt avec `node --import tsx`.

Pour ne produire que le paquet Debian, sans réseau :

```bash
cd apps/desktop && node ../../node_modules/.bun/@tauri-apps+cli@2.13.1/node_modules/@tauri-apps/cli/tauri.js build --bundles deb -- --offline --locked
```

## Configurer et tester le projet Lean de démonstration

Le projet isolé se trouve dans `lean/examples/phase0-demo` (statut `trusted-demo`, les théorèmes pédagogiques sont dans `Phase0Demo/Basic.lean` et les 4 exemples progressifs dans `Phase0Demo/ProgressiveExamples.lean`) :

```bash
cd lean/examples/phase0-demo
lake build
```

Pour tester le prototype de récupération d'état de preuve directement avec un moteur Lean installé :

```bash
npm run spike:proof
```

## Exécution des tests et vérifications

```bash
npm run lint              # typecheck TypeScript
npm run format:check      # Prettier (périmètre officiel)
npm test                  # suite complète (unitaires, sécurité, frontend, intégration)
npm run test:unit
npm run test:security
npm run test:frontend
npm run test:integration  # vrai serveur LSP Lean 4 (résolution de dépendances, timelines)
```

Note : `tests/integration` exécute des tests contre un vrai serveur LSP `lean --server` lorsqu'il est installé, et signale explicitement les tests ignorés lorsque `lean` est absent de l'environnement.

## Limitations connues

- L'assistant pédagogique OpenRouter (modèles gratuits `:free`) explique uniquement le contexte réel Lean 4 sans jamais vérifier de preuve.
- Le scan récursif de `LEAN_WORKSPACE_ROOT` explore jusqu'à 4 niveaux de sous-dossiers (en ignorant `.lake`, `.git`, `node_modules`, `build` et `target`).
- Widgets `ProofWidgets4` : le contenu HTML et SVG (`#html`, `HtmlDisplay`) est affiché dans l'espace de travail ; les widgets qui ont besoin de leur JavaScript (`InteractiveExpr`, `PenroseDiagram`…) sont seulement nommés, et le Markdown reste brut (`docs/specifications/LEAN_WIDGETS.md`).
- L'historique des versions est lié au chemin du projet ; les explications de l'IA ne durent que le temps de la session.
- Pas de paquet Windows ni macOS pour la version 0.2.0 (la 0.1.3 Windows est expérimentale).
- La compilation Desktop Tauri requiert un environnement équipé de Rust et des SDK natifs Linux/Windows/macOS.
- Licence : MIT (`LICENSE`).

## Dépannage

- **« Service Lean non installé »** : installez `elan` puis exécutez `lake build` dans `lean/examples/phase0-demo` pour télécharger la toolchain `v4.14.0`.
- **« Origine non autorisée » (`403`)** : vérifiez `LEAN_BRIDGE_ALLOWED_ORIGINS` et accédez via `http://localhost:3000`.
- **« Chemin hors répertoire autorisé » (`403`)** : configurez `LEAN_WORKSPACE_ROOT` avec le chemin absolu du dossier contenant vos projets Lean.
- **Desktop : échec de chargement `libstdc++.so.6`** : lancer le binaire avec `env -u LD_LIBRARY_PATH -u LD_PRELOAD` (pollution d'environnement par le bureau hôte).
