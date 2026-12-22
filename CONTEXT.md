# CONTEXT — Lean Visual Lab

Document de contexte à jour, destiné aux contributeurs humains et aux agents (cloud ou local). Dernière mise à jour : 2026-12-21, état **version 0.2.0 publiée : Explorateur de validation terminé, avec ses compléments**. Ce qui reste à faire est en section 4.

## 1. Qu'est-ce que ce projet ?

« Lean Visual Lab » est une application d'exploration et de visualisation pédagogique des preuves formelles **Lean 4** : chronologie de tactiques jouable, graphe d'arbre de preuve ramifié, inspection de sous-expressions et contour de document — toutes les données formelles proviennent d'un vrai moteur Lean 4 via LSP et RPC.

### Règles non négociables

1. **Autorité formelle** : Lean 4 est le seul moteur autorisé à confirmer une preuve. Les données sont tracées par origine (`lean-lsp`, `lean-rpc`, `lean-cli`) ; les exemples pédagogiques statiques sont explicitement marqués `origin: 'static-example'` et `isFormalProof: false`. On n'invente jamais d'entrée quand Lean ne répond rien.
2. **Ouverture non destructive** : aucun fichier source utilisateur n'est modifié automatiquement. Les projets externes sont en lecture seule, avec approbation de confiance explicite (workspace trust) avant toute session Lean.
3. **Honnêteté des états** : l'absence de binaires (`lean`, `cargo`…) est signalée, jamais simulée. Les exemples statiques ne constituent pas une confirmation formelle.

## 2. Architecture

Monorepo npm (workspaces `apps/*`, `packages/*`, `services/*`) :

- `apps/web` — frontend React/TypeScript (Vite) : accueil épuré, atelier de preuve, `GuidedWorkflow` (6 étapes déplaçables), `VerificationBadge`, `MathlibLibraryView`, `DocsView` (Glossaire + Encyclopédie), `AiAssistantCard`, `SettingsModal` (avec « État du système » et réglage OpenRouter) et visite guidée auto-démo.
- `apps/desktop` — shell Tauri 2 ; lance le bridge en arrière-plan (`node <resource_dir>/lean-bridge.cjs` pour une version publiée, même si le dépôt est présent ; `node --import tsx` pour une compilation de développement ou avec `LEAN_VISUAL_LAB_ROOT`) ; paquet DEB publié à chaque version.
- `services/lean-bridge` — bridge Node (Express + WebSocket, port `43120`) : sessions LSP (`lean --server`), RPC Lean (`$/lean/rpc/*`), API REST `/api/bridge/*` avec authentification Bearer, contrôle d'origine, confinement de chemins, gestion `mathlib-demo` (`mathlib.ts`), client OpenRouter `:free` (`openRouter.ts`), scan/CRUD projets (`/projects/rename`, `/projects/delete`, `/projects/save-file`) et repli de détection directe sur `~/.elan/toolchains/*/bin` (`detector.ts`).
- `packages/proof-model` — types partagés (`ProofTimeline`, `ProofStep`, `Goal`, `ProofGraph`, `ProofGoalBranch`…).
- `packages/i18n` — traductions bilingues **FR/EN** (parité et longueur des infobulles vérifiées par `tests/frontend/docsAndTooltips.test.tsx`).
- `packages/ui`, `packages/visualizations`, `packages/math-renderer`, `packages/lean-protocol` — composants (`InfoTip`), visualiseurs (`ProofFlowVisualizer`, `ProofTreeGraph`), rendu mathématique, protocole LSP/RPC.
- `lean/examples/phase0-demo` — projet Lean de démonstration isolé (`trusted-demo`) ; les théorèmes pédagogiques sont dans `Phase0Demo/Basic.lean` (ne pas décaler ses lignes) et `Phase0Demo/ProgressiveExamples.lean` (arithmétique, branchement, quantificateurs, récurrence) ; l'entrée `Phase0Demo.lean` importe les deux sans porter de symbole propre.
- `docs/` — spécifications par phase (`specifications/PHASE_{0..3}.md`), ADR, modèle de menace (`security/THREAT_MODEL.md`), gouvernance (`CONTRIBUTING.md`, `SECURITY.md`, `docs/RELEASE_READINESS.md`), rapports d'audit et de validation (`reports/`).

## 3. État d'avancement

| Phase | Périmètre                                                                                                 | État        |
| ----- | --------------------------------------------------------------------------------------------------------- | ----------- |
| 0     | Fondation technique, Lean Bridge, validation LSP                                                          | ✅ Terminée |
| 1     | Visualisation interactive, cycle RPC, workspace trust, WebSocket temps réel                               | ✅ Terminée |
| 2     | Symboles de document, inspection de sous-expressions, diffs d'étapes, arbre de preuve ramifié, onboarding | ✅ Terminée |
| 3     | Résolution réelle des dépendances Lean, arbre de buts par `mvarId`/case, branches interactives            | ✅ Terminée |

