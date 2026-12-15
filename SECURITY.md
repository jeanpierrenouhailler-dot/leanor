# Security Policy — Lean Visual Lab

## Supported Architecture & Security Model

Lean Visual Lab executes a local Node.js bridge (`services/lean-bridge`) capable of spawning `lean` / `lake` processes and reading/writing authorized Lean workspaces. Full threat analysis is maintained in `docs/security/THREAT_MODEL.md`.

Key defensive controls:
- **Local Loopback Binding & DNS-Rebinding Defense**: Standalone bridge binds to `127.0.0.1` and rejects non-loopback `Host` headers (`403 HOST_NOT_ALLOWED`) unless explicitly configured behind a reverse proxy (`trustProxy: true`).
- **Ephemeral Bearer Authentication**: All operational HTTP endpoints and WebSocket upgrades require an in-memory 256-bit Bearer token (`Authorization: Bearer …`).
- **Workspace Trust & Path Confinement**: External directories start `'untrusted'` and cannot start Lean sessions or save files until explicitly approved by the user; root workspace directories and the isolated demo project cannot be renamed or deleted (`WORKSPACE_ROOT_PROTECTED` / `DEMO_PROJECT_PROTECTED`). File saves disallow symlinks, `.git`/`.lake`/hidden segments, and payloads exceeding 1 MiB.
- **Optional AI Isolation**: No Lean code or keys leave the machine unless the user configures an OpenRouter API key (stored strictly in bridge memory) and clicks "Explain with AI". Only zero-cost `:free` models are permitted.

## Reporting a Vulnerability

Please do **not** open a public GitHub issue with exploit details for an unpatched security vulnerability.

Instead, report vulnerabilities privately to the repository maintainers via GitHub Security Advisories ("Report a vulnerability" in the repository's **Security** tab) or direct maintainer contact, including:
1. Affected component (`services/lean-bridge`, `apps/web`, `apps/desktop`, etc.).
2. Minimal reproduction steps or proof-of-concept.
3. Impact assessment (e.g., workspace escape, cross-origin token theft, arbitrary command execution).

Reports are acknowledged as soon as possible and tracked alongside regression tests in `tests/security/`.
