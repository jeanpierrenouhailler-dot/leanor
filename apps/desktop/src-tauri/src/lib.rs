use std::ffi::OsStr;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::webview::{DownloadEvent, WebviewWindowBuilder};
use tauri::{Manager, RunEvent, Url, WindowEvent};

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

const RELEASE_PAGE_URL: &str = "https://github.com/jeanpierrenouhailler-dot/leanor/releases/latest";

fn release_page_command() -> Command {
    #[cfg(target_os = "linux")]
    {
        let mut command = Command::new("xdg-open");
        command.arg(RELEASE_PAGE_URL);
        command
    }

    #[cfg(target_os = "macos")]
    {
        let mut command = Command::new("open");
        command.arg(RELEASE_PAGE_URL);
        command
    }

    #[cfg(target_os = "windows")]
    {
        let mut command = Command::new("rundll32.exe");
        command.args(["url.dll,FileProtocolHandler", RELEASE_PAGE_URL]);
        command
    }
}

#[tauri::command]
fn open_release_page() -> Result<(), String> {
    release_page_command()
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not open the Lean Visual Lab releases page: {error}"))
}

#[tauri::command]
fn get_latest_release() -> Result<String, String> {
    let output = Command::new("gh")
        .args([
            "api",
            "repos/jeanpierrenouhailler-dot/leanor/releases/latest",
            "--jq",
            ".tag_name",
        ])
        .output()
        .map_err(|error| {
            if error.kind() == std::io::ErrorKind::NotFound {
                "GitHub CLI is required to check releases for this private repository. Install gh and sign in with `gh auth login`.".to_string()
            } else {
                format!("Could not run GitHub CLI to check for releases: {error}")
            }
        })?;

    if !output.status.success() {
        return Err(format!(
            "GitHub CLI could not read the latest release: {}",
            String::from_utf8_lossy(&output.stderr).trim()
        ));
    }

    String::from_utf8(output.stdout)
        .map(|tag| tag.trim().to_string())
        .map_err(|error| format!("GitHub CLI returned an invalid release tag: {error}"))
}

/// Set by the page while the editor holds changes that are not saved to disk.
struct UnsavedChangesState(AtomicBool);

#[tauri::command]
fn set_unsaved_changes(unsaved: bool, state: tauri::State<'_, UnsavedChangesState>) {
    state.0.store(unsaved, Ordering::SeqCst);
}

/// Closes the main window once the page has asked the user (save or drop the changes).
#[tauri::command]
fn close_main_window(app: tauri::AppHandle, state: tauri::State<'_, UnsavedChangesState>) {
    state.0.store(false, Ordering::SeqCst);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.close();
    }
}

/// Whether closing must wait for the page's answer: true while changes are unsaved.
fn must_ask_before_closing(state: &UnsavedChangesState) -> bool {
    state.0.load(Ordering::SeqCst)
}

/// Script run in the page when the user closes a window with unsaved changes.
const CLOSE_REQUESTED_SCRIPT: &str = "window.dispatchEvent(new Event('lvl:close-requested'));";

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

/// Repository chosen by the user, for the installed application as well.
fn explicit_project_root() -> Option<PathBuf> {
    let candidate = PathBuf::from(std::env::var_os("LEAN_VISUAL_LAB_ROOT")?);
    candidate
        .join(BRIDGE_RELATIVE_ENTRY)
        .is_file()
        .then_some(candidate)
}

