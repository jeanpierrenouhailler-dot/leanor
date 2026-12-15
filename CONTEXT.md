# CONTEXT — Lean Visual Lab

Document de contexte à jour, destiné aux contributeurs humains et aux agents (cloud ou local). Dernière mise à jour : 2026-12-15, état **Phase 3 terminée + bibliothèque Mathlib, assistant IA OpenRouter, parcours guidé et documentation intégrée**.

## 1. Qu'est-ce que ce projet ?

« Lean Visual Lab » est une application d'exploration et de visualisation pédagogique des preuves formelles **Lean 4** : chronologie de tactiques jouable, graphe d'arbre de preuve ramifié, inspection de sous-expressions et contour de document — toutes les données formelles proviennent d'un vrai moteur Lean 4 via LSP et RPC.

### Règles non négociables

1. **Autorité formelle** : Lean 4 est le seul moteur autorisé à confirmer une preuve. Les données sont tracées par origine (`lean-lsp`, `lean-rpc`, `lean-cli`) ; les exemples pédagogiques statiques sont explicitement marqués `origin: 'static-example'` et `isFormalProof: false`. On n'invente jamais d'entrée quand Lean ne répond rien.
2. **Ouverture non destructive** : aucun fichier source utilisateur n'est modifié automatiquement. Les projets externes sont en lecture seule, avec approbation de confiance explicite (workspace trust) avant toute session Lean.
3. **Honnêteté des états** : l'absence de binaires (`lean`, `cargo`…) est signalée, jamais simulée. Les exemples statiques ne constituent pas une confirmation formelle.

## 2. Architecture

Monorepo npm (workspaces `apps/*`, `packages/*`, `services/*`) :

- `apps/web` — frontend React/TypeScript (Vite) : accueil épuré, atelier de preuve, `GuidedWorkflow` (6 étapes déplaçables), `VerificationBadge`, `MathlibLibraryView`, `DocsView` (Glossaire + Encyclopédie), `AiAssistantCard`, `SettingsModal` (avec « État du système » et réglage OpenRouter) et visite guidée auto-démo.
- `apps/desktop` — shell Tauri 2 ; lance le bridge en arrière-plan (`npx tsx` en dépôt, `node <resource_dir>/lean-bridge.cjs` en packagé) ; installateurs DEB/RPM/AppImage/pacman.
- `services/lean-bridge` — bridge Node (Express + WebSocket, port `43120`) : sessions LSP (`lean --server`), RPC Lean (`$/lean/rpc/*`), API REST `/api/bridge/*` avec authentification Bearer, contrôle d'origine, confinement de chemins, gestion `mathlib-demo` (`mathlib.ts`), client OpenRouter `:free` (`openRouter.ts`), scan/CRUD projets (`/projects/rename`, `/projects/delete`, `/projects/save-file`) et repli de détection directe sur `~/.elan/toolchains/*/bin` (`detector.ts`).
- `packages/proof-model` — types partagés (`ProofTimeline`, `ProofStep`, `Goal`, `ProofGraph`, `ProofGoalBranch`…).
- `packages/i18n` — traductions bilingues **FR/EN** (parité et longueur des infobulles vérifiées par `tests/frontend/docsAndTooltips.test.tsx`).
- `packages/ui`, `packages/visualizations`, `packages/math-renderer`, `packages/lean-protocol` — composants (`InfoTip`), visualiseurs (`ProofFlowVisualizer`, `ProofTreeGraph`), rendu mathématique, protocole LSP/RPC.
- `lean/examples/phase0-demo` — projet Lean de démonstration isolé (`trusted-demo`) ; les théorèmes pédagogiques sont dans `Phase0Demo/Basic.lean` (l'entrée `Phase0Demo.lean` n'a aucun symbole).
- `docs/` — spécifications par phase (`specifications/PHASE_{0..3}.md`), ADR, modèle de menace (`security/THREAT_MODEL.md`), rapports de validation et de reprise (`reports/`, dont `2026-12-15-session-agent-interface-gardes-fous-parcours.md`).

## 3. État d'avancement

| Phase | Périmètre                                                                                                 | État        |
| ----- | --------------------------------------------------------------------------------------------------------- | ----------- |
| 0     | Fondation technique, Lean Bridge, validation LSP                                                          | ✅ Terminée |
| 1     | Visualisation interactive, cycle RPC, workspace trust, WebSocket temps réel                               | ✅ Terminée |
| 2     | Symboles de document, inspection de sous-expressions, diffs d'étapes, arbre de preuve ramifié, onboarding | ✅ Terminée |
| 3     | Résolution réelle des dépendances Lean, arbre de buts par `mvarId`/case, branches interactives            | ✅ Terminée |

