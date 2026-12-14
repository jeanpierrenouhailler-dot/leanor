# Specification — Phase 2: Proof Trees, Document Symbols & Subexpression Inspection

## 1. Objectives

Phase 2 deepens interactive proof exploration while preserving strict Lean 4 formal authority:

1. **Structured `CodeWithInfos` Expression Trees**: Preserve nested Lean RPC `TaggedTextNode` trees (`diffStatus`, `subexprPos`, `rpcInfo`) on every `Goal` and `Hypothesis`.
2. **Interactive Subexpression Inspection**: Query `Lean.Widget.InteractiveDiagnostics.infoToInteractive` over Lean RPC (with explicit `textDocument/hover` fallback) via `POST /api/bridge/subexpr-info`.
3. **Authoritative Document Symbol Outline**: Query `textDocument/documentSymbol` via `POST /api/bridge/document-symbols` to list theorems, lemmas, definitions, and structures without client-side syntax guessing, enabling theorem-scoped timeline extraction.
4. **Step Context Diffs & Branching Proof Tree Graph**: Compute `StepContextDiff` (`addedHypotheses`, `removedHypotheses`, goal deltas) and `ProofGraph` (`nodes`, `edges`, `maxBranchWidth`) strictly from Lean's authoritative snapshots, visualized via `ProofTreeGraph`.

## 2. Explicit Boundaries (Rule 1 & Rule 2)

- All declarations (`documentSymbol`), goals, diffs, and subexpression types are derived solely from Lean 4 responses or explicitly marked offline static examples (`conj_branching_demo` / `implication_demo`, `origin: 'static-example'`, `isFormalProof: false`).
- Existing user Lean projects are inspected read-only and never modified automatically.
- AI assistance remains deferred to later phases.

## 3. Acceptance Criteria

- `extractTaggedTextTree` preserves `diffStatus`, `subexprPos`, and `rpcInfo` for `InteractiveMathTree`.
- `POST /api/bridge/document-symbols` and `POST /api/bridge/subexpr-info` enforce Bearer auth, origin checks, path confinement, and strict input validation (`400`/`403`/`404`).
- `ProofFlowVisualizer` switches cleanly between linear timeline and branching `ProofTreeGraph` view.
- Local validation passes against a real installed Lean 4 toolchain (`lean --server`) and Tauri 2 desktop build.
