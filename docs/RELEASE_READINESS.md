# Release Readiness Checklist — Lean Visual Lab

This document tracks what is verified before publishing a public release of Lean Visual Lab (Web & Desktop).

## 1. Blocking Maintainer Decision Before Public Release

- **Missing `LICENSE` file (BLOCKING)**: No `LICENSE` file currently exists at the repository root. Under copyright law, repositories without an explicit license remain "all rights reserved" and cannot be legally redistributed or packaged as open-source software by third parties. The project maintainer must explicitly select and commit a license (e.g., Apache-2.0, MIT, etc.) before public tagging or distribution.

## 2. Automated Checks (Container / CI)

| Check | Command | Purpose |
| --- | --- | --- |
| TypeScript check | `npm run lint` | Cross-workspace type safety |
| Code formatting | `npm run format:check` | Prettier consistency |
| Unit tests | `npm run test:unit` | Proof model, protocol, Mathlib, OpenRouter |
| Security tests | `npm run test:security` | Host/Origin, auth, path confinement, Workspace Trust, mutations |
| Frontend tests | `npm run test:frontend` | Visualizations, AI card, guided workflow, onboarding, docs, UX |
| Bridge protocol tests | `npx vitest run tests/integration/lspTransport.test.ts` | Stdio LSP framing, `-32801` recovery, stale version filtering |
| Web + Bridge build | `npm run build && npm run build:bridge` | Vite bundle + standalone `dist-bridge/lean-bridge.cjs` |
| Dependency audit | `bun audit` | Known vulnerability scan |

## 3. Mandatory Local Machine Validations (Require Real Lean 4 + Rust)

Because CI/cloud containers may lack Lean 4 and Rust toolchains, a maintainer must confirm on a local host before cutting a desktop release:

1. **Lean 4 Demo Compilation (`lake build`)**:
   ```bash
   cd lean/examples/phase0-demo && lake build
   ```
   Confirm both `Phase0Demo.Basic` and `Phase0Demo.ProgressiveExamples` compile cleanly against the pinned toolchain (`v4.14.0`).
2. **Real Lean LSP Integration Tests**:
   ```bash
   npm run test:integration
   ```
   Confirm `tests/integration/leanLsp.integration.test.ts` passes with 0 skipped tests against a real `lean --server`.
3. **Desktop Build & Installers (Tauri 2)**:
   ```bash
   npm --prefix apps/desktop run build
   ```
   Verify bundled `lean-bridge.cjs` and `lean/examples/phase0-demo/` (including `ProgressiveExamples.lean`) inside generated packages (`DEB`, `RPM`, `AppImage`, `pacman`, Windows/macOS).
4. **Live Smoke / E2E Pass**:
   Launch the web or desktop app, verify connection (`Connecté à Lean 4`), progressive examples, timeline, tree zoom/collapse, Mathlib library status/cancel, and AI explanation disclaimer.
