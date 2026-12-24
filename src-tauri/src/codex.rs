//! Codex Local runtime adapter for the Windows Execution Worker.
//!
//! Codex is started in a dedicated AVP workspace with workspace-write sandbox.
//! This adapter never uses a sandbox bypass or grants access to arbitrary paths.

use serde::Serialize;
use serde_json::Value;
use std::{
    io::{Read, Write},
    path::PathBuf,
    process::{Command, Stdio},
    sync::{Mutex, OnceLock},
    thread,
    time::{Duration, Instant},
};

const CODEX_TIMEOUT: Duration = Duration::from_secs(600);
const MAX_PROMPT_CHARS: usize = 20_000;
const MAX_OUTPUT_BYTES: usize = 8 * 1024 * 1024;
const MAX_STDERR_BYTES: usize = 1024 * 1024;
const AVAILABILITY_CACHE_TTL: Duration = Duration::from_secs(30);

static AVAILABILITY_CACHE: OnceLock<Mutex<Option<(Instant, bool)>>> = OnceLock::new();

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionStatus {
    pub installed: bool,
    pub authenticated: bool,
    pub version: Option<String>,
    pub workspace_path: String,
    pub error: Option<String>,
}

pub fn workspace_path() -> Result<PathBuf, String> {
    let user_profile = std::env::var_os("USERPROFILE")
        .ok_or_else(|| "Không xác định được USERPROFILE trên Windows.".to_owned())?;
    Ok(PathBuf::from(user_profile)
        .join("Documents")
        .join("AVP AI OFFICE")
        .join("Workspace"))
}

pub fn ensure_workspace() -> Result<PathBuf, String> {
    let path = workspace_path()?;
    std::fs::create_dir_all(&path).map_err(|error| {
        format!(
            "Không tạo được Codex workspace '{}': {error}",
            path.display()
        )
    })?;

    let git_check = Command::new("git")
        .arg("-C")
        .arg(&path)
        .args(["rev-parse", "--is-inside-work-tree"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|error| format!("Không tìm thấy Git CLI hoặc không chạy được Git: {error}"))?;
    if !git_check.success() {
        let output = Command::new("git")
            .arg("-C")
            .arg(&path)
            .arg("init")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .map_err(|error| format!("Không khởi tạo được Git workspace: {error}"))?;
        if !output.status.success() {
            return Err(format!(
                "Git init thất bại: {}",
                String::from_utf8_lossy(&output.stderr)
                    .trim()
                    .chars()
                    .take(2000)
                    .collect::<String>()
            ));
        }
    }
    Ok(path)
}

pub fn connection_status() -> ConnectionStatus {
    let workspace = workspace_path()
        .map(|path| path.display().to_string())
        .unwrap_or_else(|_| "(không xác định)".to_owned());
    match probe_version() {
        Ok(version) => match probe_authentication() {
            Ok(()) => ConnectionStatus {
                installed: true,
                authenticated: true,
                version: Some(version),
                workspace_path: workspace,
                error: None,
            },
            Err(error) => ConnectionStatus {
                installed: true,
                authenticated: false,
                version: Some(version),
                workspace_path: workspace,
                error: Some(error),
            },
        },
        Err(error) => ConnectionStatus {
            installed: false,
            authenticated: false,
            version: None,
            workspace_path: workspace,
            error: Some(error),
        },
    }
}

pub fn is_available() -> bool {
    let cache = AVAILABILITY_CACHE.get_or_init(|| Mutex::new(None));
    let mut cached = cache
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    if let Some((checked_at, available)) = *cached {
        if checked_at.elapsed() < AVAILABILITY_CACHE_TTL {
            return available;
        }
    }
    let available = probe_version().is_ok() && probe_authentication().is_ok();
    *cached = Some((Instant::now(), available));
    available
}

fn probe_version() -> Result<String, String> {
    let output = Command::new("codex")
        .arg("--version")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .map_err(|error| {
            format!("Không tìm thấy Codex CLI trong PATH. Cài Codex CLI trước: {error}")
        })?;
    if !output.status.success() {
        let detail = String::from_utf8_lossy(&output.stderr);
        return Err(format!(
            "Codex CLI trả lỗi khi kiểm tra phiên bản: {}",
            detail.trim().chars().take(1000).collect::<String>()
        ));
    }
    let version = String::from_utf8_lossy(&output.stdout).trim().to_owned();
    if version.is_empty() {
        return Err("Codex CLI không trả về phiên bản.".to_owned());
    }
    Ok(version.chars().take(300).collect())
}

fn probe_authentication() -> Result<(), String> {
    let output = Command::new("codex")
        .args(["login", "status"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|error| format!("Không kiểm tra được trạng thái đăng nhập Codex: {error}"))?;
    if output.success() {
        Ok(())
    } else {
        Err("Codex CLI đã cài nhưng chưa đăng nhập. Hãy chạy codex login trên PC2.".to_owned())
    }
}

/// Runs one code-workspace task. Codex can write only inside the dedicated AVP
/// workspace and must run with the CLI's workspace-write sandbox.
pub fn execute_task(
    agent_id: &str,
    description: &str,
    previous_output: Option<&str>,
) -> Result<String, String> {
    if agent_id != "technology" {
        return Err("Codex Local hiện chỉ được cấp cho Agent Web & Technology.".to_owned());
    }
    if description.trim().is_empty() || description.chars().count() > MAX_PROMPT_CHARS {
        return Err("Nội dung Codex task trống hoặc vượt quá 20000 ký tự.".to_owned());
    }
    if !is_available() {
        return Err(
            "Codex Local chưa sẵn sàng. Kiểm tra Codex CLI, PATH và trạng thái đăng nhập."
                .to_owned(),
        );
    }

    let workspace = ensure_workspace()?;
    let prompt = match previous_output.filter(|value| !value.trim().is_empty()) {
        Some(previous) => format!(
            "You are the AVP AI OFFICE Web & Technology Agent. Work only inside this assigned workspace: {}.\n\
             Inspect before editing, make the smallest safe changes, and run relevant checks.\n\
             Do not access secrets, personal folders, or files outside this workspace. Do not deploy, publish, send messages, spend money, or change production systems.\n\
             Task: {}\n\nPrevious attempt output:\n{}\n\n\
             Owner requested a revision. Improve the previous work and report exact files changed and checks performed.",
            workspace.display(),
            description,
            previous
        ),
        None => format!(
            "You are the AVP AI OFFICE Web & Technology Agent. Work only inside this assigned workspace: {}.\n\
             Inspect before editing, make the smallest safe changes, and run relevant checks.\n\
             Do not access secrets, personal folders, or files outside this workspace. Do not deploy, publish, send messages, spend money, or change production systems.\n\
             Task: {}\n\n\
             Report work performed, exact files changed, commands/tests run, and remaining issues. Do not claim work that was not actually done.",
            workspace.display(),
            description
        ),
    };

    let mut child = Command::new("codex")
        .args([
            "exec",
            "--json",
            "--sandbox",
            "workspace-write",
            "--ask-for-approval",
            "never",
            "--ephemeral",
            "-",
        ])
        .current_dir(&workspace)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|error| format!("Không khởi chạy được Codex CLI: {error}"))?;

    let mut stdin = child
        .stdin
        .take()
        .ok_or_else(|| "Codex stdin không khả dụng.".to_owned())?;
    stdin
        .write_all(prompt.as_bytes())
        .map_err(|error| format!("Không gửi được prompt cho Codex: {error}"))?;
    drop(stdin);

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Codex stdout không khả dụng.".to_owned())?;
    let stderr = child
        .stderr
        .take()
        .ok_or_else(|| "Codex stderr không khả dụng.".to_owned())?;
    let stdout_reader = thread::spawn(move || read_bounded(stdout, MAX_OUTPUT_BYTES));
    let stderr_reader = thread::spawn(move || read_bounded(stderr, MAX_STDERR_BYTES));

    let started = Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if started.elapsed() < CODEX_TIMEOUT => {
                thread::sleep(Duration::from_millis(250));
            }
            Ok(None) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("Codex Local vượt quá thời hạn 10 phút và đã bị dừng.".to_owned());
            }
            Err(error) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(format!("Không theo dõi được tiến trình Codex: {error}"));
            }
        }
    };

    let stdout = stdout_reader
        .join()
        .map_err(|_| "Codex stdout reader bị lỗi.".to_owned())??;
    let stderr = stderr_reader
        .join()
        .map_err(|_| "Codex stderr reader bị lỗi.".to_owned())??;
    let stdout_text = String::from_utf8_lossy(&stdout);
    let final_text = extract_final_message(&stdout_text)?;

    if !status.success() {
        let detail = String::from_utf8_lossy(&stderr);
        return Err(format!(
            "Codex CLI kết thúc với mã {:?}: {}",
            status.code(),
            detail.trim().chars().take(4000).collect::<String>()
        ));
    }
    if final_text.trim().is_empty() {
        return Err("Codex CLI hoàn tất nhưng không trả về agent_message cuối cùng.".to_owned());
    }
    Ok(final_text.chars().take(100_000).collect())
}

