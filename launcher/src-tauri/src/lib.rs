use chrono::{DateTime, Local};
use serde::{Deserialize, Serialize};
use std::{
    env, fs, io,
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::Mutex,
    time::{Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{Manager, State};

const GAME_DIR: &str = "0100CF5010FEC000";
const DEFAULT_USER: &str = "user.0123456789abcdeffedcba9876543210";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
/// Version 2 means the AOT cache was compiled with the shipped hook modules
/// routed. Version 1 caches predate this guarantee and must be rebuilt.
const SETUP_MARKER_VERSION: u32 = 2;

#[derive(Default)]
struct LauncherState {
    game: Mutex<Option<Child>>,
    bridge: Mutex<Option<Child>>,
    prepare: Mutex<Option<Child>>,
    setup: Mutex<Option<SetupRun>>,
}

struct SetupRun {
    child: Child,
    source: String,
    source_kind: String,
    keys: Option<String>,
    started: Instant,
    log_path: PathBuf,
}

#[derive(Clone)]
struct ProjectPaths {
    root: PathBuf,
    main_runtime: PathBuf,
    nightly_runtime: PathBuf,
    main_data: PathBuf,
    nightly_data: PathBuf,
    dump: PathBuf,
    bridge: PathBuf,
    backups: PathBuf,
}

impl ProjectPaths {
    fn discover() -> Self {
        let root = find_project_root();
        Self {
            main_runtime: root.join("ScarletNX").join("build-latest").join("scarletnx.exe"),
            nightly_runtime: root
                .join("work")
                .join("ScarletNX-nightly-2026-12-07-c205775")
                .join("bin")
                .join("scarletnx.exe"),
            main_data: root.join("work").join("scarletnx-data-main"),
            nightly_data: root.join("work").join("scarletnx-data"),
            dump: root.join("work").join("dump-singlelink"),
            bridge: root
                .join("input-bridge")
                .join("publish")
                .join("SnxInputBridge.exe"),
            backups: root.join("work").join("save-backups"),
            root,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LauncherStatus {
    root: String,
    ready: bool,
    runtime: String,
    dump_path: String,
    runtime_exists: bool,
    dump_exists: bool,
    bridge_exists: bool,
    game_running: bool,
    build: String,
    gpu: String,
}

#[derive(Serialize)]
struct SaveFileInfo {
    slot: String,
    file: String,
    bytes: u64,
    modified: String,
}

#[derive(Serialize)]
struct SaveSnapshot {
    path: String,
    files: Vec<SaveFileInfo>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LaunchProfile {
    runtime: String,
    async_pipelines: bool,
    astc_textures: u8,
    display_mode: String,
    window_size: String,
    vsync: bool,
    frame_pacing: u8,
    frame_rate: String,
    aspect_mode: String,
    resolution: f32,
    stats_overlay: bool,
    #[serde(default = "default_prompt_layout")]
    prompt_layout: String,
    #[serde(default)]
    input_profile: InputProfile,
}

fn default_prompt_layout() -> String {
    "xbox".to_string()
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct InputProfile {
    #[serde(default)]
    keyboard: std::collections::BTreeMap<String, Vec<String>>,
    #[serde(default)]
    controller: std::collections::BTreeMap<String, Option<String>>,
    #[serde(default = "default_rumble_mode")]
    rumble_mode: String,
}

fn default_rumble_mode() -> String {
    "boost".to_string()
}

const INPUT_KEY_ACTIONS: [&str; 25] = [
    "A", "B", "X", "Y", "STICK_L", "STICK_R", "L", "R", "ZL", "ZR", "PLUS", "MINUS", "LEFT", "UP",
    "RIGHT", "DOWN", "LSTICK_LEFT", "LSTICK_UP", "LSTICK_RIGHT", "LSTICK_DOWN", "RSTICK_LEFT",
    "RSTICK_UP", "RSTICK_RIGHT", "RSTICK_DOWN", "WALK",
];
const INPUT_PAD_ACTIONS: [&str; 16] = [
    "A", "B", "X", "Y", "STICK_L", "STICK_R", "L", "R", "ZL", "ZR", "PLUS", "MINUS", "LEFT",
    "UP", "RIGHT", "DOWN",
];
const INPUT_PAD_CONTROLS: [&str; 16] = [
    "south", "east", "west", "north", "lb", "rb", "lt", "rt", "ls", "rs", "back", "start", "up",
    "down", "left", "right",
];

fn supported_input_token(token: &str) -> bool {
    if let Some(rest) = token.strip_prefix("Key") {
        return rest.len() == 1 && rest.as_bytes()[0].is_ascii_uppercase();
    }
    if let Some(rest) = token.strip_prefix("Digit") {
        return rest.len() == 1 && rest.as_bytes()[0].is_ascii_digit();
    }
    if let Some(rest) = token.strip_prefix("Numpad") {
        if rest.len() == 1 && rest.as_bytes()[0].is_ascii_digit() {
            return true;
        }
    }
    matches!(
        token,
        "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7" | "F8" | "F9" | "F10" | "F11" | "F12"
            | "ArrowLeft" | "ArrowUp" | "ArrowRight" | "ArrowDown" | "Enter" | "Escape"
            | "Backspace" | "Tab" | "Space" | "CapsLock" | "Insert" | "Delete" | "Home" | "End"
            | "PageUp" | "PageDown" | "ShiftLeft" | "ShiftRight" | "ControlLeft" | "ControlRight"
            | "AltLeft" | "AltRight" | "Backquote" | "Minus" | "Equal" | "BracketLeft"
            | "BracketRight" | "Backslash" | "Semicolon" | "Quote" | "Comma" | "Period" | "Slash"
            | "NumpadAdd" | "NumpadSubtract" | "NumpadMultiply" | "NumpadDivide"
            | "NumpadDecimal" | "NumpadEnter" | "Mouse1" | "Mouse2" | "Mouse3" | "Mouse4"
            | "Mouse5"
    )
}

fn validate_input_profile(profile: &InputProfile) -> Result<(), String> {
    if !["off", "standard", "boost"].contains(&profile.rumble_mode.as_str()) {
        return Err("手柄震动强度无效，请在“按键”页重新选择".to_string());
    }
    if profile.keyboard.len() != INPUT_KEY_ACTIONS.len()
        || !INPUT_KEY_ACTIONS.iter().all(|action| profile.keyboard.contains_key(*action))
    {
        return Err("键鼠绑定表不完整，请在“按键”页恢复默认后重试".to_string());
    }
    let mut seen_tokens = std::collections::BTreeSet::new();
    for action in INPUT_KEY_ACTIONS {
        let slots = profile.keyboard.get(action).expect("checked above");
        if slots.len() > 2 {
            return Err(format!("键鼠动作 {action} 最多只能有两个绑定"));
        }
        for token in slots.iter().filter(|token| !token.is_empty()) {
            if !supported_input_token(token) {
                return Err(format!("键鼠动作 {action} 含不支持的按键：{token}"));
            }
            if !seen_tokens.insert(token.clone()) {
                return Err(format!("按键 {token} 被重复绑定，请在“按键”页重新设置"));
            }
        }
    }
    if profile.controller.len() != INPUT_PAD_ACTIONS.len()
        || !INPUT_PAD_ACTIONS.iter().all(|action| profile.controller.contains_key(*action))
    {
        return Err("手柄绑定表不完整，请在“按键”页恢复默认后重试".to_string());
    }
    let mut seen_controls = std::collections::BTreeSet::new();
    for action in INPUT_PAD_ACTIONS {
        let control = profile.controller.get(action).and_then(Option::as_deref);
        if let Some(control) = control {
            if !INPUT_PAD_CONTROLS.contains(&control) {
                return Err(format!("手柄动作 {action} 含不支持的按钮：{control}"));
            }
            if !seen_controls.insert(control) {
                return Err(format!("手柄按钮 {control} 被重复绑定，请在“按键”页重新设置"));
            }
        }
    }
    Ok(())
}

fn write_input_profile(path: &std::path::Path, profile: &InputProfile) -> Result<(), String> {
    use std::io::Write;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("无法创建按键配置目录：{error}"))?;
    }
    let mut output = String::from(
        "# ScarletFolio input profile v1\n# Generated by the launcher; edited in Settings > 按键.\n\n[keyboard]\n",
    );
    for action in INPUT_KEY_ACTIONS {
        let slots = profile.keyboard.get(action).expect("validated");
        let first = slots.first().map(String::as_str).unwrap_or("");
        let second = slots.get(1).map(String::as_str).unwrap_or("");
        output.push_str(&format!("{action}={first},{second}\n"));
    }
    output.push_str("\n[controller]\n");
    for action in INPUT_PAD_ACTIONS {
        let control = profile
            .controller
            .get(action)
            .and_then(Option::as_deref)
            .unwrap_or("none");
        output.push_str(&format!("{action}={control}\n"));
    }
    let strength = match profile.rumble_mode.as_str() {
        "off" => "0",
        "standard" => "100",
        _ => "200",
    };
    output.push_str(&format!("\n[rumble]\nstrength={strength}\n"));
    let mut file = fs::File::create(path).map_err(|error| format!("无法写入按键配置：{error}"))?;
    file.write_all(output.as_bytes())
        .map_err(|error| format!("无法写入按键配置：{error}"))
}

#[cfg(test)]
mod input_profile_tests {
    use super::*;

    fn complete_profile() -> InputProfile {
        let mut keyboard = std::collections::BTreeMap::new();
        for action in INPUT_KEY_ACTIONS {
            keyboard.insert(action.to_string(), Vec::new());
        }
        keyboard.insert("A".to_string(), vec!["Space".to_string(), "Enter".to_string()]);
        keyboard.insert("STICK_R".to_string(), vec!["Mouse3".to_string(), "KeyH".to_string()]);
        let mut controller = std::collections::BTreeMap::new();
        for action in INPUT_PAD_ACTIONS {
            controller.insert(action.to_string(), None);
        }
        controller.insert("A".to_string(), Some("east".to_string()));
        controller.insert("L".to_string(), Some("north".to_string()));
        InputProfile {
            keyboard,
            controller,
            rumble_mode: "boost".to_string(),
        }
    }

    #[test]
    fn writes_the_runtime_ini_and_rejects_conflicts() {
        let profile = complete_profile();
        validate_input_profile(&profile).expect("complete profile is valid");
        let path = std::env::temp_dir().join(format!("scarletfolio-input-{}.ini", std::process::id()));
        write_input_profile(&path, &profile).expect("profile writes");
        let text = fs::read_to_string(&path).expect("profile reads");
        assert!(text.contains("A=Space,Enter\n"));
        assert!(text.contains("STICK_R=Mouse3,KeyH\n"));
        assert!(text.contains("A=east\n"));
        assert!(text.contains("L=north\n"));
        assert!(text.contains("STICK_R=none\n"));
        assert!(text.contains("[rumble]\nstrength=200\n"));
        let _ = fs::remove_file(path);

        let mut conflict = profile;
        conflict
            .keyboard
            .insert("B".to_string(), vec!["Space".to_string()]);
        assert!(validate_input_profile(&conflict).unwrap_err().contains("重复绑定"));
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PrepareStatus {
    done: bool,
    phase: String,
    percent: u8,
    shaders: u32,
    pipelines_total: u32,
    pipelines_made: u32,
    programs_total: u32,
    programs_done: u32,
    files_total: u32,
    files_seen: u32,
    elapsed_ms: u64,
    running: bool,
    cache_dir: String,
    cache_bytes: u64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RuntimePrepareStatus {
    done: bool,
    phase: String,
    percent: u8,
    shaders: u32,
    pipelines_total: u32,
    pipelines_made: u32,
    programs_total: u32,
    programs_done: u32,
    files_total: u32,
    files_seen: u32,
    elapsed_ms: u64,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SetupMarker {
    version: u32,
    source_kind: String,
    source: String,
    source_bytes: u64,
    source_modified_ms: u64,
    keys: Option<String>,
    keys_bytes: u64,
    keys_modified_ms: u64,
    code_bytes: u64,
    code_modified_ms: u64,
    completed_at: String,
    runtime: String,
}

#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SetupDraft {
    source: String,
    source_kind: String,
    keys: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SetupStatus {
    complete: bool,
    needs_setup: bool,
    reason: String,
    source: String,
    source_kind: String,
    keys: String,
    running: bool,
    phase: String,
    percent: u8,
    blocks_done: u32,
    blocks_total: u32,
    elapsed_ms: u64,
    detail: String,
    code_bytes: u64,
    can_rebuild: bool,
}

fn find_project_root() -> PathBuf {
    if let Some(value) = env::var_os("SCARLET_ORIGINS_ROOT") {
        return PathBuf::from(value);
    }

    let mut starts = Vec::new();
    if let Ok(exe) = env::current_exe() {
        starts.push(exe);
    }
    if let Ok(cwd) = env::current_dir() {
        starts.push(cwd);
    }

    for start in starts {
        let directory = if start.is_file() {
            start.parent().map(Path::to_path_buf)
        } else {
            Some(start)
        };
        let Some(directory) = directory else {
            continue;
        };

        for ancestor in directory.ancestors().take(8) {
            if looks_like_project_root(ancestor) {
                return ancestor.to_path_buf();
            }
            if ancestor.file_name().is_some_and(|name| name == "launcher")
                && ancestor.parent().is_some_and(looks_like_project_root)
            {
                return ancestor.parent().unwrap().to_path_buf();
            }
            let pointer = ancestor.join("launcher-root.txt");
            if let Ok(contents) = fs::read_to_string(pointer) {
                let value = contents.trim().trim_matches('"');
                if !value.is_empty() {
                    return PathBuf::from(value);
                }
            }
        }
    }

    env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(Path::to_path_buf))
        .unwrap_or_else(|| PathBuf::from("."))
}

fn looks_like_project_root(path: &Path) -> bool {
    path.join("ScarletNX").exists()
        && path.join("ScarletNX").join("build-latest").join("scarletnx.exe").is_file()
}

fn save_directory() -> PathBuf {
    let base = env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."))
        .join("scarletnx")
        .join("save");

    if let Ok(users) = fs::read_dir(&base) {
        let mut found = Vec::new();
        for user in users.flatten() {
            let name = user.file_name();
            let name = name.to_string_lossy();
            if !name.starts_with("user.") || !user.path().is_dir() {
                continue;
            }
            let candidate = user.path().join(GAME_DIR);
            if candidate.is_dir() {
                found.push(candidate);
            }
        }
        found.sort();
        if let Some(path) = found.pop() {
            return path;
        }
    }

    base.join(DEFAULT_USER).join(GAME_DIR)
}

fn build_label(root: &Path) -> String {
    let git = root.join("ScarletNX").join(".git");
    let head = fs::read_to_string(git.join("HEAD")).unwrap_or_default();
    let head = head.trim();
    let commit = if let Some(reference) = head.strip_prefix("ref: ") {
        fs::read_to_string(git.join(reference))
            .ok()
            .map(|value| value.trim().chars().take(7).collect::<String>())
    } else if !head.is_empty() {
        Some(head.chars().take(7).collect())
    } else {
        None
    };

    format!("main {}", commit.unwrap_or_else(|| "0f24754".to_string()))
}

fn relative_display(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('/', "\\")
}

fn lock_child(slot: &Mutex<Option<Child>>) -> std::sync::MutexGuard<'_, Option<Child>> {
    slot.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn tracked_child_running(slot: &Mutex<Option<Child>>) -> bool {
    let mut child = lock_child(slot);
    let Some(process) = child.as_mut() else {
        return false;
    };
    match process.try_wait() {
        Ok(None) => true,
        Ok(Some(_)) | Err(_) => {
            *child = None;
            false
        }
    }
}

fn tracked_setup_running(slot: &Mutex<Option<SetupRun>>) -> bool {
    let mut run = slot.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    let Some(process) = run.as_mut() else {
        return false;
    };
    match process.child.try_wait() {
        Ok(None) => true,
        Ok(Some(_)) | Err(_) => false,
    }
}

fn process_exists(image_name: &str) -> bool {
    let mut command = Command::new("tasklist");
    command.args(["/FI", &format!("IMAGENAME eq {image_name}"), "/NH"]);
    hide_window(&mut command);
    let Ok(output) = command.output() else {
        return false;
    };
    String::from_utf8_lossy(&output.stdout)
        .to_ascii_lowercase()
        .contains(&image_name.to_ascii_lowercase())
}

fn hide_window(command: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(CREATE_NO_WINDOW);
    }
}

fn collect_slot_files(
    root: &Path,
    slot: &str,
    directory: &Path,
    output: &mut Vec<SaveFileInfo>,
) -> io::Result<()> {
    for entry in fs::read_dir(directory)? {
        let entry = entry?;
        let path = entry.path();
        let metadata = entry.metadata()?;
        if metadata.is_dir() {
            collect_slot_files(root, slot, &path, output)?;
        } else if metadata.is_file() {
            let modified = metadata
                .modified()
                .ok()
                .map(|time| DateTime::<Local>::from(time).format("%Y-%m-%d %H:%M").to_string())
                .unwrap_or_else(|| "未知时间".to_string());
            output.push(SaveFileInfo {
                slot: slot.to_string(),
                file: path
                    .strip_prefix(root)
                    .unwrap_or(&path)
                    .to_string_lossy()
                    .replace('\\', "/"),
                bytes: metadata.len(),
                modified,
            });
        }
    }
    Ok(())
}

fn copy_tree(source: &Path, target: &Path) -> io::Result<()> {
    fs::create_dir_all(target)?;
    for entry in fs::read_dir(source)? {
        let entry = entry?;
        let from = entry.path();
        let to = target.join(entry.file_name());
        let file_type = entry.file_type()?;
        if file_type.is_dir() {
            copy_tree(&from, &to)?;
        } else if file_type.is_file() {
            fs::copy(&from, &to)?;
        }
    }
    Ok(())
}

fn prepare_status_path(root: &Path) -> PathBuf {
    root.join("work").join("shader-prepare-status.json")
}

fn prepare_cache_dir(paths: &ProjectPaths) -> PathBuf {
    paths
        .main_data
        .join("recompiled")
        .join(GAME_DIR)
        .join("shader_cache")
}

fn directory_bytes(directory: &Path) -> u64 {
    let Ok(entries) = fs::read_dir(directory) else {
        return 0;
    };
    entries
        .flatten()
        .filter_map(|entry| entry.metadata().ok())
        .filter(|metadata| metadata.is_file())
        .map(|metadata| metadata.len())
        .sum()
}

fn read_prepare_status(path: &Path) -> Option<RuntimePrepareStatus> {
    let bytes = fs::read(path).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn setup_marker_path(root: &Path) -> PathBuf {
    root.join("work").join("first-setup.json")
}

fn setup_draft_path(root: &Path) -> PathBuf {
    root.join("work").join("first-setup-draft.json")
}

fn setup_build_log_path(root: &Path) -> PathBuf {
    root.join("work").join("first-setup-build.log")
}

fn compiled_game_dir(paths: &ProjectPaths) -> PathBuf {
    paths.main_data.join("recompiled").join(GAME_DIR)
}

fn compiled_code_path(paths: &ProjectPaths) -> PathBuf {
    compiled_game_dir(paths).join(format!("{GAME_DIR}_code.dll"))
}

fn compiled_wrapper_path(paths: &ProjectPaths) -> PathBuf {
    compiled_game_dir(paths).join(format!("{GAME_DIR}.exe"))
}

/// The entry-point CPU hooks alone cannot reach three wide-screen assignments
/// inside game functions. The shipped IPSwitch text redirects those sites to
/// the module's bare-RET dispatcher; it is installed as game data at runtime,
/// not bundled as game-derived compiled output.
fn install_origins_wide_patch(paths: &ProjectPaths) -> Result<bool, String> {
    let source = paths.root.join("hook-modules").join("origins_wide.pchtxt");
    if !source.is_file() {
        return Ok(false);
    }
    let target = compiled_game_dir(paths)
        .join(format!("{GAME_DIR}_data"))
        .join("mods")
        .join("origins_wide")
        .join("exefs")
        .join("origins_wide.pchtxt");
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("无法创建宽屏补丁目录：{error}"))?;
    }
    fs::copy(&source, &target).map_err(|error| format!("无法安装宽屏补丁：{error}"))?;
    Ok(true)
}

fn modified_ms(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .min(u128::from(u64::MAX)) as u64
}

fn path_stamp(path: &Path) -> Result<(u64, u64), String> {
    let metadata = fs::metadata(path).map_err(|error| format!("无法读取 {}：{error}", path.display()))?;
    let modified = metadata.modified().map(modified_ms).unwrap_or(0);
    Ok((metadata.len(), modified))
}

fn source_kind(path: &Path) -> Result<&'static str, String> {
    let metadata = fs::metadata(path).map_err(|error| format!("找不到所选游戏文件：{error}"))?;
    if metadata.is_dir() {
        return Ok("directory");
    }
    let extension = path
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if ["xci", "nsp", "xcz", "nsz", "dxci", "dnsp", "nro"].contains(&extension.as_str()) {
        Ok("file")
    } else {
        Err("请选择 .xci / .nsp / .xcz / .nsz / .dxci / .dnsp / .nro 游戏文件，或已解包的游戏目录".to_string())
    }
}

fn write_json_file<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("无法创建目录：{error}"))?;
    }
    let bytes = serde_json::to_vec_pretty(value).map_err(|error| format!("无法生成状态文件：{error}"))?;
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, bytes).map_err(|error| format!("无法写入状态文件：{error}"))?;
    let _ = fs::remove_file(path);
    fs::rename(&temp, path).map_err(|error| format!("无法更新状态文件：{error}"))
}

fn validate_compiled_output(paths: &ProjectPaths) -> Result<(u64, u64), String> {
    let code = compiled_code_path(paths);
    let wrapper = compiled_wrapper_path(paths);
    let code_bytes = fs::metadata(&code)
        .map_err(|_| "还没有找到编译后的游戏代码，需要完成首次编译".to_string())?
        .len();
    if code_bytes < 16 * 1024 * 1024 {
        return Err("编译后的游戏代码文件过小，可能已损坏".to_string());
    }
    let mut header = [0u8; 2];
    let mut file = fs::File::open(&code).map_err(|error| format!("无法读取编译产物：{error}"))?;
    io::Read::read_exact(&mut file, &mut header).map_err(|error| format!("无法读取编译产物：{error}"))?;
    if &header != b"MZ" {
        return Err("编译后的游戏代码不是有效的 Windows 模块".to_string());
    }
    if !wrapper.is_file() || fs::metadata(&wrapper).map(|meta| meta.len()).unwrap_or(0) < 8 * 1024 * 1024 {
        return Err("游戏启动壳缺失或损坏".to_string());
    }
    let modified = fs::metadata(&code).ok().and_then(|meta| meta.modified().ok()).map(modified_ms).unwrap_or(0);
    Ok((code_bytes, modified))
}

fn validate_marker(paths: &ProjectPaths, marker: &SetupMarker) -> Result<(), String> {
    if marker.version != SETUP_MARKER_VERSION {
        return Err("首次编译记录来自旧版本，需要重新装订一次以接入宽屏与 60 帧 hook".to_string());
    }
    let source = PathBuf::from(&marker.source);
    if !source.exists() {
        return Err("原来的游戏文件已移动或删除，需要重新选择".to_string());
    }
    let kind = source_kind(&source)?;
    if kind != marker.source_kind {
        return Err("原来的游戏文件类型已变化，需要重新选择".to_string());
    }
    if kind == "directory"
        && !source.join("exefs").join("main").is_file()
        && !source.join("main").is_file()
    {
        return Err("原来的游戏目录内容不完整，需要重新选择或重新编译".to_string());
    }
    if kind == "file" {
        let (bytes, modified) = path_stamp(&source)?;
        if bytes != marker.source_bytes || modified != marker.source_modified_ms {
            return Err("游戏文件已变化，需要重新编译".to_string());
        }
    }
    if let Some(keys) = marker.keys.as_deref() {
        let keys = PathBuf::from(keys);
        let (bytes, modified) = path_stamp(&keys).map_err(|_| "原密钥文件已移动或删除，需要重新选择".to_string())?;
        if bytes != marker.keys_bytes || modified != marker.keys_modified_ms {
            return Err("密钥文件已变化，需要重新检查".to_string());
        }
    }
    let (code_bytes, code_modified) = validate_compiled_output(paths)?;
    if code_bytes != marker.code_bytes || code_modified != marker.code_modified_ms {
        return Err("编译产物大小或时间不一致，可能已损坏，需要重新编译".to_string());
    }
    Ok(())
}

fn current_marker(paths: &ProjectPaths, create_legacy: bool) -> Result<SetupMarker, String> {
    let _ = create_legacy;
    let path = setup_marker_path(&paths.root);
    if let Ok(bytes) = fs::read(&path) {
        let marker = serde_json::from_slice::<SetupMarker>(&bytes)
            .map_err(|error| format!("首次配置记录损坏：{error}"))?;
        validate_marker(paths, &marker)?;
        return Ok(marker);
    }
    Err("这个项目还没有在新版启动器中完成首次游戏编译".to_string())
}

fn setup_complete(paths: &ProjectPaths) -> bool {
    current_marker(paths, false).is_ok()
}

fn setup_draft(paths: &ProjectPaths) -> SetupDraft {
    fs::read(setup_draft_path(&paths.root))
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn setup_marker_source(paths: &ProjectPaths) -> SetupDraft {
    fs::read(setup_marker_path(&paths.root))
        .ok()
        .and_then(|bytes| serde_json::from_slice::<SetupMarker>(&bytes).ok())
        .map(|marker| SetupDraft {
            source: marker.source,
            source_kind: marker.source_kind,
            keys: marker.keys,
        })
        .unwrap_or_default()
}

fn parse_setup_progress(text: &str) -> (u32, u32, String) {
    let mut done = 0u32;
    let mut total = 0u32;
    let mut last = String::new();
    for line in text.lines().rev().take(80) {
        let trimmed = line.trim();
        if !trimmed.is_empty() {
            if last.is_empty() {
                last = trimmed.chars().take(180).collect();
            }
            if let Some(at) = trimmed.find("compiled block ") {
                let rest = &trimmed[at + "compiled block ".len()..];
                if let Some(slash) = rest.find('/') {
                    let current = rest[..slash].trim().parse::<u32>().ok();
                    let after = &rest[slash + 1..];
                    let count = after
                        .chars()
                        .take_while(|ch| ch.is_ascii_digit())
                        .collect::<String>()
                        .parse::<u32>()
                        .ok();
                    if let (Some(current), Some(count)) = (current, count) {
                        done = current;
                        total = count;
                        break;
                    }
                }
            }
        }
    }
    (done, total, last)
}

#[tauri::command]
fn get_system_languages() -> Vec<String> {
    #[cfg(windows)]
    {
        use windows::core::PWSTR;
        use windows::Win32::Globalization::{
            GetUserDefaultLocaleName, GetUserPreferredUILanguages, MUI_LANGUAGE_NAME,
        };

        unsafe {
            let mut count = 0u32;
            let mut length = 0u32;
            if GetUserPreferredUILanguages(MUI_LANGUAGE_NAME, &mut count, None, &mut length)
                .is_ok()
                && length > 0
            {
                let mut buffer = vec![0u16; length as usize];
                let mut actual = length;
                if GetUserPreferredUILanguages(
                    MUI_LANGUAGE_NAME,
                    &mut count,
                    Some(PWSTR(buffer.as_mut_ptr())),
                    &mut actual,
                )
                .is_ok()
                {
                    let languages: Vec<String> = buffer
                        .split(|unit| *unit == 0)
                        .take_while(|part| !part.is_empty())
                        .map(String::from_utf16_lossy)
                        .collect();
                    if !languages.is_empty() {
                        return languages;
                    }
                }
            }

            // Fallback for unusually restricted MUI configurations.
            let mut fallback = [0u16; 85];
            let actual = GetUserDefaultLocaleName(&mut fallback);
            if actual > 1 {
                return vec![String::from_utf16_lossy(
                    &fallback[..(actual as usize - 1).min(fallback.len())],
                )];
            }
        }
    }
    Vec::new()
}

#[tauri::command]
fn get_status(state: State<'_, LauncherState>) -> LauncherStatus {
    let paths = ProjectPaths::discover();
    let runtime_exists = paths.main_runtime.is_file();
    let dump_exists = setup_complete(&paths);
    let bridge_exists = paths.bridge.is_file();
    let preparing = tracked_child_running(&state.prepare);
    let setting_up = tracked_setup_running(&state.setup);
    let game_running =
        tracked_child_running(&state.game) || (!preparing && !setting_up && process_exists("scarletnx.exe"));

    LauncherStatus {
        root: paths.root.to_string_lossy().to_string(),
        ready: runtime_exists && paths.main_data.is_dir() && dump_exists,
        runtime: relative_display(&paths.root, &paths.main_runtime),
        dump_path: relative_display(&paths.root, &paths.dump),
        runtime_exists,
        dump_exists,
        bridge_exists,
        game_running,
        build: build_label(&paths.root),
        gpu: "Vulkan · 桌面 GPU".to_string(),
    }
}

#[tauri::command]
fn list_saves() -> SaveSnapshot {
    let directory = save_directory();
    let mut files = Vec::new();
    for slot in ["0", "1"] {
        let slot_directory = directory.join(slot);
        if slot_directory.is_dir() {
            let _ = collect_slot_files(&slot_directory, slot, &slot_directory, &mut files);
        }
    }
    files.sort_by(|left, right| {
        left.slot
            .cmp(&right.slot)
            .then_with(|| left.file.cmp(&right.file))
    });

    SaveSnapshot {
        path: directory.to_string_lossy().to_string(),
        files,
    }
}

#[tauri::command]
fn backup_save() -> Result<String, String> {
    let paths = ProjectPaths::discover();
    let source = save_directory();
    if !source.is_dir() {
        return Err(format!("未找到存档目录：{}", source.display()));
    }

    fs::create_dir_all(&paths.backups)
        .map_err(|error| format!("无法创建备份目录：{error}"))?;
    let stamp = Local::now().format("%Y%m%d-%H%M%S").to_string();
    let mut target = paths.backups.join(&stamp);
    let mut suffix = 2;
    while target.exists() {
        target = paths.backups.join(format!("{stamp}-{suffix}"));
        suffix += 1;
    }

    copy_tree(&source, &target).map_err(|error| format!("复制存档失败：{error}"))?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
fn open_folder(path: String) -> Result<(), String> {
    let target = PathBuf::from(path);
    if !target.exists() {
        return Err(format!("目录不存在：{}", target.display()));
    }
    let directory = if target.is_dir() {
        target
    } else {
        target
            .parent()
            .map(Path::to_path_buf)
            .ok_or_else(|| "无法确定父目录".to_string())?
    };

    #[cfg(windows)]
    let spawned = Command::new("explorer.exe").arg(&directory).spawn();
    #[cfg(target_os = "macos")]
    let spawned = Command::new("open").arg(&directory).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let spawned = Command::new("xdg-open").arg(&directory).spawn();

    spawned
        .map(|_| ())
        .map_err(|error| format!("无法打开目录：{error}"))
}

#[tauri::command]
fn get_prepare_status(state: State<'_, LauncherState>) -> PrepareStatus {
    let paths = ProjectPaths::discover();
    let status_path = prepare_status_path(&paths.root);
    let running = tracked_child_running(&state.prepare);
    let cache_dir = prepare_cache_dir(&paths);
    let runtime = read_prepare_status(&status_path);
    let fallback_phase = if running {
        "starting"
    } else if runtime.is_some() {
        "interrupted"
    } else {
        "idle"
    };

    if let Some(status) = runtime {
        return PrepareStatus {
            done: status.done && !running,
            phase: if running {
                status.phase
            } else if status.done {
                "ready".to_string()
            } else {
                fallback_phase.to_string()
            },
            percent: if !running && !status.done {
                status.percent
            } else {
                status.percent
            },
            shaders: status.shaders,
            pipelines_total: status.pipelines_total,
            pipelines_made: status.pipelines_made,
            programs_total: status.programs_total,
            programs_done: status.programs_done,
            files_total: status.files_total,
            files_seen: status.files_seen,
            elapsed_ms: status.elapsed_ms,
            running,
            cache_dir: cache_dir.to_string_lossy().to_string(),
            cache_bytes: directory_bytes(&cache_dir),
        };
    }

    PrepareStatus {
        done: false,
        phase: fallback_phase.to_string(),
        percent: 0,
        shaders: 0,
        pipelines_total: 0,
        pipelines_made: 0,
        programs_total: 0,
        programs_done: 0,
        files_total: 0,
        files_seen: 0,
        elapsed_ms: 0,
        running,
        cache_dir: cache_dir.to_string_lossy().to_string(),
        cache_bytes: directory_bytes(&cache_dir),
    }
}

#[tauri::command]
fn start_shader_prepare(
    profile: LaunchProfile,
    state: State<'_, LauncherState>,
) -> Result<String, String> {
    if tracked_child_running(&state.prepare) {
        return Err("Shader 准备已经在进行".to_string());
    }
    if tracked_child_running(&state.game) || process_exists("scarletnx.exe") {
        return Err("请先关闭正在运行的游戏或准备进程".to_string());
    }

    let paths = ProjectPaths::discover();
    if !paths.main_runtime.is_file() {
        return Err(format!("ScarletNX 可执行文件不存在：{}", paths.main_runtime.display()));
    }
    if !paths.main_data.is_dir() {
        return Err("ScarletNX 运行数据目录不存在，无法准备 Shader".to_string());
    }
    let marker = current_marker(&paths, false)
        .map_err(|reason| format!("请先完成首次装订再准备 Shader：{reason}"))?;
    let game_input = PathBuf::from(marker.source);
    if !game_input.exists() {
        return Err(format!(
            "首次装订记录的游戏数据已不存在：{}",
            game_input.display()
        ));
    }
    install_origins_wide_patch(&paths)?;

    let status_path = prepare_status_path(&paths.root);
    let _ = fs::remove_file(&status_path);
    fs::create_dir_all(paths.root.join("work"))
        .map_err(|error| format!("无法创建日志目录：{error}"))?;
    let diagnostic_log = fs::File::create(
        paths.root.join("work").join("scarletnx-prepare.log"),
    )
        .map_err(|error| format!("无法创建准备日志：{error}"))?;
    let diagnostic_error = diagnostic_log
        .try_clone()
        .map_err(|error| format!("无法复制准备日志句柄：{error}"))?;

    let mut command = Command::new(&paths.main_runtime);
    command
        .current_dir(&paths.root)
        .env("SCARLET_ORIGINS_PREPARE_STATUS", &status_path)
        .arg("--data")
        .arg(&paths.main_data)
        .arg("--log=1")
        .arg("--headless")
        .arg("--vk-ext-shader-object=off")
        .arg("--prepare-shaders=2")
        .arg(format!("--async-pipelines={}", u8::from(profile.async_pipelines)))
        .arg(format!("--astc-textures={}", profile.astc_textures))
        .arg(format!("--resolution={}", profile.resolution))
        .arg(format!("--frame-rate={}", if profile.frame_rate == "60" { 2 } else { 1 }))
        .arg(&game_input)
        .stdin(Stdio::null())
        .stdout(Stdio::from(diagnostic_log))
        .stderr(Stdio::from(diagnostic_error));
    let hook_modules = paths.root.join("hook-modules");
    if hook_modules.is_dir() {
        command.arg(format!(
            "--hook-modules-dir={}",
            hook_modules.to_string_lossy()
        ));
    }
    hide_window(&mut command);

    let process = command
        .spawn()
        .map_err(|error| format!("Shader 准备启动失败：{error}"))?;
    *lock_child(&state.prepare) = Some(process);
    Ok("正在拉开书页，准备本机 Shader 缓存".to_string())
}

#[tauri::command]
fn cancel_shader_prepare(state: State<'_, LauncherState>) -> Result<String, String> {
    let mut slot = lock_child(&state.prepare);
    if let Some(mut process) = slot.take() {
        let _ = process.kill();
        let _ = process.wait();
        Ok("已停止准备，已完成的部分仍保留在缓存中".to_string())
    } else {
        Ok("当前没有正在进行的准备".to_string())
    }
}

#[tauri::command]
fn pick_setup_path(
    kind: String,
    language: Option<String>,
    window: tauri::WebviewWindow,
) -> Result<String, String> {
    use windows::core::{w, HSTRING};
    use windows::Win32::Foundation::RPC_E_CHANGED_MODE;
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize,
        CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE,
    };
    use windows::Win32::UI::Shell::{
        Common::COMDLG_FILTERSPEC, FileOpenDialog, IFileOpenDialog, FOS_FILEMUSTEXIST,
        FOS_FORCEFILESYSTEM, FOS_PATHMUSTEXIST, FOS_PICKFOLDERS, SIGDN_FILESYSPATH,
    };

    let english = language.as_deref() == Some("en");
    let (title, folder) = match (kind.as_str(), english) {
        ("game-file", true) => ("Choose a Bayonetta Origins game file", false),
        ("game-folder", true) => ("Choose an unpacked game folder (with exefs / romfs)", true),
        ("keys-file", true) => ("Choose prod.keys (optional)", false),
        ("game-file", false) => ("选择《魔女起源》游戏文件", false),
        ("game-folder", false) => ("选择已经解包的游戏目录（包含 exefs / romfs）", true),
        ("keys-file", false) => ("选择 prod.keys（可稍后再选）", false),
        _ => return Err("未知的文件选择类型".to_string()),
    };

    struct ComGuard(bool);
    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.0 {
                unsafe { CoUninitialize() };
            }
        }
    }

    // Use the Windows IFileOpenDialog COM API directly. The old implementation
    // launched hidden PowerShell; that flashed a console and was blocked by
    // endpoint protection as a suspicious hidden interpreter.
    unsafe {
        let initialized = CoInitializeEx(
            None,
            COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE,
        );
        if initialized.is_err() && initialized != RPC_E_CHANGED_MODE {
            return Err(format!("无法初始化 Windows 文件选择器：{initialized:?}"));
        }
        let _com_guard = ComGuard(initialized.is_ok());

        let dialog: IFileOpenDialog =
            CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)
                .map_err(|error| format!("无法创建 Windows 文件选择器：{error}"))?;
        dialog
            .SetTitle(&HSTRING::from(title))
            .map_err(|error| format!("无法设置文件选择器标题：{error}"))?;

        let mut options = FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST | FOS_PATHMUSTEXIST;
        if folder {
            options |= FOS_PICKFOLDERS;
        } else if kind == "game-file" {
            let filters = if english {
                [
                    COMDLG_FILTERSPEC {
                        pszName: w!("Switch game files (*.xci;*.nsp;*.xcz;*.nsz;*.dxci;*.dnsp;*.nro)"),
                        pszSpec: w!("*.xci;*.nsp;*.xcz;*.nsz;*.dxci;*.dnsp;*.nro"),
                    },
                    COMDLG_FILTERSPEC {
                        pszName: w!("All files (*.*)"),
                        pszSpec: w!("*.*"),
                    },
                ]
            } else {
                [
                    COMDLG_FILTERSPEC {
                        pszName: w!("Switch 游戏文件 (*.xci;*.nsp;*.xcz;*.nsz;*.dxci;*.dnsp;*.nro)"),
                        pszSpec: w!("*.xci;*.nsp;*.xcz;*.nsz;*.dxci;*.dnsp;*.nro"),
                    },
                    COMDLG_FILTERSPEC {
                        pszName: w!("所有文件 (*.*)"),
                        pszSpec: w!("*.*"),
                    },
                ]
            };
            dialog
                .SetFileTypes(&filters)
                .map_err(|error| format!("无法设置游戏文件筛选器：{error}"))?;
        } else {
            let filters = if english {
                [
                    COMDLG_FILTERSPEC {
                        pszName: w!("Switch keys (*.keys)"),
                        pszSpec: w!("*.keys"),
                    },
                    COMDLG_FILTERSPEC {
                        pszName: w!("All files (*.*)"),
                        pszSpec: w!("*.*"),
                    },
                ]
            } else {
                [
                    COMDLG_FILTERSPEC {
                        pszName: w!("Switch 密钥 (*.keys)"),
                        pszSpec: w!("*.keys"),
                    },
                    COMDLG_FILTERSPEC {
                        pszName: w!("所有文件 (*.*)"),
                        pszSpec: w!("*.*"),
                    },
                ]
            };
            dialog
                .SetFileTypes(&filters)
                .map_err(|error| format!("无法设置密钥文件筛选器：{error}"))?;
        }
        dialog
            .SetOptions(options)
            .map_err(|error| format!("无法设置文件选择器选项：{error}"))?;

        let owner = window.hwnd().ok();
        if let Err(error) = dialog.Show(owner) {
            // HRESULT_FROM_WIN32(ERROR_CANCELLED): the user closed the picker.
            if error.code().0 == 0x800704C7u32 as i32 {
                return Ok(String::new());
            }
            return Err(format!("文件选择失败：{error}"));
        }
        let item = dialog
            .GetResult()
            .map_err(|error| format!("无法读取所选项目：{error}"))?;
        let path = item
            .GetDisplayName(SIGDN_FILESYSPATH)
            .map_err(|error| format!("无法读取所选路径：{error}"))?;
        let converted = path.to_string();
        CoTaskMemFree(Some(path.0 as *const _));
        converted.map_err(|error| format!("所选路径不是有效的 Unicode：{error}"))
    }
}

