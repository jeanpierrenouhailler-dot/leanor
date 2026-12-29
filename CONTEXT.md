# CONTEXT — Lean Visual Lab

Document de contexte à jour, destiné aux contributeurs humains et aux agents (cloud ou local). Dernière mise à jour : **2026-12-27** (release 0.3.1 publiée).

**État** : la version **0.3.2** est préparée le 29 décembre 2026 : logo de l’application (`docs/assets/brand/`), README illustré de captures réelles (`docs/assets/screenshots/`), vitrine en ligne sur https://leanor.pages.dev (Cloudflare Pages, `npm run landing:deploy`), tutoriel vidéo (`video/`), vérification des mises à jour par l’API publique de GitHub (dépôt public). Son paquet `Lean.Visual.Lab_0.3.2_amd64.deb` est construit localement (sha256 `ac1e42e387d56ee2379518530c06af6e23daaa055173172aeb2db4fd8e235d93`) ; il est joint à la release GitHub `v0.3.2` avec son `.sha256`, et s’installe en une commande avec `curl -fsSL https://leanor.pages.dev/install.sh | sh` (script `apps/landing/public/install.sh`, prêt pour de futurs paquets macOS et Windows). Avant elle, la version **0.3.1** a été publiée le 27 décembre 2026 comme release GitHub `v0.3.1`, avec le paquet `Lean.Visual.Lab_0.3.1_amd64.deb` (Debian amd64, sha256 `f8214f915b3004616b65ef637307bd4d296c736a347efe5ea05aef8a8d8e1b74`) et son fichier `.sha256`. Le paquet a été construit localement puis envoyé directement avec GitHub CLI, sans runner GitHub Actions. La version **0.3.0** précédente a été publiée le 26 décembre 2026 (paquet `Lean.Visual.Lab_0.3.0_amd64.deb`, sha256 `65dc22164cf5bd48173350ba787bc148c6ece3211bf159252927ef9978d33e74`). La 0.3.0 contient tout ce qui a été fait depuis la 0.2.0 du 21 décembre 2026 :

- le parcours guidé masqué par défaut et les exemples Mathlib prêts à l’emploi (commit `095eabe`, 22 décembre 2026) ;
- le menu « Guides » (commit `cbaf616`, 23 décembre 2026) ;
- l’aide contextuelle sur chaque écran (commit `4151d47`, 24 décembre 2026) ;
- la recherche dans tout Mathlib (`3e00048`) et la recherche par forme d’énoncé avec Lean (`dcced40`), 24 décembre 2026 ;
- le tutoriel « Les Fondamentaux de Lean » (commit `927414c`, 24 décembre 2026) ;
- l’index alphabétique des théorèmes de la Bibliothèque (commit `0a297a5`, 24 décembre 2026) ;
- les modifications non enregistrées protégées et la phase 5.1, sections 1 à 7 (25 décembre 2026) ;
- le **cockpit de preuve** de l’Explorateur, phase 6 (commit `52ea225`, 26 décembre 2026) ;
- la création de projet, le nouveau fichier et le partage du Mathlib de `mathlib-demo` (`ee4a748`, `ca8d74a`) ;
- la chronologie gardée entre deux sessions, le cockpit du projet, l’export du cockpit et la finition visuelle de la phase 5.1, section 9 (commit de la release, 26 décembre 2026).

**Application installée chez le mainteneur** : le paquet **publié** `0.3.0`, installé par le mainteneur le 26 décembre 2026 au soir (`sudo apt install ./…/v0.3.0/Lean.Visual.Lab_0.3.0_amd64.deb`, mot de passe tapé par lui). Vérifié par l'agent : `dpkg -s lean-visual-lab` donne `0.3.0`, et `/usr/bin/lean-visual-lab-desktop` (16:54:21) a le même sha256 que le binaire du paquet publié (`94dd84d3…9fd9`). Aucun agent ne l'a lancé (cela ouvrirait une fenêtre chez le mainteneur) : ses retours sur cette version sont attendus.

Le paquet actuellement installé chez le mainteneur est la 0.3.0 ; la 0.3.1 est publiée mais pas encore installée. Ne pas considérer la vitrine comme déployée : aucun hébergement public n'est configuré.

## 1. Qu'est-ce que ce projet ?

« Lean Visual Lab » est une application d'exploration et de visualisation pédagogique des preuves formelles **Lean 4** : chronologie de tactiques jouable, graphe d'arbre de preuve ramifié, inspection de sous-expressions, contour du document et Explorateur de validation. Toutes les données formelles proviennent d'un vrai moteur Lean 4 via LSP et RPC.

### Règles non négociables

1. **Autorité formelle** : Lean 4 est le seul moteur autorisé à confirmer une preuve. Les données sont tracées par origine (`lean-lsp`, `lean-rpc`, `lean-cli`) ; les exemples pédagogiques statiques sont marqués `origin: 'static-example'` et `isFormalProof: false` ; l'IA est marquée `origin: 'ai-proposal'`. On n'invente jamais d'entrée, de dépendance, de relation ni d'étape quand Lean ne répond rien : on affiche « non observable » ou « non résolu ».
2. **Ouverture non destructive** : aucun fichier source utilisateur n'est modifié automatiquement. Les projets externes sont en lecture seule, avec approbation de confiance explicite (workspace trust) avant toute session Lean. Seule exception documentée : `MathlibDemo/Catalogue.lean` est **créé** dans `mathlib-demo` s'il manque, jamais écrasé.
3. **Honnêteté des états** : l'absence de binaires (`lean`, `cargo`…) est signalée, jamais simulée. Un test non exécuté n'est jamais déclaré réussi.
4. **Sécurité** : on n'affaiblit aucune protection (CSP du bureau `default-src 'self'`, authentification Bearer, contrôle d'origine, confinement des chemins). Aucune clé d'API réelle n'est saisie par un agent : le mainteneur entre lui-même sa clé OpenRouter.
5. **Bilinguisme** : toute chaîne visible existe en FR et en EN (parité vérifiée par les tests).

## 2. Architecture

Monorepo npm (workspaces `apps/*`, `packages/*`, `services/*`) :

