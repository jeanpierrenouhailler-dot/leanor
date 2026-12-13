# Lean Visual Lab — Phase 0

Application publique d'exploration et de visualisation pédagogique des preuves formelles produites par **Lean 4**.

> **Règle d'autorité formelle** : Lean 4 est le seul moteur autorisé à confirmer la validité d'une preuve. L'application ne simule jamais une vérification formelle et distingue explicitement les réponses issues de Lean 4, les données dérivées, les exemples statiques et les futures propositions IA.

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

## Lancement Web

Démarre le serveur Express (hébergeant `/api/bridge` + WebSocket) et Vite sur le port `3000` :

```bash
npm run dev
```

Build de production :

```bash
npm run build
```

## Lancement Desktop (Tauri 2)

Depuis un environnement disposant de Rust (`rustc`, `cargo`) et des bibliothèques WebView du système (voir `apps/desktop/README.md`) :

```bash
npm --workspace=@lvl/desktop run dev
```

## Configurer et tester le projet Lean de démonstration

Le projet isolé se trouve dans `lean/examples/phase0-demo` :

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
npm run lint
npm run format:check
npm run test:unit
npm run test:security
npm run test:frontend
npm run test:integration
```

Note : `tests/integration` exécute des tests contre un vrai serveur LSP `lean --server` lorsqu'il est installé, et signale explicitement les tests ignorés lorsque `lean` est absent de l'environnement.

## Limitations connues (Phase 0)

- L'interface ne fournit pas encore de graphe d'arbre de preuve complet ni d'assistant IA (périmètre réservé aux phases ultérieures).
- Les widgets interactifs riches `ProofWidgets4` nécessitent une intégration dédiée en phase 1.
- La compilation Desktop Tauri requiert un environnement équipé de Rust et des SDK natifs Linux/Windows/macOS.

## Dépannage

- **« Service Lean non installé »** : installez `elan` puis exécutez `lake build` dans `lean/examples/phase0-demo` pour télécharger la toolchain `v4.14.0`.
- **« Origine non autorisée » (`403`)** : vérifiez `LEAN_BRIDGE_ALLOWED_ORIGINS` et accédez via `http://localhost:3000`.
- **« Chemin hors répertoire autorisé » (`403`)** : configurez `LEAN_WORKSPACE_ROOT` avec le chemin absolu du dossier contenant vos projets Lean.