fn setup_waiting_status(paths: &ProjectPaths, reason: String) -> SetupStatus {
    let mut draft = setup_draft(paths);
    if draft.source.is_empty() {
        draft = setup_marker_source(paths);
    }
    let can_rebuild = !draft.source.is_empty()
        && PathBuf::from(&draft.source).exists()
        && source_kind(Path::new(&draft.source)).is_ok();
    let code_bytes = fs::metadata(compiled_code_path(paths)).map(|meta| meta.len()).unwrap_or(0);
    SetupStatus {
        complete: false,
        needs_setup: true,
        reason,
        source: draft.source,
        source_kind: draft.source_kind,
        keys: draft.keys.unwrap_or_default(),
        running: false,
        phase: "welcome".to_string(),
        percent: 0,
        blocks_done: 0,
        blocks_total: 0,
        elapsed_ms: 0,
        detail: String::new(),
        code_bytes,
        can_rebuild,
    }
}

fn setup_complete_status(marker: SetupMarker, code_bytes: u64, elapsed_ms: u64) -> SetupStatus {
    SetupStatus {
        complete: true,
        needs_setup: false,
        reason: String::new(),
        source: marker.source,
        source_kind: marker.source_kind,
        keys: marker.keys.unwrap_or_default(),
        running: false,
        phase: "ready".to_string(),
        percent: 100,
        blocks_done: 0,
        blocks_total: 0,
        elapsed_ms,
        detail: "这本书已经在本机装订完成，以后会直接跳过首次引导。".to_string(),
        code_bytes,
        can_rebuild: false,
    }
}

