# Data Model Contracts — `@lvl/proof-model`

## 1. Epistemic & Authority Principle

Every entity in `@lvl/proof-model` carries an explicit `origin: DataOrigin` field to prevent mixing formal verification results with UI-derived heuristics or pedagogical prose:

- **Formal Lean Origins**: `'lean-lsp' | 'lean-rpc' | 'lean-cli'`
- **Non-Formal Origins**: `'app-derived' | 'static-example' | 'pedagogical' | 'ai-proposal'`

### Invariants

1. `VerificationResult.status === 'verified_by_lean'` is ONLY emitted when `authority === 'lean-4'`, `leanConnected === true`, `documentDirty !== true`, `textDocument/publishDiagnostics` has been received for the **exact current `documentVersion`** (`diagnosticVersion === documentVersion` and no mismatched authoritative diagnostic version), and `errorCount === 0`. Dirty buffers emit `not_verified`; version mismatches emit `checking`.
2. `Explanation.isFormalProof` is typed strictly as literal `false`. Pedagogical explanations (`static-example`, `pedagogical`) and OpenRouter AI proposals (`origin: 'ai-proposal'`) can NEVER confirm formal validity.
3. When Lean is offline or returns no goal at a cursor position, `ProofSnapshot.availability` is set explicitly to `'unavailable'` (never inferred by client-side parsing).

## 2. Core Entities

| Type | Responsibility | Key Fields |
| --- | --- | --- |
| `Project` | Read-only project metadata | `id`, `rootPath`, `isIsolatedDemo`, `readOnly`, `trustStatus`, `leanToolchain`, `hasMathlib`, `files`, `status` |
| `Document` | Synchronized Lean file buffer | `id`, `uri`, `relativePath`, `version`, `content`, `isDirty`, `isStaticExample`, `origin` |
| `DocumentDeclaration` | LSP `documentSymbol` declaration | `id`, `name`, `kind`, `detail`, `range`, `selectionRange`, `origin` |
| `LeanEnvironment` | Host toolchain detection | `osPlatform`, `elan`, `lean`, `lake`, `readyForFormalVerification`, `notes`, `checkedAt` |
| `LeanSession` | Active Lean LSP session | `id`, `projectId`, `state`, `pid`, `command`, `serverCapabilities`, `rpcAvailable` |
| `Diagnostic` | Compiler/LSP diagnostic | `documentUri`, `documentVersion`, `range`, `severity`, `message`, `source`, `origin` |
| `TaggedTextNode` | Structured RPC `CodeWithInfos` node | `kind`, `text`, `subexprPos`, `diffStatus`, `rpcInfo`, `children` |
| `SubexprPopupInfo` | RPC/hover term details | `exprText`, `typeText`, `explicitExprText`, `docString`, `origin` |
| `ProofSnapshot` | Cursor-scoped proof state | `documentUri`, `documentVersion`, `position`, `availability`, `goals`, `termGoalText`, `origin` |
| `Goal` | Single tactic subgoal | `id`, `mvarId`, `userName`, `hypotheses`, `targetTypeText`, `targetTypeNodes`, `rawPrettyText`, `origin` |
| `Hypothesis` | Local context binding | `id`, `fvarId`, `names`, `typeText`, `typeNodes`, `valueText`, `isInstance`, `isHidden`, `origin` |
| `ProofStep` | Tactic transition metadata | `id`, `index`, `range`, `tacticSource`, `goalsBeforeCount`, `goalsAfterCount`, `availability` |
| `StepContextDiff` | Inter-step context delta | `addedHypotheses`, `removedHypotheses`, `goalsBefore`, `goalsAfter` |
| `ProofGoalBranch` | `mvarId`/case branch lineage | `goalKey`, `mvarId`, `parentGoalKey`, `bornAtStepIndex`, `closedAtStepIndex`, `stepIndices`, `status` |
| `ProofGraph` | Branching proof DAG summary | `nodes`, `edges`, `branches`, `maxBranchWidth`, `origin` |
| `Dependency` | Symbol/module dependency | `id`, `name`, `kind`, `moduleName`, `range`, `availability`, `stepIndices`, `signatureText`, `origin` |
| `VerificationResult` | Authoritative document verdict | `status`, `authority`, `errorCount`, `warningCount`, `infoCount`, `checkedAt`, `summary` |
| `Explanation` | Non-formal pedagogical/AI note | `id`, `targetId`, `kind` (`'ai-suggestion' \| 'pedagogical'`), `language`, `title`, `body`, `isFormalProof: false`, `confidence`, `origin` |
