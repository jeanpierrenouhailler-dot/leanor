# Architecture Overview — Lean Visual Lab (Phases 0–3 + Audit & Consolidation)

## 1. Boundary Separation

Lean Visual Lab enforces strict separation across responsibilities:

1. **Formal Proof Data Model (`packages/proof-model`)**: Immutable domain contracts (`Project`, `Document`, `LeanEnvironment`, `LeanSession`, `Diagnostic`, `ProofSnapshot`, `Goal`, `Hypothesis`, `ProofStep`, `Dependency`, `VerificationResult`, `Explanation`) tagged with `DataOrigin` and formal authority flags. Phase 2/3 additions: `InteractiveMathTree` (nested `TaggedTextNode` trees with `diffStatus`, `subexprPos`, `rpcInfo`), `StepContextDiff`, `ProofGraph`/`ProofGraphNode`/`ProofGraphEdge`, `ProofGoalBranch` (mvarId-keyed branching with `parentGoalKey`, `bornAtStepIndex`, `closedAtStepIndex`, typed edge kinds), `SubexprPopupInfo`, and `DocumentDeclaration`. Version-checked verification guards ensure dirty buffers (`not_verified`) or stale diagnostic versions (`checking`) never emit `verified_by_lean`.
2. **LSP & Lean JSON-RPC Protocol (`packages/lean-protocol`)**: Pure UTF-8 `Content-Length` framing parser/encoder, JSON-RPC 2.0 envelopes, and Lean 4 protocol types (`$/lean/plainGoal`, `$/lean/plainTermGoal`, `$/lean/rpc/connect`, `$/lean/rpc/call`, `$/lean/fileProgress`). Zero process spawning or HTTP code.
3. **Local Lean Bridge Service (`services/lean-bridge`)**: Node.js security-hardened local service managing binary detection (`elan`, `lean`, `lake` with `~/.elan/toolchains/*/bin` fallback), read-only project inspection, workspace trust, child process lifecycle, LSP sessions, Lean RPC session lifecycle (connect / keep-alive / release), bounded `-32801` closed-file recovery across `getProofInformation`, `getSubexprInfo`, `getDocumentSymbols`, and `getProofTimeline`, Bearer token authentication (bounded `SessionTokenManager`), DNS-rebinding `Host` checks, explicit `trustProxy` control, path confinement, project mutations (save/rename/delete), optional isolated `mathlib-demo` setup/cancellation (`mathlib.ts`), and optional OpenRouter `:free` pedagogical assistant (`openRouter.ts`). Distributed as a self-contained esbuild bundle (`dist-bridge/lean-bridge.cjs`) embedded in the desktop installers.
4. **Presentation & Rendering (`packages/ui`, `packages/math-renderer`, `packages/visualizations`, `packages/i18n`)**: Reusable React components, lexical Lean formatter, bilingual FR/EN dictionary (every user-facing string exists in both languages), authority-aware proof state viewer with 3-level progressive disclosure (`discovery` / `intermediate` / `expert`), `ProofFlowVisualizer` (playable tactic timeline with keyboard navigation, step context diffs, resolved Lean dependencies, stale subexpression notices), `ProofTreeGraph` (zoom 75%–150%, branch collapse/expand, compact mode, heuristic-parent badge), `WorkspaceTrustModal`, `GuidedWorkflow`, and contextual `OnboardingTour` (FR/EN, auto demo mode).
5. **Applications (`apps/web`, `apps/desktop`)**:
   - `apps/web`: React + TypeScript + Vite web interface communicating strictly with `services/lean-bridge` with sequential race guards (`fileOpSeqRef`, `proofQuerySeqRef`, `timelineSeqRef`, `subexprSeqRef`).
   - `apps/desktop`: Tauri 2 Rust host wrapping the common React frontend and supervising the local `lean-bridge` process lifecycle (`node --import tsx` in repository dev mode, `node <resource_dir>/lean-bridge.cjs` with bundled `phase0-demo` resources including `Basic.lean` and `ProgressiveExamples.lean` in packaged installers); the child is always the bridge itself, never a launcher, and it ends its Lean processes and exits when its standard input closes (`LEAN_BRIDGE_EXIT_WITH_STDIN=1`), whether the shell quits or crashes; ships DEB / RPM / AppImage / pacman artifacts.

## 2. Formal Authority & Safety Invariants