#[tauri::command]
fn get_setup_status(state: State<'_, LauncherState>) -> SetupStatus {
    let paths = ProjectPaths::discover();
    let mut slot = lock_child_setup(&state);
    if let Some(run) = slot.as_mut() {
        match run.child.try_wait() {
            Ok(None) => {
                let log = fs::read_to_string(&run.log_path).unwrap_or_default();
                let (done, total, last) = parse_setup_progress(&log);
                let elapsed = run.started.elapsed().as_millis().min(u128::from(u64::MAX)) as u64;
                let phase = if total > 0 {
                    "compiling"
                } else if last.to_ascii_lowercase().contains("extract") {
                    "extracting"
                } else if last.contains("functions,") || last.to_ascii_lowercase().contains("aot") {
                    "analysing"
                } else {
                    "starting"
                };
                let percent = if total > 0 {
                    (12u32 + (done.min(total) * 82 / total)) as u8
                } else if phase == "analysing" {
                    7
                } else if phase == "extracting" {
                    5
                } else {
                    2
                };
                let detail = if total > 0 {
                    format!("正在编译游戏代码：第 {done} / {total} 段")
                } else if !last.is_empty() {
                    last
                } else {
                    "正在唤醒 ScarletNX 编译器…".to_string()
                };
                return SetupStatus {
                    complete: false,
                    needs_setup: true,
                    reason: if run.started.elapsed().as_secs() < 2 {
                        "首次使用：正在准备编译环境".to_string()
                    } else {
                        "正在完成本机首次编译".to_string()
                    },
                    source: run.source.clone(),
                    source_kind: run.source_kind.clone(),
                    keys: run.keys.clone().unwrap_or_default(),
                    running: true,
                    phase: phase.to_string(),
                    percent,
                    blocks_done: done,
                    blocks_total: total,
                    elapsed_ms: elapsed,
                    detail,
                    code_bytes: 0,
                    can_rebuild: false,
                };
            }
            Ok(Some(exit)) => {
                let run = slot.take().unwrap();
                let elapsed_ms = run.started.elapsed().as_millis().min(u128::from(u64::MAX)) as u64;
                if !exit.success() {
                    return setup_waiting_status(
                        &paths,
                        format!("编译没有完成（退出码 {}）。可以查看日志后重试。", exit.code().unwrap_or(-1)),
                    );
                }
                let (code_bytes, code_modified) = match validate_compiled_output(&paths) {
                    Ok(value) => value,
                    Err(error) => return setup_waiting_status(&paths, error),
                };
                if let Err(error) = install_origins_wide_patch(&paths) {
                    return setup_waiting_status(&paths, error);
                }
                let source = PathBuf::from(&run.source);
                let size = fs::metadata(&source).map(|meta| meta.len()).unwrap_or(0);
                let modified = fs::metadata(&source)
                    .ok()
                    .and_then(|meta| meta.modified().ok())
                    .map(modified_ms)
                    .unwrap_or(0);
                let keys_stamp = run.keys.as_deref().and_then(|value| path_stamp(Path::new(value)).ok());
                let marker = SetupMarker {
                    version: SETUP_MARKER_VERSION,
                    source_kind: run.source_kind,
                    source: run.source,
                    source_bytes: if size > 0 { size } else { 0 },
                    source_modified_ms: modified,
                    keys: run.keys,
                    keys_bytes: keys_stamp.map(|value| value.0).unwrap_or(0),
                    keys_modified_ms: keys_stamp.map(|value| value.1).unwrap_or(0),
                    code_bytes,
                    code_modified_ms: code_modified,
                    completed_at: Local::now().format("%Y-%m-%d %H:%M:%S").to_string(),
                    runtime: "main".to_string(),
                };
                if let Err(error) = write_json_file(&setup_marker_path(&paths.root), &marker) {
                    return setup_waiting_status(&paths, error);
                }
                let _ = fs::remove_file(setup_draft_path(&paths.root));
                return setup_complete_status(marker, code_bytes, elapsed_ms);
            }
            Err(error) => {
                slot.take();
                return setup_waiting_status(&paths, format!("无法读取编译进程状态：{error}"));
            }
        }
    }
    drop(slot);
    match current_marker(&paths, true) {
        Ok(marker) => {
            if let Err(error) = install_origins_wide_patch(&paths) {
                return setup_waiting_status(&paths, error);
            }
            let code_bytes = fs::metadata(compiled_code_path(&paths)).map(|meta| meta.len()).unwrap_or(0);
            setup_complete_status(marker, code_bytes, 0)
        }
        Err(reason) => setup_waiting_status(&paths, reason),
    }
}

