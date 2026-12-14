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

fn spawn_local_bridge(port: u16) -> Option<Child> {
    let project_root = resolve_project_root()?;
    let bridge_entry = project_root.join(BRIDGE_RELATIVE_ENTRY);

    // Spawn local Lean Bridge strictly bound to loopback 127.0.0.1 without shell invocation.
    let mut cmd = Command::new("npx");
    cmd.arg("tsx")
        .arg(bridge_entry)
        .current_dir(&project_root)
        .env("LEAN_BRIDGE_HOST", "127.0.0.1")
        .env("LEAN_BRIDGE_PORT", port.to_string())
        // The desktop webview origin is not a loopback host: allow the Tauri
        // origin variants so its fetch/WebSocket calls pass the CORS check.
        .env(
            "LEAN_BRIDGE_ALLOWED_ORIGINS",
            "http://tauri.localhost,https://tauri.localhost,tauri://localhost",
        )
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());

    cmd.spawn().ok()
}

pub fn run() {
    let bridge_port: u16 = 43120;

    let app = tauri::Builder::default()
        .manage(BridgeProcessState {
            child: Mutex::new(None),
            port: bridge_port,
        })
        .setup(move |app| {
            let state = app.state::<BridgeProcessState>();
            if let Ok(mut guard) = state.child.lock() {
                *guard = spawn_local_bridge(bridge_port);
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
