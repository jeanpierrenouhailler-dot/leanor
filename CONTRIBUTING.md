# Contributing to Lean Visual Lab

Thank you for your interest in contributing to Lean Visual Lab!

## Core Project Rules

1. **Lean 4 is the sole formal authority**: Never simulate proof verification, never mark static examples or AI output as formally verified (`isFormalProof` on explanations is strictly `false`), and always tag records with an accurate `DataOrigin`.
2. **Non-destructive project handling**: User Lean projects open read-only unless explicitly trusted and explicitly saved by the user. Never modify `lean/examples/phase0-demo/Phase0Demo/Basic.lean` line numbers arbitrarily without checking integration test coordinates.
3. **Bilingual Parity (FR / EN)**: Every user-facing label, notice, and tooltip in `packages/i18n/src/translations.ts` must exist in both `fr` and `en`. Tooltip parity and minimum length are enforced by `tests/frontend/docsAndTooltips.test.tsx`.
4. **Honest Reporting**: In PRs and test reports, distinguish clearly between tests executed locally against a real Lean 4 / Rust toolchain and tests executed using protocol fixtures in CI or cloud environments.

## Local Setup

```bash
npm install
cp .env.example .env
npm run dev
```

For real formal verification, install Lean 4 via `elan` and prebuild the demo project:

```bash
cd lean/examples/phase0-demo && lake build
```

## Verification Before Opening a Pull Request

Run all checks that your environment supports:

```bash
npm run format:check
npm run lint
npm run test:unit
npm run test:security
npm run test:frontend
npm run test:integration   # Runs real Lean LSP tests when `lean` is installed
npm run build
npm run build:bridge
```

If modifying desktop code (`apps/desktop`), also run `npm --prefix apps/desktop run build` on a machine with Rust/Tauri installed.

## Licensing Notice

This repository currently does **not** include a `LICENSE` file. Choosing an open-source license is an explicit maintainer decision (see `docs/RELEASE_READINESS.md`).
