# Architecture Overview — Lean Visual Lab (Phases 0–2 livrées · Phase 3 en cours)

## 1. Boundary Separation

Lean Visual Lab enforces strict separation across responsibilities:

1. **Formal Proof Data Model (`packages/proof-model`)**: Immutable domain contracts (`Project`, `Document`, `LeanEnvironment`, `LeanSession`, `Diagnostic`, `ProofSnapshot`, `Goal`, `Hypothesis`, `ProofStep`, `Dependency`, `VerificationResult`, `Explanation`) tagged with `DataOrigin` and formal authority flags. Phase 2/3 additions: `InteractiveMathTree` (nested `TaggedTextNode` trees with `diffStatus`, `subexprPos`, `rpcInfo`), `StepContextDiff`, `ProofGraph`/`ProofGraphNode`/`ProofGraphEdge` and `ProofGoalBranch` (mvarId-keyed branching with `parentGoalKey`, `bornAtStepIndex`, `closedAtStepIndex`, typed edge kinds).
2. **LSP & Lean JSON-RPC Protocol (`packages/lean-protocol`)**: Pure UTF-8 `Content-Length` framing parser/encoder, JSON-RPC 2.0 envelopes, and Lean 4 protocol types (`$/lean/plainGoal`, `$/lean/plainTermGoal`, `$/lean/rpc/connect`, `$/lean/rpc/call`, `$/lean/fileProgress`). Zero process spawning or HTTP code.
3. **Local Lean Bridge Service (`services/lean-bridge`)**: Node.js security-hardened local service managing binary detection (`elan`, `lean`, `lake`), read-only project inspection, workspace trust, child process lifecycle, LSP sessions, Lean RPC session lifecycle (connect / keep-alive / release), Bearer token authentication, path confinement, and HTTP/WebSocket endpoints. API surface: `/api/bridge/sessions/{start,stop}`, `/documents/open`, `/proof-state`, `/proof-timeline`, `/document-symbols`, `/subexpr-info`, `/projects/trust`, plus real-time `diagnostics`, `fileProgress`, `sessionChanged` and `log` over WebSocket. Distributed as a self-contained esbuild bundle (`dist-bridge/lean-bridge.cjs`) embedded in the desktop installers.
4. **Presentation & Rendering (`packages/ui`, `packages/math-renderer`, `packages/visualizations`, `packages/i18n`)**: Reusable React components, lexical Lean formatter, bilingual FR/EN dictionary (every user-facing string exists in both languages), authority-aware proof state viewer, `ProofFlowVisualizer` (playable tactic timeline, step context diffs, resolved Lean dependencies) with a branching `ProofTreeGraph` view, `WorkspaceTrustModal`, and the contextual `OnboardingTour` (FR/EN, first-run auto-open, replayable, with an automatic demo mode that drives the real UI).
5. **Applications (`apps/web`, `apps/desktop`)**:
   - `apps/web`: React + TypeScript + Vite web interface communicating strictly with `services/lean-bridge`.
   - `apps/desktop`: Tauri 2 Rust host wrapping the common React frontend and supervising the local `lean-bridge` process lifecycle (`npx tsx` in repository dev mode, `node <resource_dir>/lean-bridge.cjs` with bundled phase0-demo resources in packaged installers); ships DEB / RPM / AppImage / pacman artifacts.

## 2. Formal Authority & Safety Invariants

1. **Rule 1 (Formal authority)**: only `lean-lsp`, `lean-rpc` and `lean-cli` data may produce `verified_by_lean` / `failed_in_lean` statuses. Static pedagogical examples (`implication_demo`, `conj_branching_demo`) are always `origin: 'static-example'` and `isFormalProof: false`. The app never invents entries when Lean returns nothing (e.g. LSP dependency resolution).
2. **Rule 2 (Non-destructive opening)**: user Lean projects are inspected read-only; external folders start `untrusted` and require explicit trust approval (`WorkspaceTrustModal` → `POST /api/bridge/projects/trust`) before any Lean session starts; only the isolated demo project is `trusted-demo`.
3. **Security**: Bearer auth on all `/api/bridge/*` routes (except bootstrap), origin allow-list, path confinement to `LEAN_WORKSPACE_ROOT`, strict input validation. See `docs/security/THREAT_MODEL.md`.

## 3. Phase Status

| Phase | Scope | Specification | Status |
| --- | --- | --- | --- |
| 0 | Foundation, Lean Bridge, LSP validation | `docs/specifications/PHASE_0.md` | ✅ Delivered |
| 1 | Interactive visualization, RPC lifecycle, workspace trust, WebSocket | `docs/specifications/PHASE_1.md` | ✅ Delivered |
| 2 | Document symbols, subexpression inspection, step diffs, branching graph, onboarding | `docs/specifications/PHASE_2.md` | ✅ Delivered |
| 3 | Real dependency resolution, mvarId proof tree, interactive branches | `docs/specifications/PHASE_3.md` | 🚧 In progress |

Local (Lean 4.36.0 + Rust/Tauri) validation reports live in `docs/reports/`.

## 4. Documented Deviations from Reference Target Layout

1. **AI Studio Root Vite/Express Entry (`server.ts`, `/src/`, `/index.html`, `/package.json`)**:
   - The hosting platform expects a root `package.json` (`npm run dev` on port 3000, `npm run build` producing `/dist`) and root `index.html`.
   - To satisfy both the monorepo architecture and the platform contract without deleting existing files, `/package.json` acts as the npm workspace root (alongside `pnpm-workspace.yaml`), `/src/App.tsx` re-exports `apps/web/src/App.tsx`, and `server.ts` mounts `services/lean-bridge` alongside `vite.middlewares`.
2. **Package Manager (`npm` workspaces vs `pnpm`)**:
   - `pnpm` is not installed in the initial Linux container (`node v22.23.5`, `npm 10.9.9`). Both `package.json` `"workspaces"` and `pnpm-workspace.yaml` are maintained so contributors can use either tool.
3. **E2E Suite (`tests/e2e`)**:
   - Browser E2E tests require an active browser runtime (`playwright-cli` / Chromium) and are separated cleanly from unit/security/frontend Vitest suites.
4. **Development workflow (cloud agent + local machine)**:
   - The cloud container has no `lean`/`cargo` toolchains; it develops and pushes, while the local machine (Lean 4.36.0 + Rust/Tauri) pulls, validates against the real engine, runs the desktop app, and reports results back in `docs/reports/`.
