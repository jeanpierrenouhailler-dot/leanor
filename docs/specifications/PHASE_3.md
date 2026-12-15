# Specification — Phase 3: Real Lean Dependencies, mvarId Proof Tree & Interactive Branches

> Status: **Delivered (2026-12-14)**. Sections 1–2 were implemented in commit `2adaee0`; the remaining scope (§3) was implemented and validated against a real Lean 4.36.0 toolchain + Tauri 2 desktop build (branching theorem `and_intro_demo`, branch interaction, dependency signatures/unresolved state, label guard — see `CHANGELOG.md` `[Phase 3]`). Post-Phase 3 features (Mathlib library, optional OpenRouter `:free` assistant, `GuidedWorkflow`, progressive disclosure, tree zoom/collapse, and audit hardening) are documented separately in `docs/architecture/OVERVIEW.md` and `docs/reports/IMPROVEMENT_IMPLEMENTATION.md`.

## 1. Objectives

Phase 3 turns the Phase 2 proof graph into a fully faithful, fully interactive map of real Lean 4 proofs:

1. **Real Lean 4 dependency resolution**: every constant and theorem referenced on tactic lines is resolved through genuine LSP requests and displayed with its origin, never guessed client-side.
2. **`mvarId`-driven branching proof tree**: goals are tracked as first-class branches keyed by Lean metavariables, with parent/child filiation and per-step birth/closing, faithfully mirroring what Lean actually does.
3. **Interactive branch exploration**: the user can click any branch of the proof tree to inspect the exact goal state Lean held for that `mvarId` at that step.

## 2. Delivered Foundations (commit `2adaee0`, validated locally)

1. **`resolveTimelineDependencies`** (`services/lean-bridge/src/lspClient.ts`): resolves tactic-line references via `textDocument/definition` + `textDocument/hover`; filters local hypotheses, tactic keywords and unverified tokens; classifies strictly from hover signatures (`theorem`, `lemma`, `definition`, `axiom`); derives clean Lean module names (`Init.Data.Nat.Basic`, workspace-relative) without leaking host filesystem prefixes; every entry is `origin: 'lean-lsp'` and **nothing is invented when LSP returns nothing**. Displayed as "Resolved Lean Dependencies" / "Dépendances Lean résolues" in `ProofFlowVisualizer`.
2. **`ProofGoalBranch`** (`packages/proof-model/src/types.ts`): `ProofGraph`/`ProofGraphNode`/`ProofGraphEdge` extended with branch records keyed by `mvarId` (fallback `case:<userName>`; linear continuity preserved for anonymous single goals), carrying `parentGoalKey`, `bornAtStepIndex`, `closedAtStepIndex`, `stepIndices`, `spawnedGoalKeys`, `closedGoalKeys` and typed `ProofGraphEdgeKind` (`linear`, `branch-spawn`, `branch-continue`, `branch-close`).
3. **Branch tree display**: `ProofTreeGraph` / `ProofFlowVisualizer` render the nested subgoal tree; clicking a branch jumps to its step and inspects that `mvarId` goal's hypotheses and target.
4. **Supporting fixes**: exact tactic-line semantics (`collectTimelinePositions` skips signature lines and standalone `:= by` headers), `'starting'` engine connection state, Tauri 2 installer bundling (`dist-bridge/lean-bridge.cjs` + phase0-demo resources with `resource_dir()` fallback).

## 3. Remaining Scope

### 3.1 Real branching proof corpus (bridge + demo project)
- Add at least one **genuinely branching Lean 4 theorem** to `lean/examples/phase0-demo` (e.g. a `And`/`Or` goal split via `constructor`/`rcases` closing sub-goals in separate branches), so the `ProofGoalBranch` tree is exercised against real Lean branching rather than only the static `conj_branching_demo`.
- The static branching example stays available offline but is never presented as a formal confirmation (Rule 1).

### 3.2 Branch interaction completeness (`apps/web` + `packages/visualizations`)
- Selecting a branch highlights: the branch subtree in `ProofTreeGraph`, the corresponding timeline steps, and the editor lines of those steps (cursor + selection).
- Selecting a branch queries the proof state at that step's position and displays **only** the goal(s) belonging to that `mvarId` (not the whole snapshot), with an explicit "goal closed at step N" state when `closedAtStepIndex` is set.
- The linear timeline and the tree view stay synchronized in both directions (selecting a step highlights its branch(es); selecting a branch selects its step).

### 3.3 Dependency exploration (`apps/web`)
- Each resolved dependency is inspectable: hovering/clicking shows the Lean hover signature, its classification and its source module — reusing the Phase 2 subexpression inspection channel (`subexpr-info` / hover), never a client-side re-derivation.
- Dependencies deduplicate across steps (same constant + module = one entry listing the steps that reference it).

### 3.4 Robustness & honesty guards (`services/lean-bridge` + `packages/proof-model`)
- `mvarId` instability between LSP re-indexations must degrade gracefully: branch continuity falls back to `case:<userName>` / positional continuity, never fabricates filiation.
- Timeline position budget stays bounded (25 positions); dependency resolution failures (LSP timeout, missing definition) surface as an explicit "unresolved" state, not silence or invented data.
- A node label must never carry doc-comment text (`/-- ... -/`) as a goal label (observed in local API probing, tracked in the validation report §11.3) — add a guard + regression test.

### 3.5 Accessibility, i18n & onboarding
- All new UI strings exist in FR **and** EN (`packages/i18n`); branch/dependency views are keyboard-reachable and announced with accessible names.
- The onboarding tour gains a step presenting the branching proof tree (auto demo drives the real tree view), reusing the state-aware harness.

## 4. Explicit Boundaries (Rule 1 & Rule 2)

- All branches, dependencies and goal states derive solely from Lean 4 LSP/RPC responses or explicitly marked static examples (`origin: 'static-example'`, `isFormalProof: false`).
- Existing user Lean projects are inspected read-only and never modified automatically.
- AI assistance remains deferred to later phases.

## 5. Acceptance Criteria

- A real branching theorem from `lean/examples/phase0-demo` produces a `ProofGoalBranch` tree whose parent/child filiation and birth/closing indices match the actual Lean goal evolution.
- Clicking any branch shows exactly that `mvarId`'s goal (or its explicit closed state), scrolls/selects the corresponding editor lines, and keeps timeline ↔ tree selection synchronized.
- Every displayed dependency resolves to a genuine Lean hover signature with `origin: 'lean-lsp'`; unresolved references display an explicit unresolved state.
- No user-visible string ships without its FR/EN pair; `npm run format:check`, typecheck and the four Vitest suites pass in the cloud container.
- Local validation (Lean + Rust machine): `npm run test:integration` covers the new branching theorem; `npm --prefix apps/desktop run build` produces installers; manual desktop check drives timeline, tree and dependency views against the real engine.

## 6. Local Desktop / Real Lean Validation Checklist

1. `npm run lint && npm run test:unit && npm run test:security && npm run test:frontend` (cloud container).
2. `npm run test:integration` (real Lean 4: branching theorem tree + `Nat.zero_add` dependency regression).
3. `npm run build && npm run build:bridge`, then `npm --prefix apps/desktop run build` (bundle + installers).
4. Manual desktop pass: open the branching theorem, verify branch click-to-inspect, dependency hover fidelity, and the new onboarding step.