Au-delà (livrés sur `main`, voir `CHANGELOG.md` et `docs/reports/IMPROVEMENT_IMPLEMENTATION.md`) :

- **Assistant pédagogique IA (OpenRouter, modèles gratuits `:free` uniquement)** : intégré (bridge `/ai/*`, réglages, panneau atelier) sous la règle d'autorité (`origin: 'ai-proposal'`, `isFormalProof: false`, clé API en mémoire du bridge uniquement, délimitation XML `<lean_context>` / `<learner_question>`, réponses bornées).
- **Bibliothèque Mathlib** : page « Bibliothèque » avec catalogue curaté en accordéon, projet isolé `mathlib-demo` créé à la demande dans `LEAN_WORKSPACE_ROOT` (`~/.local/share/LeanVisualLab/workspace`, hors dépôt) via `/mathlib/status` + `/mathlib/setup` + `/mathlib/cancel`, détection `incompatible_toolchain`, rapatriement vérifié dans l'éditeur. Le catalogue vit dans `packages/proof-model/src/mathlibCatalog.ts` ; le bridge en tire `MathlibDemo/Catalogue.lean` (un théorème nommé `exemple_…` par entrée), écrit à la préparation ou, pour un projet déjà prêt, une seule fois s'il manque — jamais écrasé.
- **Parcours guidé & ergonomie débutants** : panneau déplaçable en 6 étapes (`GuidedWorkflow`, masqué par défaut, réglage « Parcours guidé » dans Paramètres, clé `lvl.guidedWorkflow.visible`), `VerificationBadge`, distinction des fichiers non-`.lean`, page « Documentation », sélecteur d'affichage progressif à 3 niveaux (`discovery` / `intermediate` / `expert`), navigation clavier dans `ProofFlowVisualizer`, zoom (`75%`–`150%`) + pliage/dépliage + mode compact dans `ProofTreeGraph`, bannière de sous-expression obsolète, modales `ProjectRenameModal`/`ProjectDeleteModal`, et garde-fou d'inactivité `$/lean/fileProgress`.
- **Récupération LSP worker & durcissement sécurité** : récupération `-32801` (« closed file ») généralisée (`getProofInformation`, `getSubexprInfo`, `getDocumentSymbols`, `getProofTimeline`), vérification stricte des versions de diagnostics (`documentDirty`, `diagnosticVersion`), défense DNS rebinding (`HOST_NOT_ALLOWED`), `trustProxy` explicite, protection `WORKSPACE_ROOT_PROTECTED` et durcissement `saveProjectFile` (1 MiB, anti-symlinks, anti-dossiers cachés).
- **Explorateur de validation (phases 1 à 3)** : page « Explorateur », carte d'un théorème construite par `proofFlow.ts` (bridge) et `buildValidationFlow.ts` (modèle), affichée par `ValidationFlowMap`. Les statuts sont calculés côté bridge ; l'interface ne peut que les retirer. Spécification : `docs/specifications/VALIDATION_FLOW_MAP.md` ; rapport : `docs/reports/VALIDATION_FLOW_MAP_IMPLEMENTATION.md`. MVP validé par le mainteneur le 19 décembre 2026 ; la phase 2 (dépendances et axiomes, `dependencyProbe.ts`, `dependencyAnalysis.ts`, `attachDependencies.ts`) a été validée par le mainteneur le 20 décembre 2026 pour un théorème à la fois ; la carte du projet et des fichiers (`projectGraph.ts`, `useProjectGraph.ts`, navigation à trois niveaux) a été validée le même jour ; la phase 3 (étapes de la validation et seconde vérification par le noyau, `validationStages.ts`, `StageBand.tsx`) a été validée par le mainteneur le 20 décembre 2026 (`docs/reports/VALIDATION_FLOW_MAP_PHASE_3.md`) ; la phase 4 est livrée en trois lots : le lot 1 (recherche, filtres, mini-carte, niveaux d'affichage) a été validé par le mainteneur le 20 décembre 2026 ; le lot 2 (exports SVG, PNG et JSON, `exportMap.ts` ; comparaison de versions, `compareFlows.ts`, `VersionComparison.tsx`) a été validé le même jour ; le lot 3 (explications IA d'un élément, `flowAiContext.ts`, `FlowAiExplanation.tsx`, champ `focus` de `/ai/explain`) a été validé le même jour : la phase 4 est terminée (`docs/reports/VALIDATION_FLOW_MAP_PHASE_4.md`).
- **Compléments à l'Explorateur (21 décembre 2026, validés par le mainteneur)** : historique des versions conservé après la fermeture (`versionHistory.ts`, IndexedDB), explications IA jointes aux exports, widgets Lean déclaratifs dans l'espace de travail sans exécuter de JavaScript (`leanWidgets.ts`, `docs/specifications/LEAN_WIDGETS.md`). Rapport : `docs/reports/VALIDATION_FLOW_MAP_COMPLEMENTS.md`. La CI GitHub ne tourne pas : le mainteneur ne souhaite pas activer la facturation, les vérifications sont locales.
- **Version 0.2.0 (21 décembre 2026)** : release GitHub `v0.2.0` (dépôt privé) avec `Lean.Visual.Lab_0.2.0_amd64.deb`. Le binaire extrait du paquet a été essayé sous Debian 13 (Lean, widget réel, Explorateur, dépendances, export PNG). Correction de dernière minute : l'application installée utilisait le bridge du dépôt quand celui-ci était présent sur la machine. Licence : MIT.

