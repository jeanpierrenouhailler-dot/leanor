# Spécification Technique — Phase 1 : Visualisation Interactive, Cycle RPC & Workspace Trust

## 1. Objectifs de la Phase 1

Dans la continuité de la fondation Phase 0, la Phase 1 met en place :

1. **Cycle de vie complet Lean RPC (`services/lean-bridge`)** :
   - Gestion des sessions `$/lean/rpc/connect` avec maintien en vie automatique (`$/lean/rpc/keepAlive` toutes les 15 s, `.unref()`) et libération explicite (`$/lean/rpc/release`) à la fermeture du document ou à l'arrêt de la session LSP.
   - Support des notifications `$/lean/fileProgress` pour indiquer en temps réel au client quand Lean 4 élabore un fichier.
   - Extraction multi-positions `getProofTimeline` (`POST /api/bridge/proof-timeline`) bornée à 25 positions valides maximum, produisant un `ProofTimeline` (`ProofStep[]`, `ProofSnapshot[]`, `Dependency[]`).

2. **Visualiseur Interactif de Preuve (`@lvl/visualizations` — `ProofFlowVisualizer`)** :
   - Chaîne interactive des étapes de tactiques avec contrôles de lecture (`Précédent`, `Lecture/Pause`, `Suivant`, `Début`) et synchronisation du curseur de l'éditeur.
   - Vue du flux `Hypothèses → But` pour l'étape sélectionnée.
   - Mode hors-ligne strictement honnête : lorsque Lean 4 n'est pas connecté, aucune vérification formelle n'est simulée ; un bouton explicite permet d'explorer l'illustration pédagogique `implication_demo` marquée `origin: 'static-example'` et `isFormalProof: false`.

3. **Workspace Trust (`WorkspaceTrustRegistry` & `WorkspaceTrustModal`)** :
   - Prévention de l'exécution non sollicitée de code d'élaboration (`lakefile.lean`, macros Lean) lors de l'ouverture de dossiers externes dans `LEAN_WORKSPACE_ROOT`.
   - Tout projet externe inspecté reçoit initialement `trustStatus: 'untrusted'` (lecture seule). Le démarrage d'une session Lean (`POST /api/bridge/sessions/start`) est bloqué par HTTP `403 PROJECT_NOT_TRUSTED` tant que l'utilisateur n'a pas approuvé explicitement le projet via `WorkspaceTrustModal` (`POST /api/bridge/projects/trust` avec `confirmed: true`).
   - Seul le projet de démonstration isolé (`lean/examples/phase0-demo`) dispose du statut `trusted-demo` par défaut.

4. **Temps réel WebSocket (`apps/web`)** :
   - Diffusion en direct depuis `LeanBridge` vers `apps/web` des événements `diagnostics`, `fileProgress`, `sessionChanged` et `log`.

## 2. Invariants préservés

- **Règle 1 (Autorité formelle Lean 4)** : Seuls `lean-lsp`, `lean-rpc` et `lean-cli` peuvent produire un statut `verified_by_lean` ou `failed_in_lean`. Les notes pédagogiques et l'exemple statique `implication_demo` conservent `isFormalProof: false`.
- **Règle 2 (Ouverture non destructive)** : Aucun fichier source utilisateur n'est modifié automatiquement sur disque.
- **Règle 5 (Vérification réelle)** : Toute absence de binaires `lean` / `lake` / `elan` / `cargo` sur l'hôte est signalée honnêtement sans simulation.
