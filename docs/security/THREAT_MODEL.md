# Threat Model — Lean Visual Lab (Phases 0–3 + Audit Hardening)

## 1. Scope & Assets

- **User Lean Projects & Filesystem**: Source files (`.lean`), `lakefile.*`, `LEAN_WORKSPACE_ROOT` directories, and host filesystem outside authorized project directories.
- **Local Lean Bridge Daemon (`services/lean-bridge`)**: HTTP + WebSocket API capable of spawning `lean` / `lake` child processes and mutating trusted user project directories.
- **Session Credentials & Optional AI Keys**: Ephemeral in-memory Bearer session tokens and optional in-memory OpenRouter API key.
- **Process Resources**: Host CPU/memory consumed by `lean --server`, `lake` Mathlib setup jobs, and Lean RPC object references.

## 2. Trust Boundaries

1. **Browser / WebView Client <-> Local Lean Bridge HTTP/WS**: Untrusted network boundary on loopback (`127.0.0.1`) or explicitly proxy-trusted preview URLs (`trustProxy: true`).
2. **Lean Bridge <-> OS Child Processes (`elan`, `lean`, `lake`)**: Process boundary requiring strict argument validation (`shell: false`) and no shell invocation.
3. **Lean Bridge <-> Local Filesystem**: Strict workspace confinement, workspace-root non-destruction, symlink/hidden-dir rejection on writes, and Workspace Trust before macro/build elaboration or file saving.
4. **Lean Bridge <-> OpenRouter API (`https://openrouter.ai`)**: Optional outbound boundary carrying strictly bounded proof-step context (never arbitrary files or keys) wrapped in untrusted-data XML delimiters.

## 3. Threats & Implemented Mitigations

| Threat | Mitigation Implemented | Verification |
| --- | --- | --- |
| **DNS rebinding & host/header spoofing against local loopback bridge** | When `!config.trustProxy && isLoopbackHost(config.host)`, HTTP middleware and WS `upgrade` handler enforce `isAllowedLoopbackRequestHost(req.headers.host)` (`403 HOST_NOT_ALLOWED`). `X-Forwarded-Host` and `host === origin` matching are ignored unless `config.trustProxy === true`. Origin allowlist rejects unauthorized origins with `403`, `Vary: Origin`, zero `*` CORS. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Unauthenticated local HTTP & WebSocket requests / unbounded token memory growth** | `SessionTokenManager` generates 256-bit ephemeral tokens (`crypto.randomBytes(32)`) with TTL and bounded capacity (`maxActiveTokens = 500`, evicting oldest after pruning expired), verified via `crypto.timingSafeEqual`. Web client stores tokens only in JS memory. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Cross-site token bootstrap** | `/api/bridge/bootstrap` rejects `Sec-Fetch-Site: cross-site` (`403`), permitting cross-site only for verified Tauri desktop webview origins (`http://tauri.localhost`, `https://tauri.localhost`, `tauri://localhost`) while validating allowed origins. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Path traversal, symlink escape & workspace-root deletion/renaming** | `resolveSafePath` and `resolveSafeRelativePath` resolve real paths via `fs.realpathSync` and block null bytes. `resolveStrictProjectPath` + `assertMutableProjectDirectory` prevent renaming, deleting, or trusting `LEAN_WORKSPACE_ROOT` itself (`403 WORKSPACE_ROOT_PROTECTED`), the demo project (`403 DEMO_PROJECT_PROTECTED`), or `.git`/`.lake`/hidden directories. | Covered by `tests/security/bridgeSecurity.test.ts` & `tests/security/projectMutations.test.ts` |
| **Arbitrary write / oversized write / symlink overwrite via `saveProjectFile`** | Requires non-demo project and explicit `trusted-user` status (`PROJECT_NOT_TRUSTED`); caps content at 1 MiB (`413 FILE_TOO_LARGE`); rejects `.git`, `.lake`, and hidden dot-segments (`403 FORBIDDEN_FILE_PATH`); checks `lstatSync` to reject symlinks (`403 SYMLINK_FORBIDDEN`) and non-regular files. | Covered by `tests/security/projectMutations.test.ts` |
| **Untrusted `lakefile.lean` / Lean macro execution** | `WorkspaceTrustRegistry` defaults non-demo projects to `'untrusted'` (read-only). `startSession` enforces trust and returns HTTP `403 PROJECT_NOT_TRUSTED` until explicitly approved via `POST /api/bridge/projects/trust` (`confirmed: true`) from `WorkspaceTrustModal`. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Command injection** | Zero shell concatenation (`spawn(..., { shell: false })`); `assertSafeProcessArgs` rejects `\0`, `\r`, `\n`. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Resource exhaustion, zombie processes & RPC leaks** | `maxConcurrentSessions` cap (`2`), per-request timeouts (`lspRequestTimeoutMs`), `AbortController` cancellation, `$/lean/rpc/keepAlive` tracking, `$/lean/rpc/release` on close/shutdown, whole process group ended at shutdown, sessions of a closed or reloaded page released (the random page id only identifies, tokens still authorize), Mathlib `POST /mathlib/cancel` + shutdown cleanup (`mathlibManager.stop()`), payload bounds on `/proof-timeline`, `/document-symbols`, `/subexpr-info`, and `/proof-flow` (validated input, 200 tactics and 8 parallel requests at most, cancelled when the client disconnects). `/proof-flow/dependencies` and `/proof-flow/file` elaborate the project's code once more and replay its declarations in Lean's kernel (which reveals a declaration added with `debug.skipKernelTC` in that file, not in an imported one); `/proof-flow/project` only parses file headers, but runs `lake env`, hence the project's lakefile. For all three: workspace trust is checked again, one run at a time, 180 s limit, whole process group killed on cancel, private temporary folder (`0700`) removed afterwards, result file capped at 8 MiB and validated. | Covered by `tests/security/bridgeSecurity.test.ts`, `tests/unit/mathlibBridge.test.ts`, `tests/integration/lspTransport.test.ts`, `tests/integration/clientSessions.test.ts`, `tests/integration/processLifecycle.integration.test.ts` |
| **AI prompt injection, paid-model abuse & key/response exhaustion** | Only `:free` model IDs + zero pricing accepted; API key kept strictly in bridge memory (never written to disk or returned by `/ai/status`); logs redact keys (`sk-or-…`); user proof context and question wrapped in `<lean_context>` and `<learner_question>` delimiters with explicit untrusted-data system instruction; upstream responses bounded (`512 KiB` completions / `2 MiB` models), and timed out as a whole, body included (`8 s` models / `60 s` completions); `focus` of `/ai/explain` checked against a closed list; the explorer sends only what `buildFlowAiRequest` extracts from the map (no folder path), and AI text never creates a node, relation or status. | Covered by `tests/security/bridgeSecurity.test.ts`, `tests/unit/openRouter.test.ts`, `tests/unit/flowAiContext.test.ts` & `tests/e2e/explorerAi.e2e.mjs` |
| **Leaks or injection through map exports** | Exports are built in the page, with no network request. JSON drops `documentUri` (absolute path with the user name); SVG escapes every text (`escapeXml`, control characters removed) and holds no script, link or external image; PNG is drawn on a canvas, so the desktop CSP (`default-src 'self'`) needs no `blob:` image source. The menu states that Lean code and messages are included. The desktop window saves only `blob:` files made by the page and refuses any other download. | Covered by `tests/frontend/flowExport.test.tsx`, `tests/e2e/explorer.e2e.mjs` (downloaded files read back) and the Rust tests of the desktop shell |
| **Sensitive data leaks in logs** | `sanitizeLogMessage` redacts `Bearer` tokens, long hex tokens, and user `$HOME` directory paths. | Covered by `tests/unit/securityAndProtocol.test.ts` |