1. **Rule 1 (Formal authority)**: only `lean-lsp`, `lean-rpc` and `lean-cli` data may produce `verified_by_lean` / `failed_in_lean` statuses. Static pedagogical examples (`implication_demo`, `conj_branching_demo`) are always `origin: 'static-example'` and `isFormalProof: false`. AI explanations are always `origin: 'ai-proposal'` and `isFormalProof: false`. The app never invents entries when Lean returns nothing (e.g. LSP dependency resolution).
2. **Rule 2 (Non-destructive opening)**: user Lean projects are inspected read-only; external folders start `untrusted` and require explicit trust approval (`WorkspaceTrustModal` → `POST /api/bridge/projects/trust`) before any Lean session or file save is permitted; only the isolated demo project is `trusted-demo` (and remains read-only / non-deletable).
3. **Security**: Bearer auth on all `/api/bridge/*` routes (except `/health` and `/bootstrap`), loopback `Host` header enforcement, `trustProxy`-gated reverse proxy trust, origin allow-list, path confinement to `LEAN_WORKSPACE_ROOT`, symlink/hidden-dir/size guards on writes, and strict input validation. See `docs/security/THREAT_MODEL.md`.

## 3. Phase Status

| Phase | Scope | Specification | Status |
| --- | --- | --- | --- |
| 0 | Foundation, Lean Bridge, LSP validation | `docs/specifications/PHASE_0.md` | ✅ Delivered |
| 1 | Interactive visualization, RPC lifecycle, workspace trust, WebSocket | `docs/specifications/PHASE_1.md` | ✅ Delivered |
| 2 | Document symbols, subexpression inspection, step diffs, branching graph, onboarding | `docs/specifications/PHASE_2.md` | ✅ Delivered |
| 3 | Real dependency resolution, mvarId proof tree, interactive branches | `docs/specifications/PHASE_3.md` | ✅ Delivered |
| Post-P3 | Guided workflow, Mathlib library, OpenRouter `:free` AI, progressive examples & audit hardening | `docs/reports/IMPROVEMENT_IMPLEMENTATION.md` | ✅ Consolidated |
| Flow Map P1 | Validation explorer: map of one theorem | `docs/specifications/VALIDATION_FLOW_MAP.md` | ✅ MVP delivered, validated by the maintainer (2026-12-19) |
| Flow Map P2 | Dependencies and axioms of one declaration, on demand | `docs/specifications/VALIDATION_FLOW_MAP.md` | ✅ Delivered (declaration, file and project maps), validated by the maintainer (2026-12-20) |
| Flow Map P3 | Validation stages, with a second check by Lean's kernel | `docs/specifications/VALIDATION_FLOW_MAP.md` | ✅ Delivered, validated by the maintainer (2026-12-20) |
| Flow Map P4 | Search, filters, mini-map and levels of detail (batch 1); SVG, PNG and JSON exports and version comparison (batch 2); AI explanations (batch 3) | `docs/specifications/VALIDATION_FLOW_MAP.md` | Batch 1 validated by the maintainer; batch 2 implemented, awaiting validation; batch 3 not started |

Local (Lean 4.36.0 + Rust/Tauri) and container validation reports live in `docs/reports/`.

## 4. Documented Deviations from Reference Target Layout

1. **AI Studio Root Vite/Express Entry (`server.ts`, `/src/`, `/index.html`, `/package.json`)**:
   - The hosting platform expects a root `package.json` (`npm run dev` on port 3000, `npm run build` producing `/dist`) and root `index.html`.
   - To satisfy both the monorepo architecture and the platform contract without deleting existing files, `/package.json` acts as the npm workspace root (alongside `pnpm-workspace.yaml`), `/src/App.tsx` re-exports `apps/web/src/App.tsx`, and `server.ts` mounts `services/lean-bridge` alongside `vite.middlewares` (with `trustProxy: Boolean(APP_URL)`). Unused `@google/genai` was removed from `/package.json`.
2. **Package Manager (`npm` workspaces vs `pnpm` / `bun`)**:
   - `pnpm` is not installed in the initial Linux container (`node v22.x`, `npm 10.x`, `bun 1.4.x`). Root `package.json` `"workspaces"`, `pnpm-workspace.yaml`, and CI `bun install --frozen-lockfile` + `bun audit` are kept aligned.
3. **E2E Suite (`tests/e2e`)**:
   - `tests/e2e/smoke.e2e.mjs` and `explorer.e2e.mjs` require a running server on port `3000`; `explorerResilience.e2e.mjs` starts its own. The explorer scripts drive Chromium over the DevTools protocol, without Playwright. They are separated cleanly from unit/security/frontend Vitest suites.
4. **Development workflow (cloud agent + local machine)**:
   - The cloud container has no `lean`/`cargo` toolchains; it develops, runs unit/security/frontend/protocol-fixture tests, and documents what requires local Lean 4 + Rust verification (`lake build`, `tests/integration/leanLsp.integration.test.ts`, Tauri packaging).