fn find_project_root() -> Option<PathBuf> {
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

/// The bridge needs a few seconds at most to end its Lean processes.
const BRIDGE_STOP_TIMEOUT: Duration = Duration::from_secs(8);

/// Run the bridge with Node.js directly, never through a launcher such as `npx`:
/// the child must be the bridge itself, or stopping it would leave the bridge alive.
fn bridge_command(port: u16, working_dir: &Path, user_workspace: Option<&Path>) -> Command {
    let home = std::env::var_os("HOME").map(PathBuf::from);
    let mut cmd = Command::new(find_node(
        std::env::var_os("PATH").as_deref(),
        NODE_SYSTEM_DIRS,
        home.as_deref(),
    ));
    cmd.current_dir(working_dir)
        .env("LEAN_BRIDGE_HOST", "127.0.0.1")
        .env("LEAN_BRIDGE_PORT", port.to_string())
        .env(
            "LEAN_BRIDGE_ALLOWED_ORIGINS",
            "http://tauri.localhost,https://tauri.localhost,tauri://localhost",
        )
        // The bridge stops when this pipe closes, see `stop_bridge`.
        .env("LEAN_BRIDGE_EXIT_WITH_STDIN", "1")
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    if let Some(dir) = user_workspace {
        cmd.env("LEAN_WORKSPACE_ROOT", dir);
    }
    hide_console_window(&mut cmd);
    cmd
}

/// Dev / repository mode: TypeScript sources, loaded through the local `tsx`.
fn repository_bridge_command(
    port: u16,
    project_root: &Path,
    user_workspace: Option<&Path>,
) -> Command {
    let mut cmd = bridge_command(port, project_root, user_workspace);
    cmd.args(["--import", "tsx"])
        .arg(project_root.join(BRIDGE_RELATIVE_ENTRY));
    cmd
}

/// Packaged installer mode: the bundled self-contained Node bundle and demo assets.
fn packaged_bridge_command(
    port: u16,
    resource_dir: &Path,
    user_workspace: Option<&Path>,
) -> Option<Command> {
    let bundled_bridge = resource_dir.join("lean-bridge.cjs");
    let bundled_demo_root = resource_dir.join("lean/examples");
    if !bundled_bridge.is_file() || !bundled_demo_root.join("phase0-demo").is_dir() {
        return None;
    }
    let mut cmd = bridge_command(port, resource_dir, user_workspace);
    cmd.arg(&bundled_bridge)
        .env("LEAN_BRIDGE_DEMO_ROOT", &bundled_demo_root);
    Some(cmd)
}

fn spawn_local_bridge(port: u16, resource_dir: Option<&Path>) -> Option<Child> {
    let user_workspace = resolve_user_workspace_root();
    if let Some(dir) = &user_workspace {
        let _ = std::fs::create_dir_all(dir);
    }
    let user_workspace = user_workspace.as_deref();
    let repository = |root: PathBuf| repository_bridge_command(port, &root, user_workspace);
    let packaged = || {
        let resource_dir = without_verbatim_prefix(resource_dir?);
        packaged_bridge_command(port, &resource_dir, user_workspace)
    };
    let cmd = explicit_project_root().map(repository);
    // An installed application runs the bridge it was released with, even on a
    // machine that also holds the repository. Development builds run the sources.
    let cmd = if cfg!(debug_assertions) {
        cmd.or_else(|| find_project_root().map(repository))
            .or_else(packaged)
    } else {
        cmd.or_else(packaged)
            .or_else(|| find_project_root().map(repository))
    };
    cmd?.spawn().ok()
}

/// Close the bridge's standard input, which asks it to end its Lean processes and
/// exit, then wait for it. Killing it outright comes last: Lean could survive it.
fn stop_bridge(mut child: Child, timeout: Duration) {
    drop(child.stdin.take());
    let deadline = Instant::now() + timeout;
    while matches!(child.try_wait(), Ok(None)) {
        if Instant::now() >= deadline {
            let _ = child.kill();
            break;
        }
        std::thread::sleep(Duration::from_millis(20));
    }
    let _ = child.wait();
}

/// Only files the page made itself, such as an exported map, may be saved.
fn is_page_export(url: &Url) -> bool {
    url.scheme() == "blob"
}

/// Open the window described in `tauri.conf.json`. It is created here rather than
/// by Tauri because macOS cancels every download of a window without this handler.
fn open_main_window(app: &tauri::App) -> tauri::Result<()> {
    let config = app
        .config()
        .app
        .windows
        .first()
        .ok_or(tauri::Error::WindowNotFound)?;
    WebviewWindowBuilder::from_config(app, config)?
        .on_download(|_webview, event| match event {
            // The destination is already a free name in the downloads folder.
            DownloadEvent::Requested { url, .. } => is_page_export(&url),
            DownloadEvent::Finished { success, .. } => {
                if !success {
                    eprintln!("An export could not be saved.");
                }
                true
            }
            _ => true,
        })
        .build()?;
    Ok(())
}

pub fn run() {
    let bridge_port: u16 = 43120;

    let app = tauri::Builder::default()
        .manage(BridgeProcessState {
            child: Mutex::new(None),
            port: bridge_port,
        })
        .manage(UnsavedChangesState(AtomicBool::new(false)))
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<UnsavedChangesState>();
                if must_ask_before_closing(&state) {
                    // The page shows its own question, then calls close_main_window.
                    api.prevent_close();
                    if let Some(webview) = window.app_handle().get_webview_window(window.label()) {
                        let _ = webview.eval(CLOSE_REQUESTED_SCRIPT);
                    }
                }
            }
        })
        .setup(move |app| {
            let resource_dir = app.path().resource_dir().ok();
            let state = app.state::<BridgeProcessState>();
            if let Ok(mut guard) = state.child.lock() {
                *guard = spawn_local_bridge(bridge_port, resource_dir.as_deref());
            }
            open_main_window(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_bridge_status,
            get_latest_release,
            open_release_page,
            set_unsaved_changes,
            close_main_window
        ])
        .build(tauri::generate_context!())
        .expect("error while building Lean Visual Lab Desktop");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            let state = app_handle.state::<BridgeProcessState>();
            if let Ok(mut guard) = state.child.lock() {
                if let Some(child) = guard.take() {
                    stop_bridge(child, BRIDGE_STOP_TIMEOUT);
                }
            };
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn asks_before_closing_only_with_unsaved_changes() {
        let state = UnsavedChangesState(AtomicBool::new(false));
        assert!(!must_ask_before_closing(&state));
        state.0.store(true, Ordering::SeqCst);
        assert!(must_ask_before_closing(&state));
        assert!(CLOSE_REQUESTED_SCRIPT.contains("lvl:close-requested"));
    }

    #[test]
    fn saves_only_files_made_by_the_page() {
        let allowed = |url: &str| is_page_export(&Url::parse(url).unwrap());
        assert!(allowed("blob:tauri://localhost/0b0c1a5e"));
        assert!(allowed("blob:http://tauri.localhost/0b0c1a5e"));
        assert!(!allowed("https://example.org/setup.exe"));
        assert!(!allowed("data:text/plain,x"));
        assert!(!allowed("file:///etc/passwd"));
    }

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

    fn free_port() -> u16 {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        listener.local_addr().unwrap().port()
    }

    fn accepts_connections(port: u16) -> bool {
        std::net::TcpStream::connect(("127.0.0.1", port)).is_ok()
    }

    /// Starts the bridge, waits until it listens, stops it, and checks it is gone.
    fn assert_stops_and_frees_its_port(mut cmd: Command, port: u16) {
        let child = cmd.stderr(Stdio::inherit()).spawn().unwrap();
        let deadline = Instant::now() + Duration::from_secs(30);
        while !accepts_connections(port) {
            assert!(Instant::now() < deadline, "the bridge never started");
            std::thread::sleep(Duration::from_millis(50));
        }

        let started = Instant::now();
        stop_bridge(child, BRIDGE_STOP_TIMEOUT);

        assert!(!accepts_connections(port), "the bridge still listens");
        assert!(started.elapsed() < BRIDGE_STOP_TIMEOUT, "it had to be killed");
    }

    fn repository_root() -> PathBuf {
        find_project_root_from(Path::new(env!("CARGO_MANIFEST_DIR"))).unwrap()
    }

    #[test]
    fn closing_the_app_stops_the_repository_bridge() {
        let root = repository_root();
        if !root.join("node_modules/tsx").exists() {
            eprintln!("skipped: JavaScript dependencies are not installed");
            return;
        }
        let port = free_port();
        assert_stops_and_frees_its_port(repository_bridge_command(port, &root, None), port);
    }

    #[test]
    fn closing_the_app_stops_the_packaged_bridge() {
        let root = repository_root();
        let bundle = root.join("dist-bridge/lean-bridge.cjs");
        if !bundle.is_file() {
            eprintln!("skipped: run `npm run build:bridge` first");
            return;
        }
        let resources = std::env::temp_dir().join(format!("lvl-resources-{}", std::process::id()));
        std::fs::create_dir_all(resources.join("lean/examples/phase0-demo")).unwrap();
        std::fs::copy(&bundle, resources.join("lean-bridge.cjs")).unwrap();

        let port = free_port();
        let cmd = packaged_bridge_command(port, &resources, None).unwrap();
        assert_stops_and_frees_its_port(cmd, port);

        std::fs::remove_dir_all(&resources).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn kills_a_bridge_that_does_not_stop_by_itself() {
        let child = Command::new("sleep")
            .arg("30")
            .stdin(Stdio::piped())
            .spawn()
            .unwrap();
        let started = Instant::now();
        stop_bridge(child, Duration::from_millis(200));
        assert!(started.elapsed() < Duration::from_secs(5));
    }
}