- `apps/web` — frontend React/TypeScript (Vite, Tailwind 4) : accueil, atelier de preuve, `GuidedWorkflow` (6 étapes déplaçables, masqué par défaut), `VerificationBadge`, `MathlibLibraryView` (avec « Ouvrir les exemples »), `ExplorerView`, `DocsView` (glossaire + encyclopédie), `MathlibSearchPanel` (recherche dans tout Mathlib, dans la Bibliothèque), `MathlibAlphabetPanel` (index alphabétique des théorèmes), `MathlibDeclarationItem` (ligne de résultat partagée par la recherche et l'index), `MathlibPatternPanel` (recherche par forme d’énoncé avec Lean), `GuidesView` (menu « Guides », guides de mise en œuvre), `LearnView` (menu « Fondamentaux », tutoriel), `ScreenTour` (aide contextuelle de chaque écran et carte de première visite), `AiAssistantCard`, `SettingsModal` (apparence, parcours guidé, aide à la première visite, OpenRouter, mises à jour et « État du système ») et visite guidée avec démo automatique. Ajouts de la 0.3.0 : `CreateProjectCard` (Accueil, créer un projet), `NewProjectFileForm` (nouveau fichier), `UnsavedChangesModal` (modifications non enregistrées), `ProofCockpit` (conteneur du cockpit, dans `ExplorerView`), et les modules `useAnalysisJournal.ts` (journal du cockpit, gardé), `useFileObservations.ts` (dernière carte lue de chaque fichier), `cockpitReport.ts` (rapport Markdown et contenu des exports du cockpit). Ajouts de la 0.3.1 : `useAppUpdates.ts`, `AppUpdateBanner.tsx` et `releasePage.ts` ; la dernière release est lue sur l’API publique de GitHub (`releases/latest`), dans le navigateur comme dans le bureau, sans compte ni GitHub CLI depuis que le dépôt est public (29 décembre 2026).
- `apps/desktop` — shell Tauri 2 (`src-tauri/src/lib.rs`) ; lance le bridge en arrière-plan : `node <resource_dir>/lean-bridge.cjs` pour une version installée (même si le dépôt est présent), `node --import tsx` pour une compilation de développement ou avec `LEAN_VISUAL_LAB_ROOT`. Fermer la fenêtre arrête le bridge, Lean et libère le port `43120`.
- `services/lean-bridge` — bridge Node (Express + WebSocket, port `43120` en autonome) : sessions LSP (`lean --server`, 2 sessions simultanées au maximum), RPC Lean (`$/lean/rpc/*`), API REST `/api/bridge/*` (Bearer), contrôle d'origine et d'hôte, confinement des chemins, Mathlib (`mathlib.ts` : statut, préparation, annulation, écriture de `Catalogue.lean` ; `mathlibSearch.ts` : index des déclarations lues dans les sources de Mathlib, recherche, index alphabétique des théorèmes (`buildAlphabetIndex`) et extraits de source ; `mathlibPattern.ts` : recherche par forme d’énoncé avec `#find`, dans un document caché de la session), OpenRouter `:free` (`openRouter.ts`), projets (scan, enregistrement, renommage, suppression), Explorateur (`proofFlow.ts`, `dependencyProbe.ts`, `projectGraph.ts`, `validationStages.ts`), widgets (`leanWidgets.ts`), création de projet (`projectCreation.ts` : `ProjectCreator`, modes `download` / `share` / `none`, un seul travail à la fois), détection d'outils avec repli sur `~/.elan/toolchains/*/bin` (`detector.ts`).
- `packages/proof-model` — types partagés (`ProofTimeline`, `ProofStep`, `Goal`, `ProofGraph`, `ProofGoalBranch`, carte de validation…), `buildValidationFlow.ts`, `compareFlows.ts`, et **le catalogue Mathlib** (`mathlibCatalog.ts` : 18 entrées, `MATHLIB_CATALOG_FILE`, `catalogTheoremName`, `buildMathlibCatalogFile`), partagé par l'interface et le bridge. Ajouts de la 0.3.0 : `proofAnalytics.ts` (modèle du cockpit d'une déclaration, journal, `sessionGroups`), `projectCockpit.ts` (cockpit du projet, observations de fichiers), `cockpitExport.ts` (schéma `lean-visual-lab/cockpit@1`), `analysisEnvironment.ts` (comparaison de l'environnement Lake), `factories.ts` (`NO_GOAL_AT_CURSOR`).
- `packages/i18n` — traductions **FR/EN** (`translations.ts`, `flowTranslations.ts` pour l'Explorateur, `guideTranslations.ts` pour les Guides, `screenTourTranslations.ts` pour l'aide de chaque écran, `learnTranslations.ts` pour le tutoriel et ses entrées de glossaire, `learnExamples.ts` pour son code Lean, `learnRecorded.json` pour les réponses de Lean, écrites par le script ; ajouts de la 0.3.0 : `cockpitTranslations.ts`, `projectCreationTranslations.ts`, et `plural.ts` : `fill(modèle, valeurs)` et `pluralForm`, formes séparées par `|`, « one|other » ou « zero|one|other », choisies d'après `count`).
- `packages/ui`, `packages/visualizations`, `packages/math-renderer`, `packages/lean-protocol` — composants (`InfoTip`, `Button`), visualiseurs (`ProofFlowVisualizer`, `ProofTreeGraph`, `ValidationFlowMap`, et `ProofCockpit/` : `VerdictCard`, `PipelineChart`, `GoalChart`, `TacticChart`, `DependencyChart`, `EventTimeline`, `SummaryPanel`, `ProjectOverview`, `CockpitExportMenu`, graphiques SVG écrits à la main, sans dépendance), rendu mathématique, protocole LSP/RPC.
- `lean/examples/phase0-demo` — projet de démonstration isolé (`trusted-demo`, Lean `v4.14.0`) : `Phase0Demo/Basic.lean` (**ne jamais décaler ses lignes**, des tests en dépendent), `Phase0Demo/ProgressiveExamples.lean` ; l'entrée `Phase0Demo.lean` importe les deux sans symbole propre.
- `lean/examples/fundamentals` — projet Lean **généré** (`npm run tutorial:export`) avec les exemples du tutoriel : `lakefile.lean` (Mathlib fixé au commit vérifié), `Fondamentaux/` (compile sans erreur), `Enonces/` (exercices avec `sorry`), `Erreurs/` (refusés par Lean). Jamais construit avec `lake` par un agent (il téléchargerait Mathlib).
- `scripts/fundamentals/` — `leanCheck.ts` (compile chaque exemple avec `lean --json`, relève les états de preuve avec `trace_state`, compare à `learnRecorded.json`), `cli.ts` (`npm run tutorial:check`, `-- --record`), `export.ts` (`npm run tutorial:export`).
- `server.ts` — serveur web de développement (Express + Vite + bridge), port **`3000` codé en dur**.
- `docs/` — spécifications (`specifications/PHASE_{0..3}.md`, `VALIDATION_FLOW_MAP.md`, `LEAN_WIDGETS.md`), ADR, architecture, modèle de menace, rapports (`reports/`), `RELEASE_READINESS.md`.
- `tests/` — `unit`, `frontend`, `security`, `integration` (vrai Lean), `e2e` (Chromium + vrai Lean, aide `browser.mjs`), `fixtures`.

## 3. Ce qui a été fait (chronologie complète)

| Phase | Périmètre                                                                                                 | État                 |
| ----- | --------------------------------------------------------------------------------------------------------- | -------------------- |
| 0     | Fondation technique, Lean Bridge, validation LSP                                                          | ✅ Terminée          |
| 1     | Visualisation interactive, cycle RPC, workspace trust, WebSocket temps réel                               | ✅ Terminée          |
| 2     | Symboles de document, inspection de sous-expressions, diffs d'étapes, arbre de preuve ramifié, onboarding | ✅ Terminée          |
| 3     | Résolution réelle des dépendances Lean, arbre de buts par `mvarId`/case, branches interactives            | ✅ Terminée          |
| —     | Explorateur de validation, phases 1 à 4, et compléments                                                   | ✅ Publié en 0.2.0   |
| —     | Version 0.2.0                                                                                             | ✅ Publiée (21 déc.) |
| —     | Parcours guidé masqué par défaut, exemples Mathlib prêts à l'emploi                                       | ✅ Publié en 0.3.0   |
| —     | Menu « Guides » (guide Fermat/Beal, documentation seule)                                                  | ✅ Publié en 0.3.0   |
| —     | Aide contextuelle sur chaque écran                                                                        | ✅ Publiée en 0.3.0  |
| —     | Recherche dans tout Mathlib, index alphabétique, recherche par forme d'énoncé (`#find`)                   | ✅ Publiés en 0.3.0  |
| —     | Tutoriel « Les Fondamentaux de Lean » (menu « Fondamentaux »)                                             | ✅ Publié en 0.3.0   |
| —     | Modifications non enregistrées signalées et protégées                                                     | ✅ Publiées en 0.3.0 |
| 5.1   | Sections 1 à 5 (P0 noyau et Lake, P1 `mutual`, couverture, cas Lean 4)                                    | ✅ Publiées en 0.3.0 |
| 5.1   | Section 6 (performances, invalidation) ; le cache de la sonde reste à décider                             | ✅ Publiée en 0.3.0  |
| 5.1   | Section 7 (mini-carte accessible)                                                                         | ✅ Publiée en 0.3.0  |
| 5.1   | Section 8 (Windows et macOS)                                                                              | ⏳ À faire           |
| 5.1   | Section 9 (finition visuelle) ; reste : encadrés « Exemple statique »                                     | ✅ Publiée en 0.3.0  |
| 6     | Cockpit de preuve, chronologie gardée, cockpit du projet, export                                          | ✅ Publiés en 0.3.0  |
| —     | Créer un projet (dont le partage du Mathlib de `mathlib-demo`), nouveau fichier                           | ✅ Publiés en 0.3.0  |
| —     | Version 0.3.0                                                                                             | ✅ Publiée (26 déc.) |

### 13 décembre 2026 — Fondation (phase 0)

- Monorepo, bridge Lean (`lean --server` piloté en LSP), serveur Express + WebSocket, démonstrateur web, projet `phase0-demo`.

### 14 décembre 2026 — Phases 1 à 3 et premières aides

- **Phase 1** : `ProofFlowVisualizer`, cycle RPC (`connect` / `keepAlive` / `release`), suivi `$/lean/fileProgress`, workspace trust, attente stabilisée des diagnostics (`waitForDiagnostics`).
- **Phase 2** : `documentSymbol`, inspection de sous-expressions (`infoToInteractive`, repli `hover`), diffs de contexte, `ProofTreeGraph`, visite guidée intégrée avec démo automatique et curseur agrandi.
- **Phase 3** : dépendances réelles (`textDocument/definition` + `hover`, classées `lean-lsp`), théorème ramifié `and_intro_demo`, arbre de buts par `mvarId`, bannière « but fermé », état « non résolu ».
- **Application de bureau** : première compilation Tauri sous Linux, connexion réelle de la WebView au bridge.
- **Assistant IA OpenRouter** (`:free` seulement, clé en mémoire du bridge, contexte délimité `<lean_context>` / `<learner_question>`), étapes IA dans la visite guidée.
- **Infobulles, glossaire et encyclopédie Lean** bilingues.
- **Bibliothèque Mathlib** : catalogue par domaine, projet `mathlib-demo` créé à la demande, rapatriement vérifié par Lean.
- **Parcours guidé** (`GuidedWorkflow`) : 6 étapes cliquables, déplaçable ; badge de verdict près de l'éditeur ; fichiers de configuration distingués ; garde-fou de 3 minutes sur l'attente LSP.
- **Panneau de projets dynamique**, « État du système » déplacé dans Paramètres, détails techniques retirés de l'interface quotidienne. « Connecter Lean » démarre seulement le moteur.

### 15 décembre 2026 — Audit et durcissement

- Récupération quand le worker Lean ferme un document (`-32801`) dans toutes les requêtes, vérification stricte des versions de diagnostics, défense contre le DNS rebinding (`HOST_NOT_ALLOWED`), `trustProxy` explicite, `WORKSPACE_ROOT_PROTECTED`, durcissement de `saveProjectFile` (1 Mio, sans liens symboliques ni dossiers cachés).
- Modales de renommage et de suppression de projet, niveaux d'affichage (`discovery` / `intermediate` / `expert`), navigation clavier, zoom et pliage de l'arbre, bannière de sous-expression obsolète.
- **Licence MIT** choisie par le mainteneur. Rapports : `docs/reports/IMPROVEMENT_AUDIT.md`, `IMPROVEMENT_IMPLEMENTATION.md`, `REMAINING_ISSUES.md`, `TEST_RESULTS.md`.

### 19 décembre 2026 — Versions 0.1.1 à 0.1.3

- 0.1.1 (Linux), 0.1.2 (démarrage du bridge sous Windows, icône `.ico`), 0.1.3 (Node.js trouvé quand l'application est ouverte depuis le Finder sur macOS).

### 19 – 21 décembre 2026 — Explorateur de validation

- **Phase 1 (MVP, validé le 19 décembre)** : carte d'un théorème (`proofFlow.ts`, `buildValidationFlow.ts`, `ValidationFlowMap`), statuts calculés côté bridge, provenance de chaque relation.
- **Phase 2 (validée le 20 décembre)** : dépendances et axiomes (`dependencyProbe.ts`, `dependencyAnalysis.ts`, `attachDependencies.ts`), cartes du projet et des fichiers (`projectGraph.ts`, navigation Projet › Fichier › Élément).
- **Phase 3 (validée le 20 décembre)** : étapes de la validation jusqu'au noyau, seconde vérification par le noyau (`validationStages.ts`, `StageBand.tsx`).
- **Phase 4 (validée le 20 décembre, trois lots)** : recherche, filtres, mini-carte, niveaux ; exports SVG/PNG/JSON (`exportMap.ts`) et comparaison de versions (`compareFlows.ts`) ; explications IA d'un élément (`flowAiContext.ts`, `FlowAiExplanation.tsx`).
- **Compléments (21 décembre)** : historique des versions conservé (IndexedDB, `versionHistory.ts`), explications IA jointes aux exports, widgets `ProofWidgets4` déclaratifs (HTML et SVG, sans JavaScript, `leanWidgets.ts`). Un vrai widget `ProofWidgets4` a été essayé dans l'application.
- Corrections : sessions Lean orphelines arrêtées, lots vides plus lus comme des verdicts, téléchargements acceptés par l'application de bureau, version de Lean réellement utilisée affichée, encadré « Exemple statique » corrigé.
- Rapports : `docs/reports/VALIDATION_FLOW_MAP_*.md`.

### 21 décembre 2026 — Version 0.2.0

- Release GitHub `v0.2.0` (dépôt privé) avec `Lean.Visual.Lab_0.2.0_amd64.deb`, essayée sous Debian 13 (Lean, widget réel, Explorateur, dépendances, export PNG).
- Correction de dernière minute : l'application installée utilisait le bridge du dépôt quand celui-ci était présent ; elle utilise maintenant toujours celui de son paquet.

### 22 décembre 2026 — Non publié (commit `095eabe`, poussé sur `main`)

- **Parcours guidé masqué par défaut** : réglage « Parcours guidé : Affiché / Masqué » dans Paramètres (sous « Apparence »), mémorisé dans `localStorage` (`lvl.guidedWorkflow.visible`, `'1'` ou `'0'`). La visite guidée (boussole) n'est pas concernée.
- **Exemples Mathlib prêts à l'emploi** : le catalogue a été déplacé de `apps/web` vers `packages/proof-model/src/mathlibCatalog.ts`. Le bridge en génère `MathlibDemo/Catalogue.lean` : `import Mathlib`, puis pour chacun des 18 théorèmes le `#check` de l'énoncé Mathlib et un `theorem exemple_<id>` qui l'utilise, dans `namespace MathlibDemo.Catalogue`. Le fichier est écrit à la préparation, ou une seule fois pour un projet déjà prêt s'il manque (`flag: 'wx'`), jamais écrasé ; `/mathlib/status` renvoie `catalogFile`. La page Bibliothèque affiche « Ouvrir les exemples », qui ouvre le projet puis le fichier.
- **Vérifications réelles** : Lean 4.37.0-rc2 + Mathlib compile le fichier généré sans erreur ni avertissement (18 `#check` affichés) ; lint, format, build et build du bridge OK ; 303 tests unitaires/frontend/sécurité et les groupes d'intégration (8, 32 et 12) passent ; dans Chromium, « Ouvrir les exemples » → Connecter → Synchroniser donne 18 déclarations et « Vérifié par Lean 4 (0 erreur) » (sur une copie de `mathlib-demo`, l'original n'a pas été modifié).
- **Paquet local** `Lean.Visual.Lab_0.2.0+095eabe_amd64.deb` (non publié) construit, installé par le mainteneur ; l'application installée a créé `Catalogue.lean` dans le vrai `mathlib-demo`. Le mainteneur a validé : « Ça marche ».
- README réécrit (icônes, tableaux, sommaire), CONTEXT et CHANGELOG mis à jour.

### 23 décembre 2026 — Menu « Guides » (non publié, commit `cbaf616`, poussé sur `main`)

- Le mainteneur a proposé un exemple réel : `FermatLastTheorem.lean` du dépôt public `mathcommunity/oai-math-revised` (Apache-2.0). Il déduit Fermat de la conjecture de Beal, prouvée dans 655 fichiers Lean, et demande Lean v4.34.1, Mathlib au commit `d13f23b`, et 35 `require` (60 paquets dans le manifeste). Le mainteneur **ne souhaite pas compiler** cet exemple : machine pas assez puissante, pas assez d'espace disque, pas le temps.
- Nouveau menu **« Guides »** (`apps/web/src/components/GuidesView.tsx`, textes dans `packages/i18n/src/guideTranslations.ts`, tests dans `tests/frontend/guidesView.test.tsx`) : un guide de mise en œuvre en 9 étapes. Il décrit l'évaluation, le clone partiel, la toolchain, le choix entre projet officiel et projet minimal, le cache Mathlib, la compilation hors de l'application, `#print axioms`, `comparator` et l'exploration dans l'application. S'y ajoutent une grille de lecture du résultat et les limites de l'application.
- **Rien n'a été exécuté** : la page l'annonce en tête. Les faits sur le dépôt ont été lus sur GitHub le 23 décembre 2026. Le lakefile minimal proposé n'a pas été essayé. L'adresse GitHub est affichée en texte, pas en lien, pour ne pas faire quitter la fenêtre de l'application de bureau.
- Vérifications : lint, format et build OK ; 310 tests unitaires, frontend et sécurité passent (dont 7 nouveaux). Dans Chromium, les 9 étapes, le sommaire, le thème sombre et l'affichage mobile ont été contrôlés sans erreur de console. Les tests d'intégration avec Lean n'ont pas été relancés (le bridge n'a pas changé).
- **Paquet local** `Lean.Visual.Lab_0.2.0+cbaf616_amd64.deb` (non publié, version 0.2.0 dans le paquet) construit puis installé par le mainteneur avec `sudo apt install --reinstall …`. Le mainteneur a validé : « Ça marche ».
- README, CONTEXT et CHANGELOG mis à jour en fin de journée.

### 24 décembre 2026 — Aide contextuelle sur chaque écran (non publié, poussé sur `main`)

- Demande du mainteneur : « Créé un onboarding contextuel sur chaque écran ».
- Nouveau composant `apps/web/src/components/ScreenTour.tsx` (`ScreenTour` et `ScreenTourPrompt`), textes dans `packages/i18n/src/screenTourTranslations.ts` (FR/EN, `t.screenTour`), tests dans `tests/frontend/screenTour.test.tsx` (12 tests).
- Une aide par écran : Accueil (6 étapes), Espace de travail (7), Explorateur (5), Documentation (3), Bibliothèque (3), Guides (5). Chaque étape met en évidence un élément repéré par son attribut `data-tour` ; nouveaux repères : `main-nav` (barres bureau et mobile), `welcome-hero`, `screen-help`, `lean-editor`, `explorer-header`, `explorer-levels`, `explorer-detail`, `explorer-status`, `explorer-map` (enveloppe masquée quand elle est vide), `docs-header`, `docs-tabs`, `docs-search`, `library-status`, `library-examples`, `library-catalog`, `guides-header`, `guides-not-run`, `guides-facts`, `guides-toc`, `guides-outcomes`. Un test vérifie que chaque repère cité existe dans le code.
- Un élément absent (Lean non connecté, Mathlib non prêt…) n'est pas inventé : la carte s'affiche au centre avec la mention « Cet élément n'est pas affiché pour l'instant… ». Un élément plus haut que la fenêtre est montré depuis son haut, et la carte se place alors dans un coin.
- **Première visite** : une carte discrète en bas à droite (« Première visite : <écran> », « Plus tard » / « Découvrir (N étapes) »). Les écrans déjà proposés sont mémorisés dans `localStorage` (`lvl.screenTour.seen`, tableau JSON). La carte ne s'affiche pas pendant la visite guidée complète, ni quand les Paramètres sont ouverts ; fermer la visite complète marque l'Accueil comme vu. Changer d'écran ferme l'aide en cours.
- Bouton **« Aide de cet écran »** (icône point d'interrogation, avant la boussole) dans la barre d'outils. Réglage **« Aide à la première visite d'un écran : Proposée / Désactivée »** dans Paramètres (`lvl.screenTour.prompts`, `'1'` ou `'0'`) et bouton « Reproposer l'aide sur tous les écrans ». Clavier : Échap ferme, flèches gauche/droite.
- Vérifications : lint, format et build OK ; 322 tests unitaires, frontend et sécurité passent (dont 12 nouveaux). La suite complète a été lancée une dizaine de fois : un test de l'Explorateur échoue parfois (voir « Tests de l'Explorateur instables » en 5.3) ; la version déjà commitée, lancée dans une copie à part, échoue de la même façon (3 fois sur 8, sur un test voisin), sans l'aide contextuelle. Dans Chromium (port 3100), les 29 étapes des 6 écrans ont été parcourues : chaque élément affiché est mis en évidence et visible, la carte reste dans la fenêtre ; les deux étapes sans élément (niveau de détail de l'Explorateur sans Lean connecté, « Ouvrir les exemples » sans Mathlib prêt) affichent la mention prévue. Mobile 390 px, thème sombre et anglais contrôlés. Les tests d'intégration avec Lean n'ont pas été relancés (le bridge n'a pas changé). L'application de bureau n'a pas été reconstruite.

### 24 décembre 2026 — Recherche par forme d’énoncé avec Lean (non publié, poussée sur `main`)

- Question du mainteneur : peut-on avoir Loogle dans LEANOR ? Trois voies présentées : `#find` de Mathlib dans la session Lean (locale, réponses de Lean), le service en ligne loogle.lean-lang.org (requêtes envoyées à l’extérieur, autre version de Mathlib), Loogle compilé en local (lourd). Le mainteneur a choisi la première : « Recherche par motif ».
- **Mesures préalables** (Lean 4.37.0-rc2 + Mathlib du mainteneur, en lecture seule) : `lean` sur un fichier `import Mathlib` + `#find` met environ 205 s, dont 1,5 s pour l’import ; le reste est l’index que `#find` construit sur toutes les déclarations (`DeclCache` de Batteries, gardé dans le processus). Lancer un processus par recherche était donc exclu.
- **Bridge** : `services/lean-bridge/src/mathlibPattern.ts` (validation du motif : une ligne, sans caractère de contrôle, 300 caractères au plus ; texte du document ; lecture des messages `nom: énoncé` de `#find`, limite de 20, erreurs) et `LocalLeanBridgeService.findMathlibPattern`. Le document caché `LeanVisualLabPatternSearch.lean`, à la racine du projet, n’est **jamais écrit** : il n’existe que dans le serveur de langage de la session (`didOpen` puis `didChange`). Son en-tête `import Mathlib` ne change jamais, donc son worker garde l’index entre deux recherches. Route `POST /api/bridge/mathlib/find {sessionId, pattern}` : renvoie aussitôt `running`, l’appelant redemande avec le même motif jusqu’à `done` ou `error`. Projet approuvé obligatoire (403), Mathlib obligatoire (422 `MATHLIB_MISSING`), session inconnue (404). `maxHeartbeats 1000000` pour la commande : avec la valeur par défaut, un motif sur les réels échouait.
- **Interface** : `apps/web/src/components/MathlibPatternPanel.tsx` dans la Bibliothèque (repère `library-pattern`, nouvelle étape de l’aide de l’écran) : motif, exemples cliquables, bouton « Chercher avec Lean », encadré « Réponses données par Lean lui-même », suivi toutes les 2 s avec le temps écoulé et l’avertissement sur la première recherche, résultats nom + énoncé + « Rapatrier dans l’éditeur », erreurs de Lean affichées telles quelles. Sans session connectée sur `mathlib-demo`, le panneau explique quoi faire.
- **Sécurité** : le motif est du code Lean exécuté par la session, comme le texte de l’éditeur ; d’où les mêmes garde-fous (jeton, projet approuvé). Les messages du document caché ne se mélangent pas à ceux du fichier ouvert : la page filtre par document.
- **Mesures réelles avec la session** (sonde `findMathlibPattern` sur une copie de `mathlib-demo`) : `_ + _ = _ + _` → 20 résultats (limite) en 225 s ; puis `Nat.Prime _ → 2 ≤ _` → `Nat.Prime.two_le` en 5 s ; `(_ : ℝ) * _ = _ * _` → 12 résultats en 50 s ; `_ +` → erreur « unexpected end of input ». Le worker du document caché monte à environ 8 à 9 Go de mémoire résidente, en partie les fichiers `.olean` projetés en mémoire et partagés avec les autres processus Lean. Rien n’a été écrit dans la copie.
- Vérifications : lint, format ; 352 tests unitaires, frontend et sécurité passent (dont 11 nouveaux : `tests/unit/mathlibPattern.test.ts` 6 avec un faux serveur de langage, `tests/frontend/mathlibPattern.test.tsx` 5). Dans Chromium (port 3100), sur une **copie** de `mathlib-demo` (supprimée ensuite) : panneau sans session (explication, bouton grisé), « Ouvrir les exemples » → approbation → Connecter Lean → Bibliothèque → `Nat.Prime _ → 2 ≤ _` : « Lean cherche… » avec le temps écoulé, puis `Nat.Prime.two_le` après 369 s (plus long que la sonde : la session compilait aussi le fichier d’exemples) ; `?a * ?b = ?b * ?a` → 20 résultats en 6 s ; « Rapatrier dans l’éditeur » → Synchroniser → `Nat.Prime.two_le : ∀ {p : ℕ}, Nat.Prime p → 2 ≤ p` et « Vérifié par Lean 4 (0 erreur) ». Empreinte du vrai `mathlib-demo` identique avant et après. Corrigé au passage : « 1 résultats » devient « 1 résultat » dans les deux recherches. Application de bureau non reconstruite. Un passage complet des tests, pendant que Lean tournait, a vu échouer une fois `traceMessages` (« stops on an endless trace », module non modifié) ; il passe seul 5 fois sur 5.

### 24 décembre 2026 — Recherche dans tout Mathlib (non publié, poussée sur `main`)

- Question du mainteneur, devant la Bibliothèque : où sont les « milliers » de théorèmes annoncés, comment y accéder, comment les rapatrier ? Réponse : ils sont déjà sur l'ordinateur, dans `mathlib-demo/.lake/packages/mathlib/Mathlib/` (8 781 fichiers `.lean`, 120 Mo), que l'application masque (le dossier `.lake` n'est jamais listé), et `import Mathlib` les rend tous utilisables ; mais l'application n'offrait que les 18 du catalogue. Le mainteneur a demandé la recherche : « Oui, ajoute-la ».
- **Bridge** (`services/lean-bridge/src/mathlibSearch.ts`) : `parseLeanDeclarations` lit chaque fichier ligne à ligne (commandes en colonne 0 seulement) : `theorem`, `lemma`, `def`, `abbrev`, `structure`, `class`, `inductive`, `instance` nommée ; ignore `private`, les instances anonymes, les commentaires, les docstrings de champs. Le nom complet suit les règles de Lean : `namespace A.B` ouvre deux portées, `end A.B` en ferme deux (cas réel : `end IsInducing.IsInducing` dans `Mathlib/Topology/Maps/Basic.lean`), `section` anonyme ou nommée, `_root_.`. Signature jusqu'à `:=`/`where` (arrêt sur un cas `|`), première phrase de la docstring. `MathlibSearchIndex` construit l'index à la première recherche (16 lectures en parallèle, liens symboliques jamais suivis), puis cherche : tous les mots dans nom + signature + description ; classement nom exact, puis préfixe, puis nom contenant les mots. `source(file, line)` relit la déclaration (40 lignes au plus) avec un chemin validé (`^Mathlib(/…)+\.lean$`, résolu et `realpath` dans le dossier `Mathlib`).
- **Routes** : `POST /api/bridge/mathlib/search` (`query` ≤ 200 caractères, `limit` 1 à 100, 30 par défaut ; réponse `state` `unavailable`/`indexing`/`ready`/`error`, `progress`, `indexed`, `total`, `results`) et `POST /api/bridge/mathlib/source` (`file`, `line` ; 404 si illisible). Bearer obligatoire comme partout.
- **Interface** : `apps/web/src/components/MathlibSearchPanel.tsx` dans la Bibliothèque (repère `library-search`, nouvelle étape de l'aide de l'écran) : recherche après 300 ms de pause, progression de la lecture, nombre de résultats, nature, fichier:ligne, énoncé, description (sans les marques Markdown), « Voir la source », « Rapatrier dans l'éditeur » (même chemin que le catalogue, généralisé à un nom : ajoute `-- Mathlib : Nom` et `#check @Nom`). Encadré de provenance : texte des sources, Lean seul confirme. Sous-titre de la Bibliothèque corrigé.
- **Mesures réelles** sur le Mathlib du mainteneur : 245 027 déclarations indexées en 2,1 s (dont 128 618 `theorem` et 61 066 `lemma`), environ 110 Mo de mémoire après ramasse-miettes, 120 à 130 ms par recherche. **Exactitude des noms** : 3 000 noms tirés au hasard passés à `#check` avec Lean 4.37.0-rc2 + Mathlib (lecture seule, `LEAN_PATH`) : 2 980 reconnus (99,3 %) ; les 20 autres viennent de fichiers d'outillage (`Mathlib.Linter…`, `Mathlib.Tactic…`), de noms avec caractères spéciaux ou de structures que l'analyseur ligne à ligne ne suit pas.
- Vérifications : lint, format, build et build du bridge OK ; 341 tests unitaires, frontend et sécurité passent (dont 19 nouveaux : `tests/unit/mathlibSearch.test.ts` 12, `tests/frontend/mathlibSearch.test.tsx` 7) ; 52 tests d'intégration avec Lean passent. Dans Chromium (port 3100), sur une **copie** de `mathlib-demo` (`LEAN_WORKSPACE_ROOT` temporaire, supprimée ensuite) : « infinite primes » → 17 résultats après 0,6 s, source de `Nat.exists_infinite_primes` affichée, « Rapatrier dans l'éditeur » → approbation du projet → Connecter → Synchroniser → Lean affiche `Nat.exists_infinite_primes : ∀ (n : ℕ), ∃ p, n ≤ p ∧ Nat.Prime p` et « Vérifié par Lean 4 (0 erreur) ». Empreinte du vrai `mathlib-demo` identique avant et après. Application de bureau non reconstruite.

### 24 décembre 2026 — Tutoriel « Les Fondamentaux de Lean » (non publié, commit `927414c`, poussé sur `main`)

- Demande du mainteneur : une page dédiée à l'apprentissage de Lean, intitulée « Les Fondamentaux de Lean » (pas « Lean for dummies »), en tutoriel écrit progressif avec exemples résolus, exercices corrigés, recettes et cas d'usage ; liste détaillée des 11 points attendus (introduction et prérequis, installation `.deb` avec disque et mémoire, premiers pas, fondamentaux du langage, preuves, Mathlib, exercices, aller plus loin, qualité, public, vigilance et mise à jour automatique).
- **Page** `apps/web/src/components/LearnView.tsx`, menu « Fondamentaux » (`ActivePage` `'learn'`, après « Documentation ») : 9 chapitres, chacun avec durée et « À la fin de ce chapitre, vous saurez » ; 33 exemples (code, bouton Copier, réponse de Lean), 10 exercices (indice, corrigé, raisonnement, case « Je l'ai réussi » mémorisée dans `lvl.learn.solved`), 11 erreurs fréquentes (message exact de Lean, pourquoi, que faire), mode « Pas à pas » sur 15 preuves (ligne surlignée, état relevé par Lean, commentaire). Encadré « Chaque exemple a été vérifié par Lean » qui compare la version de la session (`session.leanVersion`) à celle des exemples. Les adresses web sont en texte, pas en liens. Aide contextuelle de l'écran (5 étapes, repères `learn-header`, `learn-tested`, `learn-toc`, `learn-first-example`, `learn-first-steps`).
- **Glossaire** : `GlossaryEntry.id` (identifiant stable, identique en FR et EN) ; 39 entrées ajoutées (`learnGlossary`) ; dans les textes du tutoriel, `[[id|libellé]]` ouvre la Documentation sur l'entrée, mise en évidence (`DocsView` prop `focus`). Le code entre accents graves des définitions s'affiche comme du code.
- **Vérification par Lean** : `npm run tutorial:check` (64 exemples, 76 compilations avec les variantes FR/EN) : Lean 4.37.0-rc2 pour les exemples de base, et la toolchain + le Mathlib compilé de `mathlib-demo` en lecture seule (`LEAN_PATH`) pour les 6 exemples Mathlib. Les sorties et les états de preuve de la page sont dans `learnRecorded.json`, écrit **uniquement** par `--record`, qui refuse d'écrire si un exemple ne se comporte pas comme annoncé (`expect` : `ok`, `error`, `sorry`) ou donne un avertissement inattendu. Les variantes citées dans le texte (`exists 7`, preuve à la main de l'exercice 10, `#print axioms`, noms Mathlib) ont aussi été essayées avec Lean.
- Pièges trouvés en vérifiant : sans Mathlib, `(x : ℝ)` ne donne pas « ℝ inconnu » mais une variable implicite automatique (`autoImplicit`) ; le code Lean 3 donne de même `HAdd ℕ Nat ℕ`. Les deux sont devenus des erreurs fréquentes du chapitre 9. Le projet de démonstration utilise Lean 4.14.0 : la page affiche alors l'écart de version (essayé avec une vraie session).
- **Mesures pour le chapitre 2** (machine du mainteneur) : paquet `.deb` 4 Mo (15 Mo installés), Node.js environ 130 Mo, toolchain 4.37.0-rc2 3,3 Go, `mathlib-demo/.lake` 8,1 Go (Mathlib 7,3 Go), pic mémoire de `lean` sur un exemple sans Mathlib environ 300 Mo, sur un exemple `import Mathlib` environ 4,4 Go.
- **Projet exporté** `lean/examples/fundamentals` : `lakefile.lean` relu par `lake translate-config` (sans réseau, `GIT_ALLOW_PROTOCOL=file`, sur une copie) ; chaque fichier de `Fondamentaux/` compilé sans erreur ni avertissement avec le Mathlib de `mathlib-demo`. `lake build` n'a pas été lancé (téléchargement de Mathlib).
- **Barre de navigation** : la barre complète s'affiche à partir de `xl` (1280 px) au lieu de `lg` ; à 1024 px elle débordait déjà d'un pixel, le septième menu la faisait déborder de 134 px.
- Vérifications : lint, format, build et build du bridge OK ; 376 tests unitaires, frontend et sécurité passent (24 nouveaux : `tests/unit/fundamentals.test.ts` 12, `tests/frontend/learnView.test.tsx` 12) ; 54 tests d'intégration passent (2 nouveaux, `tests/integration/fundamentals.integration.test.ts`, vrai Lean). Dans Chromium (port 3100) : navigation, aide de l'écran (5 étapes), pas à pas, lien vers le glossaire, mobile 375 px et thème sombre (le contenu de la page tient dans la largeur ; le débordement du haut de page est celui déjà connu, voir 5.3), anglais, console sans erreur, comparaison de version avec une vraie session sur le projet de démonstration. Application de bureau non reconstruite.

### 24 décembre 2026 — Index alphabétique des théorèmes (non publié, commit `0a297a5`, poussé sur `main`)

- Demande du mainteneur : un accordéon de tous les théorèmes par ordre alphabétique, où seul l'alphabet est visible au départ ; un clic sur P montre « Prime » et les théorèmes sur les nombres premiers.
- **Classement** (`buildAlphabetIndex`, `topicOf`, `letterOf` dans `services/lean-bridge/src/mathlibSearch.ts`) : théorèmes et lemmes seulement ; le sujet est la dernière composante de l'espace de noms (`Nat.Prime.two_le` → `Prime`, qui réunit `Associates.Prime`, `Int.Prime`, `Nat.Prime`, `PNat.Prime`, `Prime`) ; sans espace de noms, groupe « Sans espace de noms » à la première lettre du nom ; lettre `#` pour le reste (grec, indices). Tri alphabétique sans tenir compte de la casse (`Intl.Collator`). Construit une fois à partir de l'index de recherche (environ 0,25 s) : 192 589 théorèmes, 4 813 sujets (plus un groupe « Sans espace de noms » par lettre), au plus 1 127 sujets par lettre (I).
- **Routes** `POST /mathlib/alphabet`, `/mathlib/alphabet/letter` (`letter` dans A–Z ou `#`), `/mathlib/alphabet/topic` (`topic` chaîne ou `null`, `offset`, `limit` ≤ 100), toutes derrière le jeton.
- **Interface** `MathlibAlphabetPanel.tsx` (entre la recherche et la recherche par forme) ; la ligne de résultat est devenue `MathlibDeclarationItem.tsx`, partagée avec la recherche. Le bouton « Chercher « sujet » dans tout Mathlib » remplit la recherche (`requestedQuery`). Aide de l'écran Bibliothèque : 6 étapes (repère `library-alphabet`).
- Vérifications : lint, format, build et build du bridge OK ; 392 tests unitaires, frontend et sécurité passent (16 nouveaux : `tests/unit/mathlibAlphabet.test.ts` 7, `tests/frontend/mathlibAlphabet.test.tsx` 9 ; le test de l'aide de la Bibliothèque attend maintenant « Découvrir (6 étapes) ») ; 54 tests d'intégration passent. Dans Chromium (port 3100, `LEAN_WORKSPACE_ROOT` sur le vrai `mathlib-demo`, lu sans écriture) : P → 295 sujets, Prime → 158 théorèmes (50 puis 100 affichés), envoi de « Prime » à la recherche (3 895 résultats), console sans erreur. Thème sombre, mobile et anglais **non contrôlés** pour ce panneau.
- Mesures sur le Mathlib du mainteneur : 245 027 déclarations, dont 192 589 théorèmes et lemmes ; 21 704 n'ont pas d'espace de noms ; lettres les plus riches : I (1 127 sujets, 23 091 théorèmes), S (411 sujets), C (463 sujets) ; plus gros sujets : `Polynomial` (3 157), `ProbabilityTheory` (1 146) ; réponse JSON de la lettre I environ 100 Ko, d'une page de 50 théorèmes environ 14 Ko. Le premier tri avec `localeCompare` prenait 3,6 s ; avec `Intl.Collator`, 0,25 s.

### 24 décembre 2026 — Paquets locaux, publication sur GitHub et documentation

- **Paquet `0.2.0+927414c`** (tutoriel, recherche dans tout Mathlib, recherche par forme, aide contextuelle) construit sans réseau puis installé par le mainteneur dans le terminal (`sudo apt install --reinstall …`, mot de passe saisi par lui).
- **Paquet `0.2.0+0a297a5`** (tout, index alphabétique compris) construit sans réseau (4,1 Mo) ; contenu vérifié : chaîne « Index alphabétique des théorèmes » dans `dist/assets/*.js`, route `mathlib/alphabet/topic` dans `/usr/lib/Lean Visual Lab/lean-bridge.cjs` du paquet. Installé par le mainteneur le même soir (commande lancée par l'agent dans un onglet du terminal, mot de passe tapé par le mainteneur).
- **Poussé sur GitHub** avec l'accord du mainteneur (« pousse sur main ») : `927414c` et `0a297a5`, puis `566b010` (CONTEXT : statut « poussé »). Aucune branche autre que `main` : rien à fusionner.
- README (sommaire des outils Mathlib, prérequis disque et mémoire, `LEAN_WORKSPACE_ROOT` pour le serveur web, limites, dépannage, état des tests), CONTEXT et CHANGELOG mis à jour en fin de journée, à la demande du mainteneur.

### 25 décembre 2026 — Modifications non enregistrées (non publié, poussé sur `main`)

- Retour du mainteneur sur le paquet installé : après « Rapatrier dans l'éditeur » puis « Synchroniser avec Lean », tout était vert, mais il ne voyait pas où le théorème était enregistré. Constat : rapatrier et synchroniser ne changent que le texte de l'éditeur et la copie de Lean ; seul « Enregistrer » écrit le fichier, et l'interface le montrait mal. Après son « Enregistrer », `MathlibDemo.lean` faisait bien 159 octets sur le disque, mais la liste affichait toujours 62 B : la liste des fichiers n'était pas mise à jour.
- **État enregistré** (`App.tsx`) : `savedFile` garde le texte du fichier tel qu'il est sur le disque (lu à l'ouverture, remplacé à l'enregistrement) ; `hasUnsavedChanges` compare l'éditeur à ce texte (et non plus `isDirty`, que le bridge met à `true` à chaque synchronisation). La taille du fichier enregistré est mise à jour dans `project.files`.
- **Affichage** (`WorkbenchView.tsx`) : pastille « Non enregistré » près de « Enregistrer » et dans la barre de l'éditeur (pas pour le projet de démonstration, en lecture seule), point orange sur le fichier ouvert, « Non enregistré » / « Enregistré » sous l'éditeur, message après un rapatriement (`importNotice`) avec un bouton « Enregistrer ».
- **Confirmation** (`UnsavedChangesModal.tsx`, `confirmLeaveDocument`, `guarded`) avant : ouvrir un autre fichier (Espace de travail et Explorateur), un autre projet ou le projet de démonstration, fermer ou renommer le projet, recharger le fichier, ouvrir les exemples Mathlib ou rapatrier un théorème quand cela change de projet. Choix : « Enregistrer et continuer » (si l'enregistrement échoue, l'action est annulée), « Continuer sans enregistrer », « Annuler ». Dans un navigateur, `beforeunload`.
- **Fermeture de la fenêtre de bureau** (`apps/desktop/src-tauri/src/lib.rs`) : la page signale ses modifications non enregistrées (commande `set_unsaved_changes`) ; à `CloseRequested`, s'il y en a, la fenêtre reste ouverte et la page reçoit `lvl:close-requested`, pose la question, puis appelle `close_main_window`. Test Rust `asks_before_closing_only_with_unsaved_changes`.
- Vérifications : lint, format, build et build du bridge OK ; `cargo test --offline --locked` (7 tests) OK ; 400 tests unitaires, frontend et sécurité passent (8 nouveaux, `tests/frontend/unsavedChanges.test.tsx`, dont un parcours complet de l'application avec un faux bridge), 3 passages complets de suite sans échec après avoir porté à 4 s les attentes des tests instables de l'Explorateur. Dans Chromium (port 3100, projet de test dans un dossier temporaire, supprimé ensuite) : pastille, point orange, « Non enregistré », question au changement de fichier, « Enregistrer et continuer » → fichier écrit (37 octets) et taille mise à jour, console sans erreur. **Non essayé** : la fermeture de la fenêtre dans l'application de bureau (il faut reconstruire le paquet et le lancer), le message après rapatriement avec le vrai Mathlib. Tests d'intégration non relancés (bridge inchangé).

### 25 décembre 2026 — Phase 5.1, priorités P0 (poussé sur `main`)

- Le mainteneur a confirmé dans l'application installée (`+ceac1c3`) que la fermeture de la fenêtre demande confirmation. Il a demandé le fichier enregistré en vert (fait : `WorkbenchView.tsx`, texte `unsaved.fileSavedMark`), puis la phase 5.1 (cahier des charges collé dans la conversation).
- **Défaut reproduit puis corrigé** : un module du projet compilé avec `debug.skipKernelTC` (déclaration `bad : False` ajoutée par `run_cmd … addDecl`) faisait accepter `theorem uses : False := bad` par la seconde vérification (« accepted », aucun axiome). La sonde redonne maintenant au noyau, en copie, les théorèmes, définitions et axiomes importés des modules du projet (`.olean` sous `.lake/build`). Les bibliothèques restent crues telles que compilées, et c'est affiché.
- **Options Lake** : le bridge lit `lake setup-file` (format `setupOptions` avant Lake 5, `options` depuis) et les passe à la sonde (`LVL_PROBE_OPTIONS`, tableau JSON lu par Lean 4.14 comme 4.37). `describeEnvironment` (`packages/proof-model/src/analysisEnvironment.ts`) compare version et options ; hors environnement équivalent, une acceptation du noyau devient indécise.
- Tout est détaillé dans `docs/reports/VALIDATION_FLOW_MAP_PHASE_5_1.md`, avec ce qui reste : `mutual`, couverture, cas Lean 4, performances et cache, minimap, Windows/macOS, finition visuelle avec captures avant/après.
- Vérifications : lint et format OK ; 416 tests unitaires, frontend et sécurité ; 59 tests d'intégration avec Lean 4.14 (5 nouveaux) ; sonde lancée aussi avec Lean 4.37.0-rc2. Non fait : paquet, application de bureau, projet Mathlib réel.

### 25 décembre 2026 — Phase 5.1, priorités P1 (poussé sur `main`)

- **`mutual`** : la sonde lit les arbres d'information de chaque commande (`referencesOf`, `auxName` : `auxDeclToFullName` en 4.37, nom court retrouvé en 4.14) et rend `sourceCalls`. `buildFileGraph` dessine des arêtes `called-in-source`. Les membres d'un bloc `mutual` n'ont toujours pas de carte détaillée : le serveur Lean ne les met pas dans `documentSymbol`.
- **Couverture** : `coverage` sur `FlowGraph`, affichée par `FlowInspector` (« Ce que couvre cette carte ») ; textes `flowTranslations.coverage`.
- **Cas Lean 4** vérifiés avec le vrai Lean (`case`, `repeat`, `native_decide`, preuve par terme). Un défaut corrigé : la limite `iterations-merged` pour `repeat` et `all_goals`. La limite `kernel-project-modules-unknown` n'est plus émise : elle s'affichait pour tout projet pas encore compilé.
- Vérifications : 421 tests unitaires, frontend et sécurité ; 63 tests d'intégration. Pas encore vu dans le navigateur, pas de paquet.
- Reste de la phase 5.1 : performances et cache (6), minimap (7), Windows/macOS (8), finition visuelle (9). Voir le rapport.

### 25 décembre 2026 — Phase 5.1, section 6 : performances et invalidation (poussé sur `main`)

- **Mesures** au niveau du bridge, avec le vrai Lean, sur une copie de `phase0-demo`, un projet de 20 fichiers en chaîne, 20 blocs `mutual` et `mathlib-demo` en lecture seule (empreinte des fichiers vérifiée identique) : 2,2 à 3,6 s par carte sur les petits projets, 6,2 s sur `Catalogue.lean`, 13,4 Gio de pic avec Mathlib (la sonde charge Mathlib une seconde fois). Pas de cache : deux demandes de suite prennent le même temps.
- **Défaut de la première passe corrigé** : `readLakeOptions` gardait 2 000 caractères d'une réponse de 7,7 Mo (Lake 5 avec Mathlib), donc noyau « indécis » partout sur `mathlib-demo`.
- **Invalidation** : empreinte du projet (taille, date) prise à chaque ouverture d'un fichier par Lean (`stampImports`), comparée à l'analyse ; limite `project-changed-since-open`. Carte du projet : clé `projectMapRevision`. Fichier ouvert modifié sur le disque : bandeau (`unsaved.diskChanged`), relu au retour de la fenêtre et toutes les 5 s.
- Vérifications : 427 tests unitaires, frontend et sécurité ; 64 tests d'intégration ; essai dans Chromium (port 3100, copie temporaire, supprimée). Pas de paquet reconstruit.
- Reste : cache de la sonde (à décider), minimap (7), Windows/macOS (8), finition visuelle (9).

### 25 décembre 2026 — Phase 5.1, section 7 : minimap (poussé sur `main`)

- `FlowMiniMap.tsx` : groupe focalisable « Mini-carte », flèches (10 %, Maj 25 %) qui s'arrêtent là (`stopPropagation`), phrase de position en `aria-live` seulement avec le focus, couleurs `MINIMAP_FILLS` ≥ 3:1 sur blanc et slate-900, « Non applicable » en contour.
- Vérifié : 429 tests ; Chromium (Tab, pas exacts de 10 et 25 %). Non vérifié : vrai lecteur d'écran, contraste forcé.
- Reste : Windows/macOS (8), finition visuelle (9), cache de la sonde (à décider).

### 26 décembre 2026 — Version 0.3.0 et phase 6, cockpit de preuve (poussé sur `main`)

- **Version 0.3.0** : numéro changé dans les 14 fichiers de version (commit `27551ea`) et paquet local `Lean.Visual.Lab_0.3.0_amd64.deb` construit. Aucune release GitHub, et le CHANGELOG garde ces nouveautés sous « Non publié ».
- **Phase 6** (cahier des charges « Proof Analytics & Visual Cockpit » collé dans la conversation) : un sélecteur « Cockpit / Cartes détaillées » dans l'Explorateur, mémorisé dans `lvl.explorer.presentation` (cartes par défaut).
  - Modèles purs : `packages/proof-model/src/proofAnalytics.ts`, qui fournit :
    - `buildPipeline` et `verdictOf` ;
    - `goalEvolution` et `tacticStatistics` ;
    - `dependencyOverview` et `projectSummary` ;
    - `chronology`.
  - Graphiques SVG et HTML écrits à la main dans `packages/visualizations/src/ProofCockpit/`.
  - Textes FR/EN : `packages/i18n/src/cockpitTranslations.ts`.
  - Conteneur `apps/web/src/components/ProofCockpit.tsx` et journal `apps/web/src/useAnalysisJournal.ts`.
- **Audit préalable des données** : Lean ne date pas l'exécution des tactiques et ne donne pas de dépendances transitives. Il n'y a donc ni durée par tactique, ni progression simulée. La chronologie est un journal de l'application, qui sépare « observé » et « reconstruit ». Le vert est réservé au noyau.
- **Vérifications** : lint, format et build OK ; 457 tests unitaires, frontend et sécurité, dont 27 nouveaux. Tests d'intégration non relancés : le pont Lean est inchangé.
- **Validation dans Chromium** (port 3100, copie temporaire supprimée) avec le vrai Lean 4.14.0 :
  - bureau, tablette et mobile ; clair et sombre ; français et anglais ;
  - théorèmes validé et en erreur, analyse en cours, données partielles, Lean déconnecté.

  La capture « avant » vient de `27551ea`, servi sur le port 3101. Les 14 captures sont dans `docs/reports/phase6/` ; le rapport est `docs/reports/PROOF_ANALYTICS_PHASE_6.md`.

- Paquet local `0.3.0+<commit de la documentation de la phase 6>` reconstruit après ce commit. Il n'a pas été essayé installé.

### 26 décembre 2026 — Créer un projet et Nouveau fichier (poussé sur `main`)

- Demandé par le mainteneur après l'installation de `0.3.0+f684772` : rapatrier un théorème ailleurs que dans le projet de démonstration (protégé, jamais écrit).
- **Nouveau fichier** :
  - côté bridge, `createProjectFile` dans `bridgeService.ts` : chemin de module Lean, dossier existant, projet approuvé hors démonstration, écriture `wx` ;
  - côté interface, `NewProjectFileForm.tsx` dans l'Espace de travail.
- **Créer un projet** :
  - côté bridge, `projectCreation.ts` (`ProjectCreator`, un seul travail à la fois, commande injectable pour les tests) ;
  - côté interface, `CreateProjectCard.tsx` sur l'Accueil ;
  - textes dans `projectCreationTranslations.ts`.

  `lake new … math` épingle la version de Lean par défaut d'elan (4.37.1 chez le mainteneur) et télécharge Mathlib lui-même (`updateManifest`).

- **Vérifications** : 472 tests, 64 tests d'intégration ; essai réel sans Mathlib dans Chromium. Non essayé : la création avec Mathlib jusqu'au bout (8 Go), et l'application installée.

### 26 décembre 2026 — Partager le Mathlib de `mathlib-demo`

- Question du mainteneur : chaque projet avec Mathlib retélécharge-t-il 8 Go ?
  - Mesure : environ 8 Go sur le disque par projet (chaque projet Lake a ses `.lake/packages`).
  - Le téléchargement est bien plus petit : environ 0,5 Go d'archives, réutilisées depuis `~/.cache/mathlib` pour la même version, plus environ 60 Mo de clones git.
  - Un nouveau `lake new … math` prend Lean 4.37.1 alors que `mathlib-demo` est en 4.37.0-rc2 sur `master` : presque tout est donc retéléchargé.
- **Mode `share`** de `ProjectCreator` (`projectCreation.ts`) :
  - `readSharedMathlib` lit `lean-toolchain` et `lake-manifest.json` de `mathlib-demo` ; Mathlib doit être compilé (`.lake/build/lib`).
  - `sharedLakefile` écrit un `[[require]]` par paquet, avec `path` relatif.
  - Étapes : `share-setup`, `share-check` (`lake build --no-build Mathlib`) puis `build` (avec `MATHLIB_NO_CACHE_ON_UPDATE=1`, arrêt si une ligne `Built` désigne un module étranger au projet).
  - Codes d'erreur `SHARED_MATHLIB_STALE` et `SHARED_MATHLIB_REBUILT`, traduits par la carte.
  - Route : `POST /projects/create` prend désormais `mathlib: 'download' | 'share' | 'none'` au lieu de `withMathlib`.
- **Constats sur Lake 4.37** :
  - `touch` ne rend pas un module périmé : Lake compare les contenus.
  - Le garde-fou « ligne `Built` » arrive après l'écriture du module : il limite les dégâts sans les empêcher, d'où la vérification préalable `--no-build`.
  - Avec un Mathlib périmé, `--no-build` écrit un marqueur `<module>.trace.nobuild` dans les paquets partagés, et rien d'autre.
- **Limite connue** : un projet partagé suit `mathlib-demo` ; si l'on prépare à nouveau Mathlib dans la Bibliothèque, il change de version, et il ne fonctionne plus si `mathlib-demo` est supprimé. Si le Mathlib de `mathlib-demo` devient périmé, ouvrir l'un ou l'autre projet le recompile au même endroit.

### 26 décembre 2026 — Cockpit : chronologie gardée, projet entier, export ; finition visuelle ; release 0.3.0

- **Chronologie gardée** :
  - `useAnalysisJournal` garde les événements observés dans `localStorage` (`lvl.cockpit.journals.v1`, version 1) et rend `{events, session, all, clear, clearAll}` ;
  - chaque lancement de l'application a son identifiant (`RUN_ID`) ;
  - `parseStoredJournals` valide tout ce qu'il relit (40 déclarations, 100 événements chacune) ;
  - `sessionGroups` sépare les sessions ; `chronology(…, session)` ne date la réponse du noyau qu'avec un événement de la session en cours.
- **Cockpit du projet** :
  - `projectCockpit()` (`packages/proof-model/src/projectCockpit.ts`) part de la carte du projet (en-têtes lus par Lean), des fichiers observés et des journaux gardés ;
  - `useFileObservations` garde la dernière carte lue de chaque fichier (`lvl.cockpit.files.v1`, 200 fichiers). Une observation est « current » si la carte est à jour, la session Lean identique et la taille du fichier inchangée ; sinon elle est « stale », et elle devient « earlier » au lancement suivant ;
  - seules les observations « current » sont comptées. Composant : `ProjectOverview`.
- **Export** :
  - `declarationCockpitExport` et `projectCockpitExport` produisent le schéma `lean-visual-lab/cockpit@1` ;
  - `apps/web/src/cockpitReport.ts` écrit le rapport Markdown ;
  - `CockpitExportMenu` enregistre le fichier par `download()`, comme les exports de carte.
- **Finition visuelle** : rapport `docs/reports/VISUAL_FINISH_PHASE_5_1.md`, avec 13 captures avant et 15 après dans `docs/reports/phase51-visual/`. Douze défauts corrigés, dont :
  - le débordement horizontal des infobulles (ancienne limite de 5.3) ;
  - la fausse alarme au démarrage ;
  - les pluriels (`fill` et `pluralForm` partagés dans `@lvl/i18n`, formes séparées par `|`) ;
  - la grille de l'espace de travail entre 1024 et 1280 px.
- **Vérifications** :
  - lint, format, 500 tests unitaires, frontend et sécurité, 64 tests d'intégration, `npm run tutorial:check` ;
  - parcours dans Chromium avec le vrai Lean 4.14.0 ;
  - l'empreinte de `mathlib-demo` est inchangée.
- **Release 0.3.0** (commit `bda1efb`, poussé sur `main` avec l'accord du mainteneur) :
  - `.deb` construit sans réseau à 16:54 (4 174 750 octets), copié dans `bundle/deb/v0.3.0/` pour ne pas écraser le `Lean.Visual.Lab_0.3.0_amd64.deb` du matin, construit avant le cockpit ;
  - tag annoté `v0.3.0` poussé d'abord : `gh release create --target bda1efb` était refusé (« target_commitish is invalid »), d'où `gh release create v0.3.0 --verify-tag` ;
  - release marquée « Latest », avec le paquet ; le fichier publié, retéléchargé, a bien le sha256 `65dc2216…3e74`.

### 26 décembre 2026, soir — Installation de la 0.3.0 et documentation

- Le mainteneur a installé le paquet publié. Piège rencontré : un paquet local de même numéro (`0.3.0+ee4a748`) était déjà installé ; sans `--reinstall`, `apt` peut répondre que la version la plus récente est déjà là. Ici, l'installation a abouti : le binaire installé est celui du paquet publié (sha256 comparé par l'agent).
- README : tableau « Nouveautés de la 0.3.0 », section « Cockpit de preuve » (déclaration, chronologie gardée, projet, export), section « Interface », état des tests en tableau, `--reinstall` et sha256 du paquet, nouvelles limites et lignes de dépannage. CONTEXT et CHANGELOG mis à jour. Aucun changement de code : pas de nouveau numéro de version ni de nouveau paquet.

## 4. Environnement local du mainteneur

- Debian 13, Node.js ≥ 22, elan avec Lean **4.14.0** (démo) et **4.37.0-rc2** (`mathlib-demo`), Rust/Cargo pour Tauri. `rustfmt` n'est pas installé.
- `mathlib-demo` : `~/.local/share/LeanVisualLab/workspace/mathlib-demo` (9 paquets dans `.lake/packages`). **Ne jamais modifier ses fichiers dans les tests** : travailler sur une copie et comparer une empreinte avant/après (`find … -printf '%p %T@ %s\n' | sort | sha256sum`).
- Le port `3000` peut être pris par un autre projet du mainteneur : ne pas l'arrêter. Les serveurs de test d'un agent tournent sur `3100` (en patchant `listen`, puisque `server.ts` code le port en dur).
- Application installée : `/usr/bin/lean-visual-lab-desktop`, bridge dans `/usr/lib/Lean Visual Lab/lean-bridge.cjs` ; version installée au 26 décembre 2026 au soir : le paquet **publié** `0.3.0` (binaire du 26 décembre, 16:54:21).
- elan a aussi Lean **4.37.1** (version par défaut, prise par `lake new`) : un projet créé « avec sa propre copie de Mathlib » est en 4.37.1, alors que `mathlib-demo` est en 4.37.0-rc2.
- Données gardées par l'application (navigateur ou WebView de l'application de bureau, `localStorage`) : `lvl.theme`, `lvl.locale`, `lvl.disclosureLevel`, `lvl.onboarding.seen`, `lvl.workflow.collapsed`, `lvl.workflow.position`, `lvl.guidedWorkflow.visible`, `lvl.screenTour.seen`, `lvl.screenTour.prompts`, `lvl.learn.solved`, `lvl.explorer.presentation`, `lvl.cockpit.journals.v1`, `lvl.cockpit.files.v1`. L'historique des versions des cartes est dans IndexedDB (`versionHistory.ts`). Un changement de format de `lvl.cockpit.*` doit changer le suffixe `.v1` et relire sans planter l'ancien format.
- Paquets présents dans `apps/desktop/src-tauri/target/release/bundle/deb/` : `0.1.1`, `0.2.0` (publié, deux noms), `0.2.0+095eabe`, `+cbaf616`, `+4151d47`, `+927414c`, `+0a297a5`, `+ceac1c3`, `0.3.0` (deux noms, construits le matin du 26 décembre, avant la release), les paquets locaux `0.3.0+<commit>`, et le paquet publié dans `v0.3.0/Lean.Visual.Lab_0.3.0_amd64.deb`. Ne rien y supprimer sans l'accord du mainteneur.
- Pour essayer la Bibliothèque avec le vrai Mathlib dans le serveur de test : `LEAN_WORKSPACE_ROOT=$HOME/.local/share/LeanVisualLab/workspace` (lecture seule tant qu'on ne prépare pas Mathlib ni ne rapatrie de théorème ; pour un rapatriement, travailler sur une copie).

## 5. Ce qui reste à faire

### 5.1 Prochaines étapes, dans l'ordre conseillé

0. **Essayer la 0.3.0 installée** (elle l'est depuis le 26 décembre au soir), écran par écran, et corriger ce que le mainteneur signale. Liste à parcourir :
   - **Cockpit** : ouvrir l'Explorateur, choisir « Cockpit », une déclaration validée puis une en erreur ; vérifier verdict, pipeline, objectifs, tactiques, dépendances.
   - **Chronologie gardée** : analyser une déclaration, **fermer puis relancer l'application**, vérifier que la session précédente s'affiche à part et datée ; essayer « Effacer l'historique de cette déclaration ».
   - **Cockpit du projet** : « Tout le projet », analyser deux fichiers, vérifier les chiffres ; relancer l'application et vérifier que les analyses anciennes sont datées sans être comptées.
   - **Export dans l'application de bureau** : JSON puis Markdown, pour une déclaration puis pour le projet. Vérifier où le fichier arrive (boîte d'enregistrement ou dossier Téléchargements de la WebView), son nom `cockpit-<nom>-AAAAMMJJ-HHMM`, et qu'il s'ouvre. **Jamais vérifié en vrai** : seulement par les tests et dans Chromium.
   - **Créer un projet** en partageant le Mathlib de `mathlib-demo` (quelques secondes attendues), puis y créer un fichier, rapatrier un théorème, enregistrer, synchroniser.
   - Éventuellement, **créer un projet avec sa propre copie de Mathlib** et noter la durée réelle et l'espace pris (environ 0,5 Go téléchargés, 8 Go sur le disque) : jamais fait jusqu'au bout.
   - **Modifications non enregistrées** : fermer la fenêtre avec un fichier non enregistré (déjà confirmé par le mainteneur en `+ceac1c3`), message après un rapatriement depuis la Bibliothèque avec le vrai Mathlib.
   - **Finition visuelle** dans la vraie fenêtre : thème sombre, fenêtre étroite, infobulles de la barre d'outils, barre d'état « Lean 4.x ».
   - **Aide contextuelle** et **index alphabétique** dans l'application de bureau (jamais essayés par un agent dans la fenêtre).
1. **Pistes reportées du cockpit**, à décider avec le mainteneur :
   - un bouton **« Analyser tous les fichiers »** pour remplir le cockpit du projet sans ouvrir chaque fichier (attention à la mémoire avec Mathlib : une sonde par fichier, 13 Gio de pic mesurés) ;
   - observer en vrai une erreur que Lean ne situe dans aucune étape du pipeline ;
   - comparer deux exports du cockpit (deux sessions, deux versions d'un fichier) ;
   - garder aussi le choix « Cette déclaration / Tout le projet » entre deux lancements.
2. **Phase 5.1, section 8 : Windows et macOS**. Aucun paquet depuis la 0.1.3. Il faut une machine (ou une VM) de chaque système, Rust et les SDK natifs ; vérifier le lancement du bridge, la recherche de Node.js et de Lean, les chemins avec espaces, la fermeture de la fenêtre avec un fichier non enregistré, l'export. Rien ne s'installe sans l'accord du mainteneur.
3. **Décider du cache de la sonde** (phase 5.1, section 6) : deux analyses de suite prennent le même temps (2 à 6 s, 13 Gio de pic avec Mathlib). Un cache devrait être invalidé par l'empreinte du projet (`stampImports`) et ne jamais confirmer un résultat périmé.
4. **Finition visuelle, reste** : fusionner les trois encadrés « Exemple statique » presque identiques de l'espace de travail hors connexion (rapport `docs/reports/VISUAL_FINISH_PHASE_5_1.md`, section 5).
5. **Contrôles manquants de l'index alphabétique** : thème sombre, mobile (375 px) et anglais dans Chromium.
6. **Prochaine version** (0.3.1 pour des corrections, 0.4.0 pour des nouveautés) quand il y aura du code nouveau : changer le numéro dans les 14 fichiers de version (voir le commit `27551ea`), mettre à jour le CHANGELOG (`[Non publié]` → numéro et date), construire le `.deb` sans réseau, puis, avec l'accord du mainteneur, tag annoté, `gh release create <tag> --verify-tag`, paquet joint, sha256 vérifié après retéléchargement.
7. Ensuite, selon les souhaits du mainteneur, les pistes de 5.3 (index : virtualisation des longues listes, regroupement par thème ; tutoriel : bouton « Essayer », vérification planifiée ; recherche par forme : libérer la mémoire ; port configurable ; `Catalogue.lean` versionné…).

### 5.2 Non vérifié

- **Application installée 0.3.0** : aucun agent ne l'a lancée. Le cockpit, la chronologie après une relance, le cockpit du projet, l'export, la création de projet et la finition visuelle n'ont été essayés que dans Chromium (serveur de développement, port 3100).
- **Enregistrement réel d'un export du cockpit** dans l'application de bureau : seulement les tests (`tests/frontend/cockpitHistoryExport.test.tsx`) et le menu ouvert dans Chromium. Les exports de carte, eux, ont été essayés dans l'application en 0.2.0.
- **Création d'un projet avec sa propre copie de Mathlib** jusqu'au bout (téléchargement) : seulement jusqu'à l'écran de confirmation.
- **Windows et macOS** : aucun paquet 0.2.0 ni 0.3.0 ; la 0.1.3 Windows n'a été essayée que sous Wine ; le correctif macOS 0.1.3 (Node.js depuis le Finder) n'a pas été essayé sur un vrai Mac.
- **Réponse réelle d'OpenRouter** (explication d'un élément, explications jointes aux exports) : il faut la clé du mainteneur, qu'il saisit lui-même. Les tests utilisent un faux serveur (`tests/e2e/fakeOpenRouter.cjs`).
- **Fluidité de l'Explorateur et du cockpit sur de très grandes cartes** (projet Mathlib entier, `Catalogue.lean` dans le cockpit du projet).
- **Mini-carte** : pas essayée avec un vrai lecteur d'écran ni en contraste forcé.
- **Paquets RPM, AppImage et pacman** : non reconstruits depuis la 0.1.x.
- **Index alphabétique** : thème sombre, affichage mobile et anglais non contrôlés ; comportement avec une lettre très chargée (I : 1 127 sujets affichés d'un coup) non mesuré sur une machine lente.
- **Projet exporté du tutoriel** (`lean/examples/fundamentals`) : `lake build` jamais lancé (téléchargerait Mathlib) ; seuls `lake translate-config` et la compilation fichier par fichier avec le Mathlib de `mathlib-demo` ont été faits.
- **Préparation complète de Mathlib depuis zéro** (téléchargement) avec les versions 0.2.x et 0.3.0 : seul le cas « projet déjà prêt, fichier manquant » a été essayé de bout en bout ; l'écriture pendant `runSetup` est couverte par les tests unitaires.

### 5.3 Limites connues, à traiter si le mainteneur le souhaite

- **Widgets** qui ont besoin de leur JavaScript (`InteractiveExpr`, `PenroseDiagram`, graphiques) : seulement nommés. Le Markdown de `MarkdownDisplay` est affiché brut.
- **Historique des versions** lié au chemin du projet : un projet renommé ou déplacé repart à zéro. Les explications de l'IA ne durent que la session.
- **Application de bureau** : « Fichier préparé » s'affiche même si l'enregistrement d'un export échoue (cartes et cockpit).
- **Cockpit** :
  - Lean ne date pas l'exécution des tactiques et ne donne pas les dépendances transitives (seulement les axiomes atteints) : la courbe des objectifs suit l'ordre du texte, et il n'y a ni durée par tactique ni progression simulée ;
  - le journal ne garde que les événements observés (40 déclarations × 100 événements), les plus anciens sont oubliés sans prévenir ; il est lié à l'ordinateur et au navigateur ou à l'application (le serveur web et l'application de bureau ont chacun le leur) ;
  - le cockpit du projet ne compte que les fichiers analysés dans la session en cours (200 fichiers gardés au plus) ;
  - le nom d'une déclaration sert de clé : une déclaration renommée repart à zéro.
- **Projets partagés** : un projet qui partage le Mathlib de `mathlib-demo` suit sa version ; préparer à nouveau Mathlib dans la Bibliothèque le change de version, et supprimer `mathlib-demo` le casse. Si ce Mathlib devient périmé, ouvrir l'un ou l'autre projet le recompile au même endroit. Le garde-fou « ligne `Built` » arrive après l'écriture du module : la vérification `--no-build` préalable est la vraie protection.
- **Pluriels** : `fill` choisit la forme d'après une valeur `count` ; un nouveau texte compté doit utiliser `|` et passer `count`, sinon il reste figé (le test `tests/unit/plural.test.ts` couvre la règle, pas chaque texte).
- **Explorateur du projet de démonstration** : le premier fichier proposé (`Phase0Demo.lean`) ne contient aucune déclaration ; il faut choisir `Phase0Demo/Basic.lean`.
- **`Catalogue.lean` jamais mis à jour** : si le catalogue change dans une version future, l'ancien fichier reste ; il faut le supprimer pour obtenir le nouveau. Une idée : un en-tête de version dans le fichier, et proposer (sans l'imposer) une mise à jour.
- **Deux clics pour voir les exemples** : après « Ouvrir les exemples », il faut encore « Connecter Lean » puis « Synchroniser avec Lean » (c'est le fonctionnement voulu de l'atelier). Un enchaînement proposé, après accord du mainteneur, rendrait la découverte plus directe.
- **Parcours guidé masqué** : un débutant peut ne pas le trouver ; la visite guidée (boussole) reste visible. À réévaluer selon les retours.
- **Guide Fermat/Beal non exécuté** : à faire seulement sur une machine plus puissante, avec plusieurs dizaines de Go libres. Il faudra alors confirmer ou corriger chaque commande du guide (clone partiel, projet minimal, `lake build`, `#print axioms`, `comparator`), et vérifier que l'analyse des dépendances de l'application fonctionne avec Lean 4.34.1. Toute autre toolchain ne s'installe qu'avec l'accord du mainteneur.
- **Tests de l'Explorateur instables** (attentes portées à 4 s le 25 décembre 2026 ; à surveiller) (`tests/frontend/validationExplorer.test.tsx`) : quand toute la suite tourne, « goes from the project to a file… » (ligne 667) ou « withdraws the statuses of a file map… » (ligne 689) échoue parfois. Ces lignes attendent un nœud de la carte d'un fichier avec le délai par défaut de 1 s, trop court quand la machine est chargée ; d'autres lignes du même fichier attendent déjà 4 s. Constaté le 24 décembre 2026 sur la version commitée comme sur la nouvelle. Correction possible : donner le même délai de 4 s à ces attentes.
- **Recherche par forme d’énoncé** : première recherche d’une session de plusieurs minutes et environ 8 Go de mémoire pour le worker caché, qui reste vivant jusqu’à la fin de la session (aucun bouton pour le libérer). `#find` ne regarde que la conclusion (et les hypothèses données) et s’arrête à 20 résultats ; il est moins riche que Loogle (pas de recherche par nom de constante ni par sous-expression). Le service en ligne Loogle et Loogle local restent possibles plus tard, avec l’accord du mainteneur pour tout appel extérieur.
- **Recherche Mathlib** : l'index reste en mémoire (environ 110 Mo) tant que le bridge tourne, même si on ne cherche plus ; il n'est pas reconstruit si Mathlib est mis à jour pendant que le bridge tourne (relancer l'application). Recherche par sous-chaîne, sans tolérance aux fautes. Les noms sont déduits du texte (99,3 % exacts sur un échantillon) : seul `#check` fait foi. Les déclarations créées par des commandes (`alias`, notations, `@[to_additive]`…) n'apparaissent pas.
- **Aide contextuelle** : les textes décrivent l'interface actuelle ; toute évolution d'un écran doit mettre à jour `screenTourTranslations.ts` (le test des repères `data-tour` signale un repère supprimé, pas un texte devenu inexact). Pas de démo automatique dans ces aides, contrairement à la visite guidée complète.
- **Guides futurs** : la page n'affiche aujourd'hui qu'un seul guide. Si d'autres sont ajoutés, prévoir un choix du guide en tête de page.
- **Port `3000` codé en dur** dans `server.ts` : conflit possible avec d'autres projets ; une variable d'environnement (`PORT`) serait plus souple.
- Pistes héritées de `docs/reports/REMAINING_ISSUES.md` :
  - parenté des branches sans `mvarId` encore positionnelle (badge « Parenté inférée ») ;
  - jeton du bureau transmis par `/api/bridge/bootstrap` (limité aux origines Tauri) : un passage par IPC Tauri éviterait la boucle locale ;
  - scénarios de navigateur automatisés et réguliers (les `tests/e2e/*.mjs` se lancent à la main) ;
  - suivi plus fin d'un long premier `lake build` / `import Mathlib` (le garde-fou client reste à 3 minutes) ;
  - Prettier limité à `apps`, `packages`, `services`, `tests` et `server.ts`.

- **Index alphabétique** :
  - le sujet est l'espace de noms qui contient directement le théorème : beaucoup de théorèmes « sur » un sujet sont rangés ailleurs (`Nat.prime_two` est sous N › Nat, pas sous P › Prime ; `Nat.Prime.two_le` est bien sous Prime). Le bouton « Chercher « sujet » dans tout Mathlib » compense en partie. Piste : un second classement par mot du nom (`prime` dans `prime_two`), ou des thèmes choisis à la main (nombres premiers, continuité…), à discuter avec le mainteneur ;
  - certains sujets ont des noms techniques peu parlants (`P_δ`, `«Prop»`, `PiLp`) et le groupe « Sans espace de noms » est gros (581 théorèmes sous P) ;
  - toutes les lignes de sujets d'une lettre sont affichées d'un coup (jusqu'à 1 127 pour I) : pas de virtualisation ; le filtre aide. Les théorèmes d'un sujet arrivent 50 par 50 (`Polynomial` : 3 157) ;
  - l'état ouvert ou fermé n'est pas mémorisé (il se perd en changeant de page) ;
  - tri alphabétique anglais sans tenir compte de la casse ; les définitions, structures et instances ne sont pas dans l'index (seulement dans la recherche) ;
  - mêmes limites que la recherche : texte des sources, index reconstruit seulement au redémarrage du bridge.
- **Tutoriel « Fondamentaux »** : vérifié avec Lean 4.37.0-rc2, une version candidate ; quand le mainteneur changera de toolchain, changer `LEARN_TOOLCHAIN` (`learnExamples.ts`), lancer `npm run tutorial:check`, relire les écarts, puis `--record` et `tutorial:export`. La mise à jour reste manuelle (aucun appel extérieur) : une tâche planifiée pourrait lancer `tutorial:check` après chaque mise à jour de Lean, avec l'accord du mainteneur. Les exemples ne s'ouvrent pas directement dans l'Espace de travail (copier-coller dans `Catalogue.lean`, comme l'explique le chapitre 2) : un bouton « Essayer » demanderait un document temporaire de session, à concevoir. Le projet de démonstration utilise Lean 4.14.0, plus ancien que les exemples. Les durées par chapitre sont des estimations.

### 5.4 Contraintes de travail

- **La CI GitHub ne tourne pas** : le mainteneur ne souhaite pas activer la facturation. Toutes les vérifications sont locales (section 7).
- **Rien n'est poussé ni publié sans l'accord explicite du mainteneur**, à redemander pour chaque nouveau travail.
- Le raccourci `npx tauri` ne répond pas dans ce dépôt : appeler `tauri.js` directement (section 7).
- Ne pas installer d'autre toolchain Lean ni télécharger quoi que ce soit sans demander.

## 6. Workflow de développement

- Le travail se fait aujourd'hui en local avec des sessions Claude Code, sur `main` : développement, vérifications réelles contre Lean, construction du `.deb`.
- Historiquement, un **agent cloud** (sans Lean ni Rust) développait et testait la partie TypeScript, et la **machine locale** validait contre le vrai moteur et consignait les résultats dans `docs/reports/`.
- Messages de commit et commentaires de code en anglais ; documentation utilisateur et rapports en français. Les commits se terminent par la ligne `Co-Authored-By` de l'agent.

## 7. Commandes de référence

```bash
export PATH=$HOME/.elan/bin:$HOME/.cargo/bin:$PATH
npm install
npm run dev                 # Web : Express + Vite sur :3000
npm run lint                # typecheck TypeScript
npm run format:check        # Prettier (périmètre officiel)
npm run test:unit && npm run test:security && npm run test:frontend
npm run test:integration    # vrai serveur LSP Lean 4 (ignoré si lean absent)
npm run tutorial:check      # exemples du tutoriel compilés par Lean (-- --record pour enregistrer)
npm run tutorial:export     # régénère lean/examples/fundamentals
npm run build && npm run build:bridge
node tests/e2e/explorer.e2e.mjs            # Explorateur, Chromium + vrai Lean (serveur lancé)
node tests/e2e/explorerResilience.e2e.mjs  # pannes (après npm run build, port 3000 libre)
node tests/e2e/widgets.e2e.mjs             # widgets ProofWidgets4
cd apps/desktop && node ../../node_modules/.bun/@tauri-apps+cli@2.13.1/node_modules/@tauri-apps/cli/tauri.js build --bundles deb -- --offline --locked   # paquet .deb
```

Pour aller plus vite, lancer en parallèle les vérifications indépendantes : lint, format, build + build du bridge, et les groupes vitest `tests/unit tests/frontend tests/security`, `tests/integration/{leanLsp,leanWidgets,lspTransport}`, `validationFlow`, `{processLifecycle,clientSessions}`.

Vérifier un fichier Mathlib en lecture seule : `LEAN_PATH=<chaque .lake/packages/*/.lake/build/lib/lean, séparés par :> lean fichier.lean` avec la toolchain du projet.

Pièges connus côté local :

- lancer le binaire de bureau avec `env -u LD_LIBRARY_PATH -u LD_PRELOAD WAYLAND_DISPLAY=wayland-0 DISPLAY=:0` ;
- `maxConcurrentSessions: 2` côté bridge (libéré quand la page se ferme, ou par `POST /sessions/stop` depuis un script) ;
- « Connecter Lean » démarre seulement le moteur : il faut « Synchroniser avec Lean » pour envoyer le fichier ;
- les chronologies `plainGoal` ne rapportent des buts que sur les lignes de tactique ;
- les symboles de document n'arrivent qu'après indexation LSP (réessais ~9 s) ;
- le premier `import Mathlib` peut élaborer plusieurs minutes ;
- tuer le wrapper `npx tsx` laisse tourner le serveur enfant : le retrouver avec `ss -ltnp` ;
- le `.deb` est produit avec des espaces dans son nom (`Lean Visual Lab_…`) ; celui publié sur GitHub s'appelle `Lean.Visual.Lab_…`. Pour un paquet local non publié, le copier sous `Lean.Visual.Lab_<version>+<commit>_amd64.deb` (ex. `0.2.0+cbaf616`) ;
- la construction Tauri lance elle-même `npm run build` et `npm run build:bridge` (`beforeBuildCommand`) ; elle dure quelques minutes : la lancer en arrière-plan. L'interface est compressée dans le binaire : pour vérifier son contenu, chercher dans `dist/assets/*.js` ;
- le dossier `bundle/deb/` garde les anciens paquets (0.1.1, 0.2.0, `0.2.0+095eabe`, `+cbaf616`, `+4151d47`, `+927414c`, `+0a297a5`, `+ceac1c3`, `0.3.0` du matin du 26 décembre, `0.3.0+f684772`, `+ee4a748`, `+ca8d74a`, et le paquet publié dans `v0.3.0/`) : ne rien y supprimer sans l'accord du mainteneur. Ne pas écraser un paquet de même nom : le copier dans un sous-dossier ;
- `sudo` demande le mot de passe du mainteneur : un agent ne le saisit jamais. Lancer la commande d'installation dans un onglet du terminal de l'application, puis laisser le mainteneur taper son mot de passe ;
- vérifier que le paquet installé est le bon : `dpkg -s lean-visual-lab` donne le numéro (les paquets locaux gardent le numéro de la version, sans le commit), donc comparer surtout le sha256 de `/usr/bin/lean-visual-lab-desktop` avec celui du paquet (`dpkg-deb --fsys-tarfile <paquet> | tar -xO usr/bin/lean-visual-lab-desktop | sha256sum`) ;
- pour remplacer un paquet installé de même numéro, il faut `sudo apt install --reinstall …` ;
- publier une release : pousser d'abord un tag annoté, puis `gh release create <tag> --verify-tag` (`--target <sha>` est refusé) ; retélécharger le paquet publié et comparer son sha256 ;
- le serveur de test sur le port 3100 : ses processus enfants ne s'arrêtent pas toujours avec SIGTERM ; arrêter avec `kill -9` uniquement les PID qu'on a lancés ;
- le serveur de test sur le port 3100 se lance depuis une copie de `server.ts` (`sed 's/const port = 3000;/const port = 3100;/' server.ts > .server3100.tmp.ts`), à supprimer ensuite ; arrêter seulement le processus lancé (son PID, via `ss -ltnp`) ;
- lancer l'application installée depuis un agent ouvre une vraie fenêtre chez le mainteneur : ne le faire qu'avec son accord.

## 8. Sécurité

Authentification Bearer sur toutes les routes `/api/bridge/*` (hors `/bootstrap`), contrôle d'origine (`LEAN_BRIDGE_ALLOWED_ORIGINS`) et d'hôte, confinement des chemins (`LEAN_WORKSPACE_ROOT`), workspace trust pour les projets externes, CSP stricte dans l'application de bureau, widgets affichés sans exécuter de JavaScript, clé OpenRouter jamais persistée. Voir `docs/security/THREAT_MODEL.md` et `SECURITY.md`.