fn lock_child_setup<'a>(
    state: &'a State<'_, LauncherState>,
) -> std::sync::MutexGuard<'a, Option<SetupRun>> {
    state.setup.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[tauri::command]
fn start_setup_build(
    source: String,
    keys: String,
    state: State<'_, LauncherState>,
) -> Result<String, String> {
    if lock_child_setup(&state).is_some() {
        return Err("首次编译已经在进行".to_string());
    }
    if tracked_child_running(&state.game)
        || tracked_child_running(&state.prepare)
        || (!lock_child_setup(&state).is_some() && process_exists("scarletnx.exe"))
    {
        return Err("请先关闭正在运行的游戏、准备或编译进程".to_string());
    }
    let paths = ProjectPaths::discover();
    if !paths.main_runtime.is_file() {
        return Err(format!("ScarletNX 可执行文件不存在：{}", paths.main_runtime.display()));
    }
    let source_path = PathBuf::from(source.trim());
    let kind = source_kind(&source_path)?;
    let keys_path = if keys.trim().is_empty() {
        None
    } else {
        let path = PathBuf::from(keys.trim());
        if !path.is_file() {
            return Err("所选密钥文件不存在".to_string());
        }
        Some(path)
    };
    fs::create_dir_all(paths.root.join("work"))
        .map_err(|error| format!("无法创建首次引导目录：{error}"))?;
    let draft = SetupDraft {
        source: source_path.to_string_lossy().to_string(),
        source_kind: kind.to_string(),
        keys: keys_path.as_ref().map(|path| path.to_string_lossy().to_string()),
    };
    write_json_file(&setup_draft_path(&paths.root), &draft)?;
    let log_path = setup_build_log_path(&paths.root);
    let log = fs::File::create(&log_path).map_err(|error| format!("无法创建编译日志：{error}"))?;
    let error_log = log.try_clone().map_err(|error| format!("无法复制编译日志句柄：{error}"))?;

    let mut command = Command::new(&paths.main_runtime);
    command
        .current_dir(&paths.root)
        .arg("-r")
        .arg(&source_path)
        .arg("--data")
        .arg(&paths.main_data)
        .arg("--outdir")
        .arg(paths.main_data.join("recompiled"))
        .arg("--jobs")
        .arg("0")
        .stdin(Stdio::null())
        .stdout(Stdio::from(log))
        .stderr(Stdio::from(error_log));
    if let Some(keys_path) = &keys_path {
        command.arg("--keys").arg(keys_path);
    }
    // Hook modules must be present during AOT compilation: the recompiler
    // records dispatch slots only when it can route the module's build ID and
    // offsets. A DLL loaded later cannot patch code compiled without routes.
    let hook_modules = paths.root.join("hook-modules");
    if hook_modules.is_dir() {
        command.arg(format!(
            "--hook-modules-dir={}",
            hook_modules.to_string_lossy()
        ));
    }
    hide_window(&mut command);
    let child = command
        .spawn()
        .map_err(|error| format!("无法启动游戏编译：{error}"))?;
    *lock_child_setup(&state) = Some(SetupRun {
        child,
        source: draft.source,
        source_kind: draft.source_kind,
        keys: draft.keys,
        started: Instant::now(),
        log_path,
    });
    Ok("已经翻开编译之书，请保持窗口打开".to_string())
}