Au-delà (livrés sur `main`, voir `CHANGELOG.md` et `docs/reports/2026-12-15-session-agent-interface-gardes-fous-parcours.md`) :

- **Assistant pédagogique IA (OpenRouter, modèles gratuits `:free` uniquement)** : intégré (bridge `/ai/*`, réglages, panneau atelier) sous la règle d'autorité (`origin: 'ai-proposal'`, `isFormalProof: false`, clé API en mémoire du bridge uniquement).
- **Bibliothèque Mathlib** : page « Bibliothèque » avec catalogue curaté en accordéon, projet isolé `mathlib-demo` créé à la demande dans `LEAN_WORKSPACE_ROOT` (`~/.local/share/LeanVisualLab/workspace`, hors dépôt) via `/mathlib/status` + `/mathlib/setup`, rapatriement vérifié dans l'éditeur.
- **Parcours guidé & ergonomie débutants** : panneau déplaçable en 6 étapes (`GuidedWorkflow`, surbrillance `data-tour`, verdict vert/rouge sur `verification-result`, retour en arrière), `VerificationBadge`, distinction des fichiers non-`.lean` (`lakefile.toml`, `lean-toolchain`…), page « Documentation » (Glossaire 24 termes + Encyclopédie 6 chapitres + ~60 `InfoTip` FR/EN), diagnostics/versions/faisabilité déplacés vers Paramètres → « État du système », scan récursif (`depth <= 4`, hors `.lake`/`node_modules`/`build`) + sauvegarde/renommage/suppression via modales dédiées (`ProjectRenameModal`, `ProjectDeleteModal`), et garde-fou d'inactivité (3 min / plafond 10 min) réarmé par la progression granulaire `$/lean/fileProgress` (`L<ligne>/<total>`).
- **Récupération LSP worker** : `lspClient.ts` + `bridgeService.ts` détectent les pertes de fichier après redémarrage du worker Lean (réouverture auto sur `updateDocument` et `-32801` sur `getProofInformation`).
- **Suites connues / chantiers reportés** : widgets `ProofWidgets4`, et généralisation de la récupération `-32801` (« closed file ») à `getDocumentSymbols` et `getProofTimeline`.

## 4. Workflow de développement (agent cloud + machine locale)

- L'**agent cloud** (conteneur Web, sans Lean ni Rust) développe, teste (unitaires/sécurité/frontend) et pousse sur `main`.
- La **machine locale** (Lean 4.36.0 + Rust/Tauri installés) tire, valide contre le vrai moteur (`npm run test:integration`, build desktop), exécute l'application, diagnostique les retours utilisateur et documente les résultats dans `docs/reports/` à destination de l'agent cloud.
- Les messages et commits sont en anglais ; la documentation utilisateur et les rapports sont en français.

## 5. Commandes de référence

```bash
npm install
npm run dev                 # Web : Express + Vite sur :3000
npm run lint                # typecheck TypeScript
npm run format:check        # Prettier (périmètre officiel)
npm run test:unit && npm run test:security && npm run test:frontend
npm run test:integration    # vrai serveur LSP Lean 4 (ignoré si lean absent)
npm run build && npm run build:bridge
npm --prefix apps/desktop run build   # installateurs Tauri (nécessite Rust)
```

Pièges connus côté local : lancer le binaire desktop avec `env -u LD_LIBRARY_PATH -u LD_PRELOAD WAYLAND_DISPLAY=wayland-0 DISPLAY=:0` ; limite de `maxConcurrentSessions: 2` côté bridge (libérer via `POST /sessions/stop`) ; les timelines `plainGoal` ne rapportent des buts que sur les lignes de tactique (jamais sur les signatures ni les en-têtes `:= by` seuls) ; les symboles de document ne sont disponibles qu'après indexation LSP (réessais ~9 s) ; le premier `import Mathlib.Tactic` peut élaborer plusieurs minutes avant la fin du traitement.

## 6. Sécurité

Authentification Bearer sur toutes les routes `/api/bridge/*` (hors `/bootstrap`), contrôle d'origine (`LEAN_BRIDGE_ALLOWED_ORIGINS`), confinement des chemins (`LEAN_WORKSPACE_ROOT`), workspace trust pour les projets externes. Voir `docs/security/THREAT_MODEL.md`.
