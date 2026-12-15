# Rapport d'Implémentation des Améliorations — Lean Visual Lab (leanor)

Date : 2026-12-15  
Référence d'audit : `docs/reports/IMPROVEMENT_AUDIT.md`

Ce document recense l'ensemble des modifications P0, P1 et P2 effectivement implémentées, vérifiées et livrées sur le dépôt, sans modifier les acquis des Phases 0 à 3 ni altérer l'autorité formelle exclusive de Lean 4.

---

## 1. Correctifs P0 — Autorité Lean, Versioning, Récupération LSP & Sécurité

### 1.1 Cohérence stricte version document ↔ diagnostics LSP et état sale (`isDirty`)
- **`packages/proof-model/src/factories.ts`** :
  - `deriveVerificationStatus(...)` ne renvoie plus `verified_by_lean` lorsque `isDirty` est vrai (retour explicite à `not_verified`), ni lorsque `diagnosticVersion !== documentVersion` ou qu'un diagnostic porte un `documentVersion` divergent (retour explicite à `checking`).
- **`services/lean-bridge/src/lspClient.ts`** :
  - Suivi de `documentVersions` et `diagnosticVersions` par URI ; rejet des notifications `textDocument/publishDiagnostics` et `$/lean/fileProgress` appartenant à un URI fermé ou à une version obsolète.
  - Purge atomique des diagnostics, progressions et sessions RPC obsolètes lors de la réouverture ou de la fermeture d'un document.
- **`apps/web/src/App.tsx`** :
  - Ajout de compteurs générationnels (`opSeqRef`, `timelineSeqRef`, `subexprSeqRef`) pour ignorer toute réponse asynchrone tardive après changement de document, de projet ou fermeture de session.
  - Invalidation/marquage d'obsolescence (`subexprStale`) de `inspectedSubexpr` lors d'un déplacement de curseur ou d'une édition du code source.

### 1.2 Récupération automatique des redémarrages worker LSP (`-32801`)
- **`services/lean-bridge/src/bridgeService.ts`** & **`services/lean-bridge/src/lspClient.ts`** :
  - Généralisation de la récupération bornée (`1` tentative de réouverture max après purge RPC/version/diagnostics) aux opérations `getDocumentSymbols`, `getProofTimeline` et `getSubexprInfo`, en complément de `updateDocument` et `getProofInformation`.

### 1.3 Durcissement sécurité réseau HTTP/WS & confinement filesystem
- **`services/lean-bridge/src/security.ts`**, **`httpServer.ts`**, **`cli.ts`**, **`types.ts`**, **`server.ts`** :
  - `trustProxy` est désormais `false` par défaut en local (opt-in explicite via configuration/CLI), empêchant l'usurpation de `X-Forwarded-Host`.
  - Validation stricte de l'en-tête `Host` contre les attaques par DNS rebinding lorsque `!trustProxy` (retour `403 HOST_NOT_ALLOWED`).
  - Renforcement de `/api/bridge/bootstrap` : validation d'origine même en l'absence d'en-tête `Sec-Fetch-Site`.
  - Limitation de la capacité du `SessionTokenManager` (`maxActiveTokens` avec éviction bornée) et configuration `app.set('trust proxy', 1)` côté `server.ts`.
- **`services/lean-bridge/src/bridgeService.ts`** :
  - Protection des racines autorisées (`WORKSPACE_ROOT_PROTECTED`) : `deleteProject`, `renameProject` et `trustProject` exigent un sous-répertoire strict des racines et refusent toute mutation de `LEAN_WORKSPACE_ROOT` lui-même.
  - `saveProjectFile` rejette les écritures dans `.git` et `.lake` (`FORBIDDEN_FILE_PATH`), les liens symboliques et les fichiers dépassant 1 Mio (`FILE_TOO_LARGE`).