fn read_bounded<R: Read>(mut reader: R, limit: usize) -> Result<Vec<u8>, String> {
    let mut output = Vec::new();
    let mut buffer = [0_u8; 8192];
    loop {
        let count = reader
            .read(&mut buffer)
            .map_err(|error| error.to_string())?;
        if count == 0 {
            break;
        }
        if output.len() < limit {
            let remaining = limit - output.len();
            output.extend_from_slice(&buffer[..count.min(remaining)]);
        }
    }
    Ok(output)
}

fn extract_final_message(jsonl: &str) -> Result<String, String> {
    let mut messages = Vec::new();
    for line in jsonl.lines().filter(|line| !line.trim().is_empty()) {
        let event: Value = serde_json::from_str(line)
            .map_err(|_| "Codex CLI trả về JSONL có dòng không hợp lệ.".to_owned())?;
        if event.get("type").and_then(Value::as_str) != Some("item.completed") {
            continue;
        }
        let Some(item) = event.get("item") else {
            continue;
        };
        if item.get("type").and_then(Value::as_str) == Some("agent_message") {
            if let Some(text) = item.get("text").and_then(Value::as_str) {
                messages.push(text.to_owned());
            }
        }
    }
    messages
        .pop()
        .ok_or_else(|| "Codex JSONL không chứa item.completed agent_message.".to_owned())
}

#[cfg(test)]
mod tests {
    use super::extract_final_message;

    #[test]
    fn extracts_last_completed_agent_message() {
        let events = r#"{"type":"item.completed","item":{"type":"agent_message","text":"first"}}
{"type":"item.completed","item":{"type":"command_execution","command":"cargo test"}}
{"type":"item.completed","item":{"type":"agent_message","text":"final"}}"#;
        assert_eq!(extract_final_message(events).unwrap(), "final");
    }

    #[test]
    fn rejects_jsonl_without_final_agent_message() {
        assert!(extract_final_message(r#"{"type":"turn.started"}"#).is_err());
    }
}
