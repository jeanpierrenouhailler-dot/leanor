# Lean 4 Proof State Extraction Spike (`LEAN_PROOF_STATE_SPIKE`)

## 1. Mécanismes étudiés

L'extraction des états de preuve dans l'écosystème Lean 4 repose sur trois couches distinctes du serveur `lean --server` (souvent lancé via `lake env lean --server` pour résoudre les dépendances de projet et `Mathlib`) :

1. **LSP standard (JSON-RPC 2.0 sur stdio avec en-têtes `Content-Length`)** :
   - `initialize` / `initialized`
   - `textDocument/didOpen`, `textDocument/didChange`, `textDocument/didClose`
   - `textDocument/publishDiagnostics` (notification serveur)
2. **Extensions LSP propres à Lean 4 (texte formaté)** :
   - `$/lean/plainGoal` : retourne `{ goals: string[], rendered?: string }` pour une position `(line, character)`.
   - `$/lean/plainTermGoal` : retourne `{ goal: string, range: Range }` pour les termes hors mode tactique.
3. **Protocole Lean RPC intégré au LSP (`$/lean/rpc/*`) utilisé par `vscode-lean4` InfoView** :
   - `$/lean/rpc/connect` : ouvre une session RPC associée à un URI de document (`{ sessionId }`).
   - `$/lean/rpc/call` : invoque des méthodes Lean côté serveur sur le snapshot élaboré, notamment :
     - `Lean.Widget.getInteractiveGoals` (retourne `hyps[]`, `type` et `mvarId` sous forme d'arbres `CodeWithInfos`)
     - `Lean.Widget.getInteractiveTermGoal`
     - `Lean.Widget.getWidgets` (découverte des `UserWidget` enregistrés au point du curseur, base de `ProofWidgets4`).
   - `$/lean/rpc/release` / `$/lean/rpc/keepAlive` : gestion de durée de vie des références RPC (`RpcRef`).

## 2. Données réellement récupérées

- **Via LSP standard** : diagnostics complets (erreurs de type, buts non résolus, avertissements `sorry`, plages ligne/colonne exactes, version du document).
- **Via `$/lean/plainGoal` & `$/lean/plainTermGoal`** : chaînes pretty-printées contenant les hypothèses et le but courant séparés par `⊢`, ainsi que les buts de terme.
- **Via `$/lean/rpc/call` (`Lean.Widget.getInteractiveGoals`)** : liste structurée des buts (`mvarId`, `userName`), liste structurée des hypothèses (`names`, `fvarIds`, `isInstance`, `isRemoved`), et expressions typées représentées en arbres `CodeWithInfos` (`text` / `append` / `tag` contenant des infos de sous-expressions).

## 3. Données non accessibles directement

- **LSP standard seul** : ne fournit **aucune** information sur les objectifs courants ni sur le contexte local d'hypothèses.
- **Historique complet étape par étape (`ProofStep` / graphe DAG de tactiques)** : `plainGoal` et `getInteractiveGoals` n'exposent que l'état à une position donnée du curseur ; reconstruire l'arbre complet des tactiques d'une preuve exige soit d'interroger plusieurs positions après élaboration, soit une extension Lean/InfoTree dédiée.
- **Dépendances fines entre théorèmes (`Dependency`)** : non exposées directement dans `plainGoal` ; nécessitent soit `textDocument/definition` / `semanticTokens`, soit une inspection `InfoTree` / `Environment` côté Lean.
- **Sous-expressions cliquables dans `CodeWithInfos`** : les nœuds `tag` contiennent des références `SubexprInfo` / `RpcRef` dont l'expansion interactive (`LazyTrace`, popups de type) requiert des appels RPC supplémentaires (`Lean.Widget.InteractiveDiagnostics.infoToInteractive`) avant fermeture de la session RPC.

## 4. Limites du protocole

- **Asynchronisme de l'élaboration** : Lean élabore les fichiers de façon incrémentale et asynchrone (`$/lean/fileProgress`). Une requête `plainGoal` ou `getInteractiveGoals` envoyée avant la fin de l'élaboration de la ligne ciblée peut retourner `null` ou bloquer jusqu'à résolution.
- **Sensibilité à la version exacte de Lean** : les signatures internes des méthodes `Lean.Widget.*` peuvent évoluer entre versions mineures de Lean 4 (`v4.x`).
- **Absence de moteur dans le conteneur courant** : dans l'environnement d'audit actuel, `lean`, `elan` et `lake` sont absents ; la communication LSP réelle a donc été validée structurellement sur le protocole et préparée pour exécution réelle via `scripts/lean-proof-spike.ts` dès qu'une toolchain Lean 4 est installée.

## 5. Dépendances spécifiques à l'InfoView officielle

L'InfoView de `vscode-lean4` (`@leanprover/infoview`) couple une partie de son interface à l'API Webview de VS Code (`acquireVsCodeApi`) et à un pont RPC bidirectionnel (`RpcSessionAtPos`). Cependant, la couche protocole sous-jacente (`$/lean/rpc/connect`, `$/lean/rpc/call`, `$/lean/rpc/keepAlive`) est un mécanisme JSON-RPC standard transporté sur le même flux stdio LSP que n'importe quel client conforme peut consommer sans dépendre de VS Code.

## 6. Possibilités de réutilisation de ProofWidgets4

- **Ce qui est réutilisable** : le format de découverte `Lean.Widget.getWidgets` et les données JSON sérialisées par les `@[widget_module]` côté Lean 4.
- **Ce qui pose contrainte** : les widgets `ProofWidgets4` embarquent du JavaScript compilé destiné à être évalué dynamiquement dans l'InfoView via un runtime React/ESModule injecté. Pour des raisons de sécurité (sandbox, CSP stricte, absence d'exécution de code tiers non contrôlé dans le shell Desktop/Web), Lean Visual Lab **n'exécutera pas** de bundles arbitraires en Phase 0 et se limitera en Phase 1 à des adaptateurs typés pour des schémas de widgets explicitement approuvés.

