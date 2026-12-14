# Threat Model — Lean Visual Lab (Phase 0, Phase 1 & Phase 2)

## 1. Scope & Assets

- **User Lean Projects & Filesystem**: Source files (`.lean`), `lakefile.*`, and host filesystem outside authorized project directories.
- **Local Lean Bridge Daemon (`services/lean-bridge`)**: HTTP + WebSocket API capable of spawning `lean` / `lake` child processes.
- **Session Credentials**: Ephemeral in-memory Bearer session tokens.
- **Process Resources**: Host CPU/memory consumed by `lean --server` processes and Lean RPC object references.

## 2. Trust Boundaries

1. **Browser / WebView Client <-> Local Lean Bridge HTTP/WS**: Untrusted network boundary on localhost or reverse-proxied preview URLs.
2. **Lean Bridge <-> OS Child Processes (`elan`, `lean`, `lake`)**: Process boundary requiring strict argument validation and no shell invocation.
3. **Lean Bridge <-> Local Filesystem**: Strict workspace confinement boundary + Workspace Trust boundary before macro/build elaboration.

## 3. Threats & Implemented Mitigations

| Threat | Mitigation Implemented (Phase 0–2) | Verification |
| --- | --- | --- |
| **External website CSRF / DNS rebinding against local bridge** | Origin header allowlist (`isOriginAllowed`) rejecting unauthorized origins with HTTP `403`, strict `Vary: Origin`, and no wildcard `*` CORS. Standalone daemon binds strictly to `127.0.0.1`. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Unauthenticated local HTTP & WebSocket requests** | `SessionTokenManager` generates 256-bit ephemeral tokens (`crypto.randomBytes(32)`) with TTL, verified via constant-time `crypto.timingSafeEqual` (`Authorization: Bearer` for HTTP and token validation on WS upgrade). Web client stores tokens only in JS memory (never `localStorage`). | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Cross-site token bootstrap** | `/api/bridge/bootstrap` rejects requests with `Sec-Fetch-Site: cross-site` (`403`), permitting cross-site only for verified Tauri desktop webview origins (`http://tauri.localhost`, `https://tauri.localhost`, `tauri://localhost`). | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Path traversal & symlink escape** | `resolveSafePath` and `resolveSafeRelativePath` normalize paths, resolve symlinks with `fs.realpathSync`, block null bytes, and verify `resolvedPath.startsWith(rootReal + path.sep)` across all file, symbol, and subexpression routes. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Untrusted `lakefile.lean` / Lean macro execution (Phase 1)** | `WorkspaceTrustRegistry` defaults non-demo projects to `'untrusted'` (read-only). `startSession` enforces trust and returns HTTP `403 PROJECT_NOT_TRUSTED` until explicitly approved via `POST /api/bridge/projects/trust` (`confirmed: true`) from `WorkspaceTrustModal`. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Command injection** | Zero shell concatenation (`spawn(..., { shell: false })`); `assertSafeProcessArgs` rejects `\0`, `\r`, `\n`. | Covered by `tests/security/bridgeSecurity.test.ts` |
| **Resource exhaustion, zombie processes & RPC leaks (Phase 1–2)** | `maxConcurrentSessions` cap (`2`), per-request timeouts (`lspRequestTimeoutMs`), `AbortController` cancellation, `$/lean/rpc/keepAlive` lifecycle tracking, `$/lean/rpc/release` on document close/shutdown, and strict payload bounds on `POST /proof-timeline`, `POST /document-symbols`, and `POST /subexpr-info`. | Covered by `tests/security/bridgeSecurity.test.ts` & `tests/integration/lspTransport.test.ts` |
| **Sensitive data leaks in logs** | `sanitizeLogMessage` redacts `Bearer` tokens, long hex tokens, and user `$HOME` directory paths. | Covered by `tests/unit/securityAndProtocol.test.ts` |
| **Uncontrolled code transmission** | Zero automatic transmission of Lean code to external AI or cloud services. | Enforced by architecture |

## 4. Remaining Risks (Accepted / Deferred to Later Phases)

1. **Single-user local machine trust**: Any local process running under the same OS user account could inspect localhost memory or invoke local loopback services unless OS-level IPC permissions (Unix domain sockets / named pipes) are introduced.
2. **Bootstrap endpoint in browser preview**: In browser-only preview mode (`server.ts`), same-origin page loads fetch a fresh token from `/api/bridge/bootstrap`. In Desktop Tauri production builds, token exchange should move to a private Tauri IPC channel.
3. **Future AI Phase Governance**: Future opt-in AI providers will require explicit user consent, redacted payloads, and strict separation under `origin: 'ai-proposal'`.
