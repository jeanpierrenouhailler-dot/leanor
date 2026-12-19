use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{Manager, RunEvent};

struct BridgeProcessState {
    child: Mutex<Option<Child>>,
    port: u16,
}

#[derive(serde::Serialize)]
struct DesktopBridgeStatus {
    host: String,
    port: u16,
    managed_process_running: bool,
}

#[tauri::command]
fn get_bridge_status(state: tauri::State<'_, BridgeProcessState>) -> DesktopBridgeStatus {
    let mut guard = state.child.lock().expect("bridge mutex poisoned");
    let running = match guard.as_mut() {
        Some(child) => matches!(child.try_wait(), Ok(None)),
        None => false,
    };

    DesktopBridgeStatus {
        host: "127.0.0.1".to_string(),
        port: state.port,
        managed_process_running: running,
    }
}

const BRIDGE_RELATIVE_ENTRY: &str = "services/lean-bridge/src/cli.ts";

/// Per-user directory allowed as an additional bridge root (LEAN_WORKSPACE_ROOT).
/// Mathlib projects installed on demand live there, outside the repository.
fn resolve_user_workspace_root() -> Option<PathBuf> {
    if let Some(explicit) = std::env::var_os("LEAN_VISUAL_LAB_WORKSPACE") {
        return Some(PathBuf::from(explicit));
    }
    // Windows does not define HOME; the user profile lives in USERPROFILE.
    let home = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE"))?;
    let mut dir = PathBuf::from(home);
    dir.push(".local/share/LeanVisualLab/workspace");
    Some(dir)
}

fn find_project_root_from(start: &Path) -> Option<PathBuf> {
    start
        .ancestors()
        .find(|dir| dir.join(BRIDGE_RELATIVE_ENTRY).is_file())
        .map(Path::to_path_buf)
}

fn resolve_project_root() -> Option<PathBuf> {
    if let Some(explicit) = std::env::var_os("LEAN_VISUAL_LAB_ROOT") {
        let candidate = PathBuf::from(explicit);
        if candidate.join(BRIDGE_RELATIVE_ENTRY).is_file() {
            return Some(candidate);
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        if let Some(root) = find_project_root_from(&cwd) {
            return Some(root);
        }
    }

    if let Ok(exe) = std::env::current_exe() {
        if let Some(root) = find_project_root_from(&exe) {
            return Some(root);
        }
    }

    find_project_root_from(Path::new(env!("CARGO_MANIFEST_DIR")))
}

/// Tauri canonicalizes the executable path, which yields `\\?\C:\...` on Windows.
/// Node.js cannot load a main script from such a verbatim path, so strip the prefix.
fn without_verbatim_prefix(path: &Path) -> PathBuf {
    match path.to_str().and_then(|p| p.strip_prefix(r"\\?\")) {
        Some(rest) if rest.as_bytes().get(1) == Some(&b':') => PathBuf::from(rest),
        _ => path.to_path_buf(),
    }
}

/// Keep the Node.js child from opening a console window next to the GUI on Windows.
fn hide_console_window(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(windows))]
    let _ = cmd;
}

fn spawn_local_bridge(port: u16, resource_dir: Option<&Path>) -> Option<Child> {
    let user_workspace = resolve_user_workspace_root();
    if let Some(dir) = &user_workspace {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Some(project_root) = resolve_project_root() {
        let bridge_entry = project_root.join(BRIDGE_RELATIVE_ENTRY);

        // Dev / repository mode: spawn local Lean Bridge strictly bound to loopback 127.0.0.1 without shell invocation.
        let mut cmd = Command::new("npx");
        cmd.arg("tsx")
            .arg(bridge_entry)
            .current_dir(&project_root)
            .env("LEAN_BRIDGE_HOST", "127.0.0.1")
            .env("LEAN_BRIDGE_PORT", port.to_string())
            .env(
                "LEAN_BRIDGE_ALLOWED_ORIGINS",
                "http://tauri.localhost,https://tauri.localhost,tauri://localhost",
            )
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::piped());
        if let Some(dir) = &user_workspace {
            cmd.env("LEAN_WORKSPACE_ROOT", dir);
        }

        return cmd.spawn().ok();
    }

    // Packaged installer mode: use the bundled self-contained Node bundle and demo assets.
    let res_dir = &without_verbatim_prefix(resource_dir?);
    let bundled_bridge = res_dir.join("lean-bridge.cjs");
    let bundled_demo_root = res_dir.join("lean/examples");
    if bundled_bridge.is_file() && bundled_demo_root.join("phase0-demo").is_dir() {
        let mut cmd = Command::new("node");
        cmd.arg(&bundled_bridge)
            .current_dir(res_dir)
            .env("LEAN_BRIDGE_HOST", "127.0.0.1")
            .env("LEAN_BRIDGE_PORT", port.to_string())
            .env("LEAN_BRIDGE_DEMO_ROOT", &bundled_demo_root)
            .env(
                "LEAN_BRIDGE_ALLOWED_ORIGINS",
                "http://tauri.localhost,https://tauri.localhost,tauri://localhost",
            )
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::piped());
        if let Some(dir) = &user_workspace {
            cmd.env("LEAN_WORKSPACE_ROOT", dir);
        }
        hide_console_window(&mut cmd);

        return cmd.spawn().ok();
    }

    None
}

pub fn run() {
    let bridge_port: u16 = 43120;

    let app = tauri::Builder::default()
        .manage(BridgeProcessState {
            child: Mutex::new(None),
            port: bridge_port,
        })
        .setup(move |app| {
            let resource_dir = app.path().resource_dir().ok();
            let state = app.state::<BridgeProcessState>();
            if let Ok(mut guard) = state.child.lock() {
                *guard = spawn_local_bridge(bridge_port, resource_dir.as_deref());
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_bridge_status])
        .build(tauri::generate_context!())
        .expect("error while building Lean Visual Lab Desktop");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            let state = app_handle.state::<BridgeProcessState>();
            if let Ok(mut guard) = state.child.lock() {
                if let Some(mut child) = guard.take() {
                    let _ = child.kill();
                    let _ = child.wait();
                }
            };
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_verbatim_prefix_only_from_drive_paths() {
        let strip = |p: &str| without_verbatim_prefix(Path::new(p));
        assert_eq!(strip(r"\\?\C:\App\x"), PathBuf::from(r"C:\App\x"));
        assert_eq!(strip(r"\\?\UNC\srv\x"), PathBuf::from(r"\\?\UNC\srv\x"));
        assert_eq!(strip("/usr/lib/app"), PathBuf::from("/usr/lib/app"));
    }
}
