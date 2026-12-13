# ADR 0001 — Foundational Architecture for Lean Visual Lab

- **Status**: Accepted (Phase 0)
- **Date**: 2026-12-13

## Context

Lean Visual Lab requires a shared frontend usable on both Web and Desktop (Linux, Windows, macOS), strict separation between formal Lean 4 verification and pedagogical/AI annotations, and local access to `elan`/`lean`/`lake` without exposing unsafe OS primitives to browser contexts.

## Decisions

1. **Monorepo with Strict Package Boundaries**:
   - Domain contracts live in `@lvl/proof-model`.
   - Pure LSP/Lean JSON-RPC framing and types live in `@lvl/lean-protocol`.
   - Process management, filesystem confinement, and Lean LSP execution live in `@lvl/lean-bridge`.
   - UI primitives, math formatting, i18n, and visualizations live in independent `packages/*` modules consumed by `apps/web`.
2. **Lean 4 as Sole Formal Authority**:
   - No client-side tactic parser or heuristic verifier is permitted. Verification verdicts derive exclusively from `lean --server` diagnostics and exit codes.
3. **Local Lean Bridge Over HTTP/WebSocket with Ephemeral Bearer Auth**:
   - Both Web (via local/dev server) and Desktop (Tauri 2 spawning `lean-bridge` on `127.0.0.1`) share the same typed Bridge API, protected by origin checks, path confinement, and in-memory Bearer tokens.
4. **Proof State Extraction Strategy**:
   - Use `$/lean/rpc/call` (`Lean.Widget.getInteractiveGoals`) as the primary structured source with explicit fallback to `$/lean/plainGoal` and `$/lean/plainTermGoal`.

## Consequences

- Desktop Tauri 2 remains a thin, auditable native host (`apps/desktop`) with minimal capabilities.
- Any future Phase 1 visualization or Phase 2 AI assistant can plug into `@lvl/proof-model` without altering Lean Bridge security invariants or formal authority guarantees.