#[tauri::command]
fn cancel_setup_build(state: State<'_, LauncherState>) -> Result<String, String> {
    let mut slot = lock_child_setup(&state);
    if let Some(mut run) = slot.take() {
        let _ = run.child.kill();
        let _ = run.child.wait();
        Ok("已停止编译。下次打开仍会回到首次引导，并可继续使用刚才的文件。".to_string())
    } else {
        Ok("当前没有正在进行的首次编译".to_string())
    }
}

#[tauri::command]
fn launch_game(
    profile: LaunchProfile,
    state: State<'_, LauncherState>,
) -> Result<String, String> {
    if !["main", "nightly"].contains(&profile.runtime.as_str()) {
        return Err("未知的 ScarletNX 运行时".to_string());
    }
    if profile.astc_textures > 2 {
        return Err("ASTC 转码模式超出范围".to_string());
    }
    if !["windowed", "fullscreen"].contains(&profile.display_mode.as_str()) {
        return Err("显示模式无效".to_string());
    }
    if profile.frame_pacing > 2 {
        return Err("帧节奏超出范围".to_string());
    }
    if !["30", "60"].contains(&profile.frame_rate.as_str()) {
        return Err("游戏帧率无效".to_string());
    }
    if !["window", "16:9"].contains(&profile.aspect_mode.as_str()) {
        return Err("画面比例模式无效".to_string());
    }
    if !["xbox", "keyboard", "switch"].contains(&profile.prompt_layout.as_str()) {
        return Err("按键提示布局无效".to_string());
    }
    validate_input_profile(&profile.input_profile)?;
    let allowed_resolutions = [0.4, 0.5, 0.6, 0.75, 0.8, 1.0, 1.2, 1.6, 2.0, 2.4, 3.0];
    if !allowed_resolutions
        .iter()
        .any(|value| (profile.resolution - value).abs() < 0.001)
    {
        return Err("渲染倍数超出范围".to_string());
    }
    let (window_width, window_height) = match profile.window_size.as_str() {
        "1280x720" => (1280u32, 720u32),
        "1600x900" => (1600, 900),
        "1920x1080" => (1920, 1080),
        "2560x1440" => (2560, 1440),
        "3840x2160" => (3840, 2160),
        "2560x1080" => (2560, 1080),
        "3440x1440" => (3440, 1440),
        "3840x1080" => (3840, 1080),
        _ => return Err("窗口分辨率无效".to_string()),
    };
    let display_aspect = if profile.aspect_mode == "window" {
        f64::from(window_width) / f64::from(window_height)
    } else {
        0.0
    };
    if tracked_child_running(&state.game) || process_exists("scarletnx.exe") {
        return Err("ScarletNX 已经在运行".to_string());
    }

    let paths = ProjectPaths::discover();
    let game_input = current_marker(&paths, true)
        .map(|marker| PathBuf::from(marker.source))
        .map_err(|reason| format!("请先完成首次引导：{reason}"))?;
    if profile.runtime == "main" {
        install_origins_wide_patch(&paths)?;
    }
    let (runtime, data) = if profile.runtime == "nightly" {
        (&paths.nightly_runtime, &paths.nightly_data)
    } else {
        (&paths.main_runtime, &paths.main_data)
    };

    if !runtime.is_file() {
        return Err(format!("ScarletNX 可执行文件不存在：{}", runtime.display()));
    }
    if !data.is_dir() {
        return Err(format!("ScarletNX 数据目录不存在：{}", data.display()));
    }
    if !game_input.exists() {
        return Err(format!("首次引导记录的游戏文件已不存在：{}", game_input.display()));
    }
    let input_profile_path = paths.root.join("work").join("input-profile.ini");
    write_input_profile(&input_profile_path, &profile.input_profile)?;

    let mut bridge_ready = false;
    // The maintained main runtime consumes the custom profile itself. Only the
    // official nightly fallback still needs the legacy keyboard/mouse bridge.
    if profile.runtime == "nightly" && paths.bridge.is_file() {
        let bridge_already_running = tracked_child_running(&state.bridge)
            || process_exists("SnxInputBridge.exe");
        if bridge_already_running {
            bridge_ready = true;
        } else {
            let mut bridge_command = Command::new(&paths.bridge);
            bridge_command
                .arg("--log")
                .arg(paths.root.join("work").join("input-bridge.log"))
                .arg("--trace")
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null());
            hide_window(&mut bridge_command);
            let bridge = bridge_command
                .spawn()
                .map_err(|error| format!("键鼠桥启动失败：{error}"))?;
            *lock_child(&state.bridge) = Some(bridge);
            bridge_ready = true;
        }
    }

    let mut command = Command::new(runtime);
    let diagnostic_log = fs::File::create(
        paths.root.join("work").join("scarletnx-launcher.log"),
    )
        .map_err(|error| format!("无法创建 ScarletNX 启动日志：{error}"))?;
    let diagnostic_error = diagnostic_log
        .try_clone()
        .map_err(|error| format!("无法复制 ScarletNX 启动日志句柄：{error}"))?;
    command
        .current_dir(&paths.root)
        .arg("--data")
        .arg(data)
        .arg("--log=1")
        .arg("--vk-ext-shader-object=off")
        .arg("--hotkey-quit=Ctrl+Q")
        .arg(format!(
            "--fullscreen={}",
            u8::from(profile.display_mode == "fullscreen")
        ))
        .arg(format!("--vsync={}", u8::from(profile.vsync)))
        .arg(format!("--frame-pacing={}", profile.frame_pacing))
        .arg(format!("--stats={}", u8::from(profile.stats_overlay)))
        .arg(format!("--async-pipelines={}", u8::from(profile.async_pipelines)))
        .arg(format!("--astc-textures={}", profile.astc_textures))
        .arg(format!("--resolution={}", profile.resolution))
        .env("SCARLET_ORIGINS_PROMPTS", &profile.prompt_layout)
        .stdin(Stdio::null())
        .stdout(Stdio::from(diagnostic_log))
        .stderr(Stdio::from(diagnostic_error));
    if profile.runtime == "main" {
        command.env("SCARLET_ORIGINS_INPUT", &input_profile_path);
        command
            .arg(format!("--window-width={window_width}"))
            .arg(format!("--window-height={window_height}"))
            .arg(format!(
                "--frame-rate={}",
                if profile.frame_rate == "60" { 2 } else { 1 }
            ))
            .arg(format!("--aspect-ratio={display_aspect:.6}"));
        let hook_modules = paths.root.join("hook-modules");
        if hook_modules.is_dir() {
            // The runtime currently accepts the legacy spelling for this Debug setting.
            command.arg(format!(
                "--hook-modules-dir={}",
                hook_modules.to_string_lossy()
            ));
        }
    }
    // Keep the user's game file (or extracted folder) as the final positional argument.
    command.arg(&game_input);
    hide_window(&mut command);

    let game = match command.spawn() {
        Ok(game) => game,
        Err(error) => {
            let mut bridge = lock_child(&state.bridge);
            if let Some(mut process) = bridge.take() {
                let _ = process.kill();
            }
            return Err(format!("ScarletNX 启动失败：{error}"));
        }
    };
    *lock_child(&state.game) = Some(game);

    if profile.runtime == "main" {
        Ok("ScarletNX 已启动，自定义键鼠与手柄配置已接入".to_string())
    } else if bridge_ready {
        Ok("ScarletNX 已启动，键鼠桥已接入".to_string())
    } else {
        Ok("ScarletNX 已启动（未找到键鼠桥）".to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Prefer the fixed-version WebView2 runtime shipped beside the launcher.
    // This keeps the share package independent of a machine-wide WebView2 install.
    if env::var_os("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER").is_none() {
        if let Ok(exe) = env::current_exe() {
            if let Some(root) = exe.parent() {
                let fixed_runtime = root.join("runtime").join("webview2");
                if fixed_runtime.join("msedgewebview2.exe").is_file() {
                    env::set_var("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", fixed_runtime);
                }
            }
        }
    }

    tauri::Builder::default()
        .manage(LauncherState::default())
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
                let state = window.state::<LauncherState>();
                if let Some(mut run) = lock_child_setup(&state).take() {
                    let _ = run.child.kill();
                    let _ = run.child.wait();
                }
                let preparing = lock_child(&state.prepare).take();
                if let Some(mut process) = preparing {
                    let _ = process.kill();
                    let _ = process.wait();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_system_languages,
            get_status,
            list_saves,
            backup_save,
            open_folder,
            get_prepare_status,
            start_shader_prepare,
            cancel_shader_prepare,
            pick_setup_path,
            get_setup_status,
            start_setup_build,
            cancel_setup_build,
            launch_game
        ])
        .run(tauri::generate_context!())
        .expect("error while running ScarletFolio Launcher");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_last_recompile_block() {
        let log = "83250 functions\n  compiled block 1/80: first\n  compiled block 49/80: middle\n  done\n";
        let (done, total, _) = parse_setup_progress(log);
        assert_eq!((done, total), (49, 80));
    }

    #[cfg(windows)]
    #[test]
    fn reads_preferred_ui_languages() {
        let languages = get_system_languages();
        println!("preferred UI languages: {languages:?}");
        assert!(!languages.is_empty(), "Windows should expose at least one preferred UI language");
        assert!(languages.iter().all(|locale| !locale.trim().is_empty()));
    }
}

