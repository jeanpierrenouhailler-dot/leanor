# Lean Visual Lab — Desktop (Tauri 2)

## Purpose

The `apps/desktop` package wraps the common React frontend (`apps/web` / root `dist`) inside a Tauri 2 native window and supervises the local `lean-bridge` daemon lifecycle on `127.0.0.1`.

## Cross-Platform Considerations

| Platform | WebView Engine | System Dependencies | PATH / Elan Notes |
| --- | --- | --- | --- |
| **Linux** | WebKitGTK (`webkit2gtk-4.1`) | `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev` | Desktop launchers may not source `~/.profile`; Lean Bridge probes `~/.elan/bin` explicitly. |
| **Windows** | Microsoft Edge WebView2 | MSVC Build Tools + WebView2 Runtime | Uses `.exe` suffix (`lean.exe`, `lake.exe`, `elan.exe`) and Windows job/process termination. |
| **macOS** | WKWebView | Xcode Command Line Tools | GUI `.app` bundles omit shell `PATH` entries; Lean Bridge checks `$HOME/.elan/bin` directly. |

## Verification Status

The Linux amd64 Tauri app and Debian package were built locally for v0.3.1 with Rust stable and Debian 13 WebKitGTK 4.1 development libraries. The `.deb` was uploaded to the v0.3.1 GitHub release. The package has not been installed or launched in this environment; Windows and macOS builds are not verified.