### 1.4 Nettoyage dépendances & reproductibilité CI
- **`package.json` & `.env.example`** :
  - Suppression de la dépendance inutilisée `@google/genai` tout en conservant `metadata.json` intact.
  - Mise à jour de `.env.example` pour refléter les variables réellement consommées (`LEAN_BRIDGE_PORT`, `LEAN_WORKSPACE_ROOT`, `LEAN_BRIDGE_TRUST_PROXY`, `OPENROUTER_API_KEY`, etc.).
- **`.github/workflows/ci.yml`** :
  - Utilisation reproductible de Bun (`oven-sh/setup-bun` aligné avec `bun.lock`) à la place de `npm ci || npm install`.
  - Exécution explicite de `npm run format:check`, `npm run lint`, `npm test`, `npm run build`, `npm run build:bridge` et `bun audit`.

---

## 2. Améliorations P1 — Visualisations, Pédagogie, IA, Mathlib & Exemples

### 2.1 Visualiseur d'arbre et chronologie de preuves
- **`packages/visualizations/src/ProofTreeGraph.tsx`** :
  - Contrôles de zoom (`75%`, `100%`, `125%`, `150%` + réinitialisation) avec conteneur défilant (`overflow-auto`).
  - Repli/dépliage individuel des branches (`aria-expanded`), mode compact activable manuellement ou automatiquement sur grands graphes, surlignage du chemin actif (`activePathKeys`).
  - Badge explicite `heuristicParentBadge` lorsque la parenté de branche est positionnelle (`mvarId === null`).
