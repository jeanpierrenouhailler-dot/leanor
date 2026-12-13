# Specification — Phase 0: Technical Foundation & Feasibility

## 1. Objectives

Phase 0 establishes the verifiable engineering foundation for Lean Visual Lab:
1. Monorepo modular layout separating UI, proof model, LSP protocol, Lean bridge, and desktop shell.
2. Authoritative local Lean 4 detection (`elan`, `lean`, `lake`) and non-destructive project inspection.
3. Real JSON-RPC `Content-Length` LSP client communicating with `lean --server` / `lake env lean --server`.
4. Feasibility validation of structured proof-state extraction (`$/lean/plainGoal`, `$/lean/rpc/connect`, `Lean.Widget.getInteractiveGoals`, ProofWidgets4).
5. Security-hardened local bridge and threat model.
6. Bilingual (FR/EN), light/dark, accessible Phase 0 Web interface and Tauri 2 Desktop skeleton.

## 2. Explicit Non-Goals (Deferred to Phase 1+)

- Complete interactive proof tree graph visualization.
- AI assistants, hint generators, or LLM calls.
- Full Mathlib browser/search engine.
- Cloud backend or user authentication accounts.

## 3. Acceptance Criteria

- Web application builds and runs cleanly (`npm run build`, `npm run dev`).
- Desktop Tauri 2 skeleton compiles when Rust + native WebView dependencies are available.
- Missing Lean/Elan binaries are detected and surfaced accurately without simulation.
- Connected Lean 4 LSP synchronizes files and surfaces real diagnostics.
- Proof state extraction limits are documented and unavailable states render explicitly as unknown/unavailable.
- Static sample illustrations are explicitly labeled `"Exemple statique"` / `"Static example"`.