> **Suite (décembre 2026)** : le sous-ensemble déclaratif est affiché, toujours sans exécuter de JavaScript. Voir [LEAN_WIDGETS.md](../specifications/LEAN_WIDGETS.md).

## 7. Solution recommandée

1. **Source primaire structurée** : `$/lean/rpc/connect` + `$/lean/rpc/call` (`Lean.Widget.getInteractiveGoals`) + `$/lean/rpc/keepAlive` pour obtenir des objets `Goal` et `Hypothesis` fidèles à Lean sans parsing heuristique.
2. **Repli explicite** : `$/lean/plainGoal` et `$/lean/plainTermGoal` lorsque la session RPC n'est pas disponible ou sur des versions antérieures.
3. **Autorité et dégradation gracieuse** : si Lean ne répond pas ou retourne `null`, afficher explicitement `Inconnu / Non disponible` (`availability: 'unavailable'`). Ne jamais déduire un état de preuve par regex sur le code source Lean.

## 8. Risques de maintenance

- Évolution des schémas JSON de `CodeWithInfos` et `InteractiveGoal` entre versions majeures/mineures de Lean 4.
- Fuites mémoire côté `lean --server` si `$/lean/rpc/release` n'est pas appelé ou si les sessions RPC ne sont pas nettoyées lors de la fermeture des documents.
- Coût d'initialisation de `lake env lean --server` sur les gros projets `Mathlib` (nécessite une gestion stricte des délais d'attente et de l'annulation).

## 9. Prototype reproductible

Le script `scripts/lean-proof-spike.ts` (`npm run spike:proof`) implémente le prototype reproductible complet :
- Détecte `lean` et `lake` sur la machine.
- Lance `lake env lean --server` (ou `lean --server`) dans `lean/examples/phase0-demo`.
- Envoie `initialize` -> `initialized` -> `textDocument/didOpen` sur `Phase0Demo/Basic.lean`.
- Attend `textDocument/publishDiagnostics`.
- Interroge `$/lean/rpc/connect` + `Lean.Widget.getInteractiveGoals` et `$/lean/plainGoal` sur la ligne de `intro hP` dans `implication_demo`.
- Ferme proprement le serveur via `shutdown` + `exit`.

## 10. Décisions reportées à la Phase 1

- Support complet du cycle `$/lean/rpc/keepAlive` / `$/lean/rpc/release` et résolution paresseuse des `SubexprInfo` pour le survol interactif des types.
- Extraction multi-lignes des transitions de tactiques (`ProofStep[]`) via `InfoTree` ou requêtes séquentielles indexées par `$/lean/fileProgress`.
- Conception du graphe visuel d'objectifs/hypothèses et rendu sécurisé des sous-ensembles `ProofWidgets4`.