- **`packages/visualizations/src/ProofFlowVisualizer.tsx`** :
  - Navigation clavier complète (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`) sur la région interactive, tout en ignorant les frappes dans `<input>`, `<textarea>`, `<select>` et `[contenteditable="true"]`.
- **`packages/visualizations/src/ProofStateView.tsx`** & **`apps/web/src/components/WorkbenchView.tsx`** :
  - Divulgation progressive à 3 niveaux persistée dans `localStorage` sous la clé `lvl.disclosureLevel` (`discovery` / `intermediate` / `expert`).
  - Mention pédagogique claire indiquant que l'état affiché correspond à l'état **avant exécution de la tactique**, avertissement visuel `subexprStale` si la sous-expression inspectée date d'une position précédente, et non-simulation stricte lorsque Lean est déconnecté (`engine_unavailable`).

### 2.2 Assistant IA pédagogique OpenRouter
- **`services/lean-bridge/src/openRouter.ts`** :
  - Encadrement strict des entrées utilisateur et du contexte Lean par des balises XML (`<lean_context>`, `<learner_question>`) et rappel système interdisant toute validation de preuve.
  - Lecture bornée des réponses JSON et gestion typée (`OpenRouterError`) des payloads tronqués, surdimensionnés ou malformés.
- **`apps/web/src/components/AiAssistantCard.tsx`** :
  - Affichage explicite du modèle actif (`modelName`), des champs transmis au service (`transmittedFieldsValue`) et du disclaimer rappelant que Lean 4 reste l'unique vérificateur.

### 2.3 Bibliothèque Mathlib
- **`services/lean-bridge/src/mathlib.ts`**, **`httpServer.ts`**, **`cli.ts`**, **`server.ts`**, **`apps/web/src/bridgeClient.ts`**, **`apps/web/src/components/MathlibLibraryView.tsx`** :
  - Détection dédiée de `incompatible_toolchain` (toolchain locale incompatible avec `mathlib4`) et des binaires hôtes (`lean`/`lake` via `elanInstalled`).
  - Ajout de la route `POST /api/bridge/mathlib/cancel`, méthode `MathlibProjectManager.cancel()` et arrêt propre des processus enfants lors de l'extinction du bridge.
  - Mention UI de la provenance du catalogue curaté et du statut réel de vérification `#check` par Lean 4.

### 2.4 Accessibilité, Design & I18n
- **`apps/web/src/components/SettingsModal.tsx`** : fermeture via la touche `Escape`.
- **`apps/web/src/components/GuidedWorkflow.tsx`**, **`WorkbenchView.tsx`** : meilleur passage à la ligne sur petits écrans et suppression de tout badge pilule (`rounded-full`) décoratif.
- **`packages/i18n/src/translations.ts`** : ajout complet des nouvelles clés avec parité stricte FR/EN.

### 2.5 Exemples Lean progressifs & packaging Desktop
- **`lean/examples/phase0-demo/Phase0Demo/ProgressiveExamples.lean`** (nouveau module, `Init`/`Core` uniquement, sans dépendance Mathlib) :
  - `arith_reorder_demo` (calcul arithmétique de base)
  - `or_comm_and_demo` (conjonction et disjonction)
  - `quantifiers_demo` (quantificateurs universel et existentiel)
  - `zero_add_induction_demo` (récurrence sur `Nat`)
- **`lean/examples/phase0-demo/Phase0Demo.lean`** : import de `Phase0Demo.ProgressiveExamples`.
- **`lean/examples/phase0-demo/Phase0Demo/Basic.lean`** : **strictement inchangé** afin de préserver les numéros de ligne des tests d'intégration réels.
- **`apps/desktop/src-tauri/tauri.conf.json`** : ajout de `ProgressiveExamples.lean` dans `bundle.resources`.

---

## 3. Tests, Documentation Architecture, Sécurité & Gouvernance

### 3.1 Suite de tests de non-régression
- **Nouveau fichier** : `tests/frontend/workbenchUx.test.tsx` (divulgation progressive, persistance `lvl.disclosureLevel`, état `engine_unavailable` non simulé, `subexprStale`, `MathlibLibraryView` `incompatible_toolchain` + annulation).
- **Fichiers enrichis** :
  - `tests/unit/proofModel.test.ts` (tampon sale `isDirty`, divergence `diagnosticVersion` / `documentVersion`)
  - `tests/integration/lspTransport.test.ts` (récupération `-32801` sur `getDocumentSymbols` et `getProofTimeline`, rejet des diagnostics obsolètes)
  - `tests/security/bridgeSecurity.test.ts` (DNS rebinding `Host` brut → `403 HOST_NOT_ALLOWED`, `X-Forwarded-Host` ignoré par défaut, borne de capacité `SessionTokenManager`, authentification `/mathlib/cancel`)
  - `tests/security/projectMutations.test.ts` (`WORKSPACE_ROOT_PROTECTED`, garde `.git`/`.lake`/`FORBIDDEN_FILE_PATH`, rejet symlink, `FILE_TOO_LARGE`)
  - `tests/unit/mathlibBridge.test.ts` (`incompatible_toolchain`, `cancel()`)
  - `tests/unit/openRouter.test.ts` (isolation XML, rejet JSON malformé/surdimensionné)
  - `tests/frontend/proofFlowBranches.test.tsx` (navigation clavier + exclusion `<input>`, zoom/reset/repli/mode compact/`heuristicParentBadge`)
  - `tests/frontend/aiAssistant.test.tsx` (transparence modèle/champs transmis, fermeture `Escape` de `SettingsModal`)
  - `tests/frontend/onboardingTour.test.tsx` (suppression des 4 warnings React `act(...)`)

### 3.2 Documentation & gouvernance OSS
- Mis à jour : `docs/architecture/OVERVIEW.md`, `docs/architecture/DATA_MODEL.md`, `docs/security/THREAT_MODEL.md` (scénarios PoC et contre-mesures), `docs/specifications/PHASE_3.md`, `README.md`, `CONTEXT.md`, `CHANGELOG.md`.
- Créés : `CONTRIBUTING.md`, `SECURITY.md`, `docs/RELEASE_READINESS.md` (documentant explicitement l'absence de `LICENSE` comme **bloquante** avant diffusion publique).