## 4. Concrete Exploit Scenario & Mitigation Proof-of-Concept

### Scenario A — DNS Rebinding + Spoofed `X-Forwarded-Host` Against Local Standalone Bridge

1. **Attack attempt**: An attacker's web page on `http://evil.attacker.com:43120` uses DNS rebinding to point `evil.attacker.com` to `127.0.0.1` and sends `GET /api/bridge/health` with `Host: evil.attacker.com:43120`, or sends `Origin: https://spoofed.example.com` paired with `X-Forwarded-Host: spoofed.example.com` to try matching `requestHostHeader`.
2. **Defeated at bridge boundary**:
   - Because the standalone bridge runs with `trustProxy: false` and `config.host === '127.0.0.1'`, `isAllowedLoopbackRequestHost('evil.attacker.com:43120')` returns `false` on both Express HTTP middleware and the WebSocket `upgrade` listener → immediate `403 HOST_NOT_ALLOWED`.
   - With a loopback `Host: 127.0.0.1:43120` and forged `X-Forwarded-Host: spoofed.example.com`, `trustProxy === false` ignores `x-forwarded-host` and disables `trustHostMatch` → `isOriginAllowed` returns `false` → `403 ORIGIN_NOT_ALLOWED`.
   - Verified automatically in `tests/security/bridgeSecurity.test.ts`.

### Scenario B — Destructive Workspace-Root Deletion

1. **Attack attempt**: A caller sends `POST /api/bridge/projects/delete` with `projectPath` equal to `LEAN_WORKSPACE_ROOT` (which is itself inside `allowedRoots`).
2. **Defeated at bridge boundary**: `resolveStrictProjectPath` checks `candidateReal === protectedReal` against `allowedRoots` and `demoProjectPath` before any `fs.rmSync` call → rejects with `403 WORKSPACE_ROOT_PROTECTED`. Verified automatically in `tests/security/projectMutations.test.ts`.

## 5. Remaining Risks (Accepted / Known)

1. **Single-user local machine trust**: Any local process running under the same OS user account could inspect localhost memory or invoke local loopback services unless OS-level IPC permissions (Unix domain sockets / named pipes) are introduced.
2. **Bootstrap endpoint in browser preview / desktop webview**: Token exchange via `/api/bridge/bootstrap` relies on `Sec-Fetch-Site` + Origin allowlist rather than native OS IPC. Moving desktop token exchange into a dedicated Tauri IPC command remains a recommended future enhancement.
3. **In-memory AI & trust state**: `WorkspaceTrustRegistry` and OpenRouter credentials live in bridge process memory only (intentionally avoiding plaintext secrets on disk), meaning restarts reset approval and AI configuration unless environment variables are set.
