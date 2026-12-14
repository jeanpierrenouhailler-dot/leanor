# Lean Visual Lab — Phase 2 Finishing Touches & Phase 3 Foundations

## 1. Phase 2 Finishing Touches

### 1.1 Exact Tactic Line Semantics (`collectTimelinePositions`)
Lean 4 `$/lean/plainGoal` reports no goals on declaration signature lines or before `:= by` headers.
- `collectTimelinePositions` (`apps/web/src/App.tsx`) now skips signature lines and standalone `:= by` headers until entering the tactic block (while still supporting single-line `:= by <tactic>` theorems).
- Each timeline query probes the end of the tactic line (post-tactic state, closing on the last tactic), whereas `handleSelectDeclaration` initially positions the cursor at the first non-whitespace column of the first tactic line (pre-tactic state, immediately retrieving hypotheses and interactive subexpressions).
- `LeanLspClient.getProofTimeline` aligns `ProofStep.range.start.character` with the first non-whitespace column of each tactic line.

### 1.2 Startup Connection State (`'starting'`)
- Added `'starting'` to `EngineConnectionState` (`packages/proof-model`) with bilingual FR/EN messages (`Démarrage du service…` / `Starting service…`) and `'pending'` spinner tone (`WorkspaceToolbar.tsx`).
- Prevents prematurely flashing `"Service indisponible"` while Tauri spawns the background Lean Bridge process (`__TAURI_INTERNALS__` enables 10×1s boot retries in desktop mode while web preview resolves immediately).

### 1.3 Tauri 2 Desktop Installer Bundling
- Added `"build:bridge"` (`esbuild services/lean-bridge/src/cli.ts --bundle --platform=node --format=cjs --outfile=dist-bridge/lean-bridge.cjs`) to root `package.json` and ignored `dist-bridge/` in `.gitignore`.
- Enabled `"bundle": { "active": true, "targets": "all", "icon": ["icons/icon.png"], "resources": { ... } }` in `apps/desktop/src-tauri/tauri.conf.json`, bundling `lean-bridge.cjs` and the read-only `lean/examples/phase0-demo` source files.
- Updated `apps/desktop/src-tauri/src/lib.rs` to keep live `npx tsx` in repository dev mode and seamlessly fall back to `node <resource_dir>/lean-bridge.cjs` with `LEAN_BRIDGE_DEMO_ROOT` in packaged installers.

---

## 2. Phase 3 Foundations

### 2.1 Real Lean 4 Dependency Resolution (`Dependency[]`)
- `LeanLspClient.resolveTimelineDependencies` (`services/lean-bridge/src/lspClient.ts`) resolves constant and theorem references used on tactic lines via genuine LSP `textDocument/definition` and `textDocument/hover` requests:
  - Filters out local hypotheses reported by Lean (`goal.hypotheses`), tactic keywords, and unverified tokens.
  - Classifies declarations strictly from Lean hover signatures (`theorem`, `lemma`, `definition`, `axiom`) and derives clean Lean module names (`Init.Data.Nat.Basic`, workspace relative module names) without leaking host user filesystem prefixes.
  - Marks all resolved entries `origin: 'lean-lsp'`. Never invents dependencies when LSP returns nothing.
- Displayed in `ProofFlowVisualizer` (`Resolved Lean Dependencies` / `Dépendances Lean résolues`).

### 2.2 `mvarId`-Driven Branching Proof Tree (`ProofGoalBranch`)
- Extended `ProofGraph`, `ProofGraphNode`, and `ProofGraphEdge` (`packages/proof-model/src/types.ts`) with:
  - `ProofGoalBranch` records keyed by Lean metavariable `mvarId` (falling back to `case:<userName>` when `mvarId` is unavailable in `plainGoal` or static examples, and preserving linear continuity for anonymous single goals).
  - `parentGoalKey`, `bornAtStepIndex`, `closedAtStepIndex`, `stepIndices`, `spawnedGoalKeys`, `closedGoalKeys`, and typed `ProofGraphEdgeKind` (`linear`, `branch-spawn`, `branch-continue`, `branch-close`).
- Upgraded `ProofTreeGraph.tsx` and `ProofFlowVisualizer.tsx` to display the nested subgoal branch tree and allow clicking any branch to jump to its step and inspect that specific `mvarId` goal's hypotheses and target.

---

## 3. Local Desktop / Real Lean Validation Checklist
Because this build environment runs in an isolated Web container without `rustc`/`cargo` or `lean` installed locally, please run these checks on your machine:
1. `npm run build && npm run build:bridge` (verifies self-contained bridge bundle)
2. `npm --prefix apps/desktop run build` (runs `tauri build` to generate OS installers using the new `bundle` config)
3. `npm run test:integration` (verifies `zero_add_demo` real `Nat.zero_add` LSP dependency extraction against Lean 4.36.0)
4. Click `add_zero_demo` and `zero_add_demo` in the Desktop Workbench and verify `ProofTimeline` / `ProofTree` skip the `:= by` header, show interactive goals right away, and list `Nat.zero_add` under dependencies.
