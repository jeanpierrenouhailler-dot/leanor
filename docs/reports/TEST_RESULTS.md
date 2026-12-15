# Résultats des Tests et Vérifications — Lean Visual Lab (leanor)

Date : 2026-12-15  
Environnement d'exécution : Conteneur Linux (`node v22.24.0`, `bun 1.4.5`, `vitest 5.1.2`, `tsc 7.0.2`, `prettier 3.10.2`, `vite 8.4.2`, `esbuild 0.25.0`).  
Outils absents de ce conteneur : `lean` (MISSING), `lake` (MISSING), `elan` (MISSING), `rustc` (MISSING), `cargo` (MISSING).

---

## 1. Synthèse des exécutions réelles

| Contrôle | Commande exécutée | Statut | Résultat exact observé |
| --- | --- | --- | --- |
| Formatage Prettier | `npm run format:check` | **PASSÉ** | `All matched files use Prettier code style!` |
| Typage TypeScript | `npm run lint` (`tsc --noEmit`) | **PASSÉ** | `exit 0` (0 erreur) |
| Suite de tests complète | `npm test` (`vitest run`) | **PASSÉ (avec 1 fichier ignoré)** | **20/21 fichiers passés**, **1/21 ignoré** (`tests/integration/leanLsp.integration.test.ts`) ; **120/122 tests passés**, **2/122 ignorés** (durée `44.78s`, 0 warning `act(...)`) |
| Build client Web | `npm run build` (`vite build`) | **PASSÉ** | 1690 modules transformés en `900ms` → `dist/index.html` (1.36 kB), `dist/assets/index-DeBaZ3i9.css` (53.27 kB), `dist/assets/index-CTziEgGs.js` (758.83 kB) |
| Build bundle Lean Bridge | `npm run build:bridge` | **PASSÉ** | `dist-bridge/lean-bridge.cjs` (`1.4mb`) généré en `215ms` |
| Audit des dépendances | `bun audit` | **PASSÉ** | `No vulnerabilities found (checked 342 packages)` (`exit 0`) |

---

## 2. Détail par catégorie de tests (`npm test`)

### 2.1 Tests unitaires (`tests/unit/` — 5 fichiers, 29 tests passés)
- `tests/unit/proofModel.test.ts` : **10/10 passés** (dérivation d'état, `isDirty` → `not_verified`, divergence `diagnosticVersion` → `checking`, chronologie, arbre).
- `tests/unit/mathlibBridge.test.ts` : **6/6 passés** (`incompatible_toolchain`, détection `elanInstalled`, `MathlibProjectManager.cancel()`).
- `tests/unit/openRouter.test.ts` : **6/6 passés** (balises XML `<lean_context>`/`<learner_question>`, rejet JSON surdimensionné/malformé via `OpenRouterError`).
- `tests/unit/leanProtocol.test.ts` : **5/5 passés**.
- `tests/unit/detectorFallback.test.ts` : **2/2 passés**.

### 2.2 Tests de sécurité (`tests/security/` — 2 fichiers, 17 tests passés)
- `tests/security/bridgeSecurity.test.ts` : **9/9 passés** (Workspace Trust, timeout LSP, rejet DNS rebinding `Host` → `403 HOST_NOT_ALLOWED`, ignorance `X-Forwarded-Host` quand `!trustProxy`, borne de capacité `SessionTokenManager`, auth `/mathlib/cancel`).
- `tests/security/projectMutations.test.ts` : **8/8 passés** (`WORKSPACE_ROOT_PROTECTED` contre suppression/renommage de la racine, rejet écritures `.git`/`.lake`/`FORBIDDEN_FILE_PATH`, rejet symlinks, rejet fichiers `>1 Mio`).

### 2.3 Tests frontend (`tests/frontend/` — 12 fichiers, 72 tests passés)
- `tests/frontend/guidedWorkflow.test.tsx` : **12/12 passés**.
- `tests/frontend/webApp.test.tsx` : **11/11 passés**.
- `tests/frontend/projectPanel.test.tsx` : **8/8 passés**.
- `tests/frontend/mathlibLibrary.test.tsx` : **7/7 passés**.
- `tests/frontend/proofFlowBranches.test.tsx` : **5/5 passés** (branches, dépendances, navigation clavier + exclusion `<input>`, zoom/repli/mode compact/`heuristicParentBadge`).
- `tests/frontend/onboardingTour.test.tsx` : **5/5 passés** (0 warning `act(...)`).
- `tests/frontend/aiAssistant.test.tsx` : **5/5 passés** (modèle, champs transmis, fermeture `Escape` de `SettingsModal`).
- `tests/frontend/systemStatus.test.tsx` : **5/5 passés**.
- `tests/frontend/docsAndTooltips.test.tsx` : **5/5 passés**.
- `tests/frontend/fileKinds.test.tsx` : **4/4 passés**.
- `tests/frontend/workbenchUx.test.tsx` : **3/3 passés** (divulgation progressive, persistance `lvl.disclosureLevel`, non-simulation lorsque déconnecté, `subexprStale`, états `MathlibLibraryView`).
- `tests/frontend/verificationBadge.test.tsx` : **2/2 passés**.

### 2.4 Tests d'intégration (`tests/integration/` — 1 fichier passé, 1 fichier ignoré)
- `tests/integration/lspTransport.test.ts` : **2/2 passés** (transport stdio JSON-RPC complet, récupération `-32801` sur `getDocumentSymbols` et `getProofTimeline`, rejet diagnostics de version obsolète).
- `tests/integration/leanLsp.integration.test.ts` : **2/2 ignorés (SKIPPED)** — condition explicite de garde lorsque le binaire `lean` n'est pas installé dans l'environnement (`lean: MISSING`).

---

## 3. Contrôles non exécutés dans ce conteneur (environnement local requis)

Les vérifications suivantes n'ont **pas** été exécutées ici en raison de l'absence de `lean`, `lake`, `elan`, `rustc` et `cargo` dans le conteneur (et de l'absence de navigateur Playwright/serveur permanent démarré manuellement) :

1. **`cd lean/examples/phase0-demo && lake build`** : non exécuté (`lake` absent) — la compilation réelle de `Phase0Demo/ProgressiveExamples.lean` par Lean 4.14.0 reste à valider sur poste équipé.
2. **`npm run test:integration` sur vrai `lean --server`** : les 2 cas de `tests/integration/leanLsp.integration.test.ts` ont été ignorés faute de binaire `lean`.
3. **`npm --prefix apps/desktop run build`** : compilation Rust/Tauri 2 et vérification du packaging DEB/RPM/AppImage/pacman (incluant `ProgressiveExamples.lean`) non exécutées (`rustc`/`cargo` absents).
4. **`node tests/e2e/smoke.e2e.mjs` / parcours navigateur complet** : nécessite un serveur HTTP en écoute sur `127.0.0.1:3000` (non lancé via `run_command` conformément aux contraintes d'exécution).
