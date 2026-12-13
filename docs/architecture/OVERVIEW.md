# Architecture Overview — Lean Visual Lab (Phase 0)

## 1. Boundary Separation

Lean Visual Lab enforces strict separation across responsibilities:

1. **Formal Proof Data Model (`packages/proof-model`)**: Immutable domain contracts (`Project`, `Document`, `LeanEnvironment`, `LeanSession`, `Diagnostic`, `ProofSnapshot`, `Goal`, `Hypothesis`, `ProofStep`, `Dependency`, `VerificationResult`, `Explanation`) tagged with `DataOrigin` and formal authority flags.
2. **LSP & Lean JSON-RPC Protocol (`packages/lean-protocol`)**: Pure UTF-8 `Content-Length` framing parser/encoder, JSON-RPC 2.0 envelopes, and Lean 4 protocol types (`$/lean/plainGoal`, `$/lean/plainTermGoal`, `$/lean/rpc/connect`, `$/lean/rpc/call`). Zero process spawning or HTTP code.
3. **Local Lean Bridge Service (`services/lean-bridge`)**: Node.js security-hardened local service managing binary detection (`elan`, `lean`, `lake`), read-only project inspection, child process lifecycle, LSP sessions, Bearer token authentication, path confinement, and HTTP/WebSocket endpoints.
4. **Presentation & Rendering (`packages/ui`, `packages/math-renderer`, `packages/visualizations`, `packages/i18n`)**: Reusable React components, lexical Lean formatter, bilingual FR/EN dictionary, and authority-aware proof state viewer.
5. **Applications (`apps/web`, `apps/desktop`)**:
   - `apps/web`: React + TypeScript + Vite web interface communicating strictly with `services/lean-bridge`.
   - `apps/desktop`: Tauri 2 Rust host wrapping the common React frontend and supervising the local `lean-bridge` process lifecycle.

## 2. Documented Deviations from Reference Target Layout

1. **AI Studio Root Vite/Express Entry (`server.ts`, `/src/`, `/index.html`, `/package.json`)**:
   - The hosting platform expects a root `package.json` (`npm run dev` on port 3000, `npm run build` producing `/dist`) and root `index.html`.
   - To satisfy both the monorepo architecture and the platform contract without deleting existing files, `/package.json` acts as the npm workspace root (alongside `pnpm-workspace.yaml`), `/src/App.tsx` re-exports `apps/web/src/App.tsx`, and `server.ts` mounts `services/lean-bridge` alongside `vite.middlewares`.
2. **Package Manager (`npm` workspaces vs `pnpm`)**:
   - `pnpm` is not installed in the initial Linux container (`node v22.23.5`, `npm 10.9.9`). Both `package.json` `"workspaces"` and `pnpm-workspace.yaml` are maintained so contributors can use either tool.
3. **E2E Suite (`tests/e2e`)**:
   - Browser E2E tests require an active browser runtime (`playwright-cli` / Chromium) and are separated cleanly from unit/security/frontend Vitest suites.
