# Points Ouverts et Risques Résiduels — Lean Visual Lab (leanor)

Date : 2026-12-15

Ce document liste de manière transparente les éléments bloquants, les validations non exécutables dans ce conteneur et les pistes d'évolution structurelles identifiées lors de l'audit.

---

## 1. Décision bloquante avant diffusion publique

### 1.1 Absence de fichier `LICENSE` à la racine du dépôt (**BLOQUANT** — RÉSOLU le 2026-12-15)
- **Constat initial** : Aucun fichier `LICENSE` n'était présent à la racine du projet.
- **Impact** : Sans licence explicite, le dépôt reste juridiquement sous régime « tous droits réservés » et ne peut pas être redistribué, packagé ou réutilisé comme logiciel open source.
- **Action requise** : Le mainteneur du projet doit choisir et commiter un fichier `LICENSE` (ex. Apache-2.0, MIT, etc.) avant toute publication ou release publique. Aucune licence n'a été choisie ni inventée automatiquement.
- **Résolution** : Le mainteneur a choisi la licence **MIT** ; le fichier `LICENSE` est commité à la racine et `package.json` / `tauri.conf.json` déclarent `"license": "MIT"`. Ce point n'est plus bloquant.

---

## 2. Validations à exécuter sur poste local (Lean 4 + Rust/Tauri)

Ces vérifications n'ont pas pu être exécutées dans ce conteneur Linux car `lean`, `lake`, `elan`, `rustc` et `cargo` y sont absents :

1. **Compilation Lean 4 des nouveaux exemples progressifs** :
   - Commande : `cd lean/examples/phase0-demo && lake build`
   - Cible : confirmer la compilation sans erreur ni `sorry` de `Phase0Demo/ProgressiveExamples.lean` (`arith_reorder_demo`, `or_comm_and_demo`, `quantifiers_demo`, `zero_add_induction_demo`) avec la toolchain épinglée `v4.14.0` (et vérifier sur poste cible en Lean 4.36.0 si différent).
2. **Exécution réelle des tests d'intégration Lean LSP** :
   - Commande : `npm run test:integration`
   - Cible : lever le skip sur les 2 tests de `tests/integration/leanLsp.integration.test.ts` contre un vrai processus `lean --server`.
3. **Compilation Desktop Tauri 2 et vérification des ressources embarquées** :
   - Commande : `npm --prefix apps/desktop run build`
   - Cible : confirmer le build Rust/Tauri et la présence effective de `ProgressiveExamples.lean` et `dist-bridge/lean-bridge.cjs` dans les paquets produits.
4. **Test smoke HTTP & navigateur réel** :
   - Commande : `node tests/e2e/smoke.e2e.mjs` contre une instance lancée localement sur le port `3000`, puis contrôle visuel de la chronologie, du zoom/repli de l'arbre, des 3 niveaux de divulgation, de l'annulation Mathlib et du mode démo.

---

## 3. Limites techniques et chantiers structurels pour les phases suivantes (Phase 4+)

1. **Filiation des branches sans `mvarId`** :
   - Lorsque Lean ou un futur tactic ne fournit pas de `mvarId` / parenté explicite pour une sous-étape, la relation parent-enfant reste positionnelle et est désormais signalée par le badge `heuristicParentBadge` (`Parenté inférée`) dans `ProofTreeGraph`. L'intégration future de widgets RPC Lean (`ProofWidgets4` / infotrees complets) permettra d'enrichir la précision structurelle.
2. **Durcissement du bootstrap desktop Tauri** :
   - En mode Tauri, le jeton éphémère transite actuellement via `/api/bridge/bootstrap` restreint aux origines Tauri vérifiées (`tauri://localhost`, `http://tauri.localhost`, `https://tauri.localhost`). Une évolution vers un passage direct du jeton par commande IPC Tauri Rust → WebView éliminerait même l'exposition sur la boucle locale.
3. **Couverture E2E navigateur automatisée (Playwright)** :
   - `tests/e2e/smoke.e2e.mjs` vérifie aujourd'hui les endpoints HTTP/API ; l'ajout d'un scénario Playwright headless automatisé dans un environnement avec navigateur + Lean 4 complèterait la non-régression bout en bout de l'interface.
4. **Nettoyage Prettier hors périmètre `package.json`** :
   - Comme relevé lors des sessions précédentes, le script `npm run format:check` couvre `apps`, `packages`, `services`, `tests` et `server.ts` ; si un futur contributeur élargit Prettier à `scripts/` ou aux configs racine, une passe d'harmonisation dédiée pourra être nécessaire.
5. **Récupération sur timeout LSP long (premier import `Mathlib`)** :
   - Le garde-fou client reste fixé à 3 minutes et le bridge réouvre automatiquement le document après redémarrage worker (`-32801`). Lors de très gros builds `lake` initiaux, un suivi encore plus fin par artefact Lake pourrait améliorer le retour utilisateur.
