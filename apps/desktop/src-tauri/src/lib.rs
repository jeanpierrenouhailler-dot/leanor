use std::ffi::OsStr;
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

/// Homebrew (Apple Silicon, Intel), the nodejs.org installer, and MacPorts.
const NODE_SYSTEM_DIRS: &[&str] = &["/opt/homebrew/bin", "/usr/local/bin", "/opt/local/bin"];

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

/// Numeric sort key for version directories such as `v22.14.0`.
fn version_key(dir: &Path) -> Vec<u64> {
    dir.file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default()
        .trim_start_matches('v')
        .split('.')
        .map(|part| part.parse().unwrap_or(0))
        .collect()
}

/// Locate Node.js. Apps opened from the macOS Finder (or some Linux desktops) do not
/// inherit the shell `PATH`, so common install locations are checked after it.
fn find_node(path_var: Option<&OsStr>, system_dirs: &[&str], home: Option<&Path>) -> PathBuf {
    let mut dirs: Vec<PathBuf> = path_var
        .map(|paths| std::env::split_paths(paths).collect())
        .unwrap_or_default();
    dirs.extend(system_dirs.iter().map(PathBuf::from));
    if let Some(home) = home {
        dirs.push(home.join(".volta/bin"));
        dirs.push(home.join(".local/share/mise/shims"));
        let mut nvm_versions: Vec<PathBuf> = std::fs::read_dir(home.join(".nvm/versions/node"))
            .map(|entries| entries.flatten().map(|entry| entry.path()).collect())
            .unwrap_or_default();
        nvm_versions.sort_by_key(|dir| std::cmp::Reverse(version_key(dir)));
        dirs.extend(nvm_versions.into_iter().map(|dir| dir.join("bin")));
    }
    dirs.into_iter()
        .map(|dir| dir.join("node"))
        .find(|candidate| candidate.is_file())
        .unwrap_or_else(|| PathBuf::from("node"))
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
        let home = std::env::var_os("HOME").map(PathBuf::from);
        let mut cmd = Command::new(find_node(
            std::env::var_os("PATH").as_deref(),
            NODE_SYSTEM_DIRS,
            home.as_deref(),
        ));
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

    #[test]
    fn finds_node_outside_a_minimal_path() {
        let tmp = std::env::temp_dir().join(format!("lvl-find-node-{}", std::process::id()));
        let install = |dir: &str| {
            let bin = tmp.join(dir);
            std::fs::create_dir_all(&bin).unwrap();
            std::fs::write(bin.join("node"), "").unwrap();
            bin
        };
        let empty = tmp.join("empty");
        let minimal = Some(empty.as_os_str());

        assert_eq!(find_node(minimal, &[], Some(&tmp)), PathBuf::from("node"));

        install(".nvm/versions/node/v9.11.2/bin");
        let newest = install(".nvm/versions/node/v22.14.0/bin");
        assert_eq!(find_node(minimal, &[], Some(&tmp)), newest.join("node"));

        let system = install("system");
        let system_dirs = [system.to_str().unwrap()];
        assert_eq!(find_node(minimal, &system_dirs, Some(&tmp)), system.join("node"));

        let on_path = install("on-path");
        let found = find_node(Some(on_path.as_os_str()), &system_dirs, Some(&tmp));
        assert_eq!(found, on_path.join("node"));

        std::fs::remove_dir_all(&tmp).unwrap();
    }
}