## 4. Ce qui reste à faire

Prochaine étape : le mainteneur installe le `.deb` 0.2.0 (la 0.1.0 est encore installée sur sa machine) et fait ses retours.

**Non vérifié**

- Windows et macOS : aucun paquet 0.2.0 ; la 0.1.3 Windows n'a été essayée que sous Wine.
- Réponse réelle d'OpenRouter (explication d'un élément, explications jointes aux exports) : il faut la clé du mainteneur, qu'il saisit lui-même.
- Fluidité de l'Explorateur sur de très grandes cartes (projet Mathlib entier).
- Paquets RPM, AppImage et pacman : non reconstruits depuis la 0.1.x.

**Limites connues, à traiter si le mainteneur le souhaite**

- Widgets qui ont besoin de leur JavaScript (`InteractiveExpr`, `PenroseDiagram`, graphiques) : seulement nommés. Le Markdown de `MarkdownDisplay` est affiché brut.
- Historique des versions lié au chemin du projet : un projet renommé ou déplacé repart à zéro. Les explications de l'IA ne durent que la session.
- Application de bureau : « Fichier préparé » s'affiche même si l'enregistrement d'un export échoue.
- Dans l'Explorateur du projet de démonstration, le premier fichier proposé (`Phase0Demo.lean`) ne contient aucune déclaration ; il faut choisir `Phase0Demo/Basic.lean`.

**Contraintes de travail**

- La CI GitHub ne tourne pas (pas de facturation) : toutes les vérifications sont locales (section 6).
- Rien n'est poussé ni publié sans l'accord explicite du mainteneur.
- Le raccourci `npx tauri` ne répond pas dans ce dépôt : appeler `tauri.js` directement (commande en section 6).

## 5. Workflow de développement (agent cloud + machine locale)

- L'**agent cloud** (conteneur Web, sans Lean ni Rust) développe, teste (unitaires/sécurité/frontend) et pousse sur `main`.
- La **machine locale** (Lean 4.14.0 et 4.37.x via elan, Rust/Tauri installés) tire, valide contre le vrai moteur (`npm run test:integration`, build desktop), exécute l'application, diagnostique les retours utilisateur et documente les résultats dans `docs/reports/` à destination de l'agent cloud.
- Les messages et commits sont en anglais ; la documentation utilisateur et les rapports sont en français.

## 6. Commandes de référence

```bash
npm install
npm run dev                 # Web : Express + Vite sur :3000
npm run lint                # typecheck TypeScript
npm run format:check        # Prettier (périmètre officiel)
npm run test:unit && npm run test:security && npm run test:frontend
npm run test:integration    # vrai serveur LSP Lean 4 (ignoré si lean absent)
npm run build && npm run build:bridge
node tests/e2e/explorer.e2e.mjs            # Explorateur, Chromium + vrai Lean (serveur lancé)
node tests/e2e/explorerResilience.e2e.mjs  # pannes (après npm run build, port 3000 libre)
cd apps/desktop && node ../../node_modules/.bun/@tauri-apps+cli@2.13.1/node_modules/@tauri-apps/cli/tauri.js build --bundles deb -- --offline --locked   # paquet .deb
```

Pièges connus côté local : lancer le binaire desktop avec `env -u LD_LIBRARY_PATH -u LD_PRELOAD WAYLAND_DISPLAY=wayland-0 DISPLAY=:0` ; limite de `maxConcurrentSessions: 2` côté bridge (libérée quand la page se ferme ; via `POST /sessions/stop` pour un script) ; les timelines `plainGoal` ne rapportent des buts que sur les lignes de tactique (jamais sur les signatures ni les en-têtes `:= by` seuls) ; les symboles de document ne sont disponibles qu'après indexation LSP (réessais ~9 s) ; le premier `import Mathlib.Tactic` peut élaborer plusieurs minutes avant la fin du traitement.

## 7. Sécurité

Authentification Bearer sur toutes les routes `/api/bridge/*` (hors `/bootstrap`), contrôle d'origine (`LEAN_BRIDGE_ALLOWED_ORIGINS`), confinement des chemins (`LEAN_WORKSPACE_ROOT`), workspace trust pour les projets externes. Voir `docs/security/THREAT_MODEL.md`.
