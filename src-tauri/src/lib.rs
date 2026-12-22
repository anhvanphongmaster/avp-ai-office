use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::time::Duration;
use std::{env, fs, path::PathBuf};
use tauri::{AppHandle, Emitter, Manager, State};

mod bridge;
mod remote_access;
mod runtime_orchestrator;
mod task_store;
use remote_access::{PairPoll, RemoteAccessManager};
use task_store::DesktopTaskStore;

#[derive(Default)]
struct ActiveCodexTurn {
    task_id: Option<String>,
    turn_id: Option<String>,
}

struct CodexBridge {
    child: Mutex<Option<Child>>,
    stdin: Mutex<Option<ChildStdin>>,
    thread_id: Mutex<Option<String>>,
    latest_message: Arc<Mutex<Option<String>>>,
    active_turn: Arc<Mutex<ActiveCodexTurn>>,
    pending_responses: Arc<Mutex<HashMap<u64, mpsc::Sender<Result<Value, String>>>>>,
    next_request_id: AtomicU64,
}

impl Default for CodexBridge {
    fn default() -> Self {
        Self {
            child: Mutex::new(None),
            stdin: Mutex::new(None),
            thread_id: Mutex::new(None),
            latest_message: Arc::new(Mutex::new(None)),
            active_turn: Arc::new(Mutex::new(ActiveCodexTurn::default())),
            pending_responses: Arc::new(Mutex::new(HashMap::new())),
            next_request_id: AtomicU64::new(3),
        }
    }
}

fn send(stdin: &mut ChildStdin, message: Value) -> Result<(), String> {
    writeln!(stdin, "{}", message).map_err(|e| format!("Không gửi được JSON-RPC: {e}"))?;
    stdin
        .flush()
        .map_err(|e| format!("Không flush được JSON-RPC: {e}"))
}

fn response(reader: &mut BufReader<std::process::ChildStdout>, id: u64) -> Result<Value, String> {
    loop {
        let mut line = String::new();
        if reader.read_line(&mut line).map_err(|e| e.to_string())? == 0 {
            return Err("Codex app-server đóng kết nối trước khi trả lời".into());
        }
        let msg: Value =
            serde_json::from_str(&line).map_err(|e| format!("JSON-RPC không hợp lệ: {e}"))?;
        if msg.get("id").and_then(Value::as_u64) == Some(id) {
            if let Some(err) = msg.get("error") {
                return Err(err.to_string());
            }
            return Ok(msg.get("result").cloned().unwrap_or(Value::Null));
        }
    }
}

fn find_codex() -> Result<PathBuf, String> {
    if let Ok(local) = env::var("LOCALAPPDATA") {
        let bin = PathBuf::from(local)
            .join("OpenAI")
            .join("Codex")
            .join("bin");
        if let Ok(entries) = fs::read_dir(bin) {
            let mut candidates = entries
                .flatten()
                .map(|entry| entry.path().join("codex.exe"))
                .filter(|path| path.is_file())
                .collect::<Vec<_>>();
            candidates.sort();
            if let Some(path) = candidates.pop() {
                return Ok(path);
            }
        }
    }
    Ok(PathBuf::from("codex"))
}

#[tauri::command]
fn codex_connect(app: AppHandle, bridge: State<'_, CodexBridge>) -> Result<String, String> {
    if let Some(id) = bridge.thread_id.lock().map_err(|e| e.to_string())?.clone() {
        return Ok(id);
    }
    let codex = find_codex()?;
    let mut child = Command::new(&codex)
        .arg("app-server")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| {
            format!(
                "Không khởi chạy được codex app-server tại {}: {e}",
                codex.display()
            )
        })?;
    let mut stdin = child
        .stdin
        .take()
        .ok_or("Không mở được stdin của app-server")?;
    let stdout = child
        .stdout
        .take()
        .ok_or("Không mở được stdout của app-server")?;
    let mut reader = BufReader::new(stdout);
    send(
        &mut stdin,
        json!({"method":"initialize","id":0,"params":{"clientInfo":{"name":"avp_ai_office","title":"AVP AI OFFICE","version":"0.1.0"}}}),
    )?;
    response(&mut reader, 0)?;
    send(&mut stdin, json!({"method":"initialized","params":{}}))?;
    send(
        &mut stdin,
        json!({"method":"thread/start","id":1,"params":{}}),
    )?;
    let result = response(&mut reader, 1)?;
    let id = result
        .pointer("/thread/id")
        .and_then(Value::as_str)
        .ok_or("Codex không trả thread id")?
        .to_string();
    let app_for_events = app.clone();
    let latest_message = bridge.latest_message.clone();
    let active_turn = bridge.active_turn.clone();
    let pending_responses = bridge.pending_responses.clone();
    std::thread::spawn(move || {
        for line in reader.lines().flatten() {
            if let Ok(value) = serde_json::from_str::<Value>(&line) {
                if value.get("method").and_then(Value::as_str) == Some("item/completed") {
                    if let Some(item) = value.pointer("/params/item") {
                        if item.get("type").and_then(Value::as_str) == Some("agentMessage") {
                            if let Some(text) = item.get("text").and_then(Value::as_str) {
                                if let Ok(mut latest) = latest_message.lock() {
                                    *latest = Some(text.to_string());
                                }
                            }
                        }
                    }
                }
                if let Some(response_id) = value.get("id").and_then(Value::as_u64) {
                    if response_id == 2 {
                        if let Some(turn_id) =
                            value.pointer("/result/turn/id").and_then(Value::as_str)
                        {
                            if let Ok(mut active) = active_turn.lock() {
                                active.turn_id = Some(turn_id.to_string());
                            }
                        }
                    } else if let Some(sender) = pending_responses
                        .lock()
                        .ok()
                        .and_then(|mut pending| pending.remove(&response_id))
                    {
                        let response = if let Some(error) = value.get("error") {
                            Err(error.to_string())
                        } else {
                            Ok(value.get("result").cloned().unwrap_or(Value::Null))
                        };
                        let _ = sender.send(response);
                        continue;
                    }
                }
                let mut event = value;
                let event_method = event.get("method").and_then(Value::as_str);
                let is_turn_started = event_method == Some("turn/started");
                let is_turn_end = event_method == Some("turn/completed");
                let is_turn_start_error = event.get("id").and_then(Value::as_u64) == Some(2)
                    && event.get("error").is_some();
                if is_turn_started {
                    if let Some(turn_id) = event.pointer("/params/turn/id").and_then(Value::as_str)
                    {
                        if let Ok(mut active) = active_turn.lock() {
                            active.turn_id = Some(turn_id.to_string());
                        }
                    }
                }
                let correlated_task_id = active_turn
                    .lock()
                    .ok()
                    .and_then(|active| active.task_id.clone());
                if let Some(task_id) = correlated_task_id.as_ref() {
                    if let Some(object) = event.as_object_mut() {
                        object.insert("avpTaskId".into(), Value::String(task_id.clone()));
                    }
                    if is_turn_end {
                        let turn = event.pointer("/params/turn");
                        let status = turn
                            .and_then(|value| value.get("status"))
                            .and_then(Value::as_str)
                            .unwrap_or("failed");
                        let outcome = match status {
                            "completed" | "complete" => "completed",
                            "interrupted" => "interrupted",
                            "cancelled" | "canceled" => "cancelled",
                            _ => "failed",
                        };
                        let result = turn
                            .and_then(|value| value.get("items"))
                            .and_then(Value::as_array)
                            .and_then(|items| {
                                items.iter().find_map(|item| {
                                    (item.get("type").and_then(Value::as_str)
                                        == Some("agentMessage"))
                                    .then(|| item.get("text").and_then(Value::as_str))
                                    .flatten()
                                })
                            })
                            .map(str::to_string);
                        let store = app_for_events.state::<DesktopTaskStore>();
                        let _ = store.finish_codex_task(task_id, outcome, result);
                    } else if is_turn_start_error {
                        let error = event.get("error").map(Value::to_string);
                        let store = app_for_events.state::<DesktopTaskStore>();
                        let _ = store.finish_codex_task(task_id, "failed", error);
                    }
                }
                let _ = app_for_events.emit("codex://event", event);
                if is_turn_end || is_turn_start_error {
                    if let Ok(mut active) = active_turn.lock() {
                        *active = ActiveCodexTurn::default();
                    }
                }
            }
        }
    });
    *bridge.stdin.lock().map_err(|e| e.to_string())? = Some(stdin);
    *bridge.thread_id.lock().map_err(|e| e.to_string())? = Some(id.clone());
    *bridge.child.lock().map_err(|e| e.to_string())? = Some(child);
    let _ = app.emit("codex://connected", json!({"threadId":id}));
    Ok(id)
}

#[tauri::command]
fn codex_status(bridge: State<'_, CodexBridge>) -> Option<String> {
    bridge.thread_id.lock().ok()?.clone()
}

#[tauri::command]
fn codex_poll(bridge: State<'_, CodexBridge>) -> Option<String> {
    bridge.latest_message.lock().ok()?.take()
}

#[tauri::command]
fn codex_send_prompt(
    prompt: String,
    task_id: Option<String>,
    bridge: State<'_, CodexBridge>,
    store: State<'_, DesktopTaskStore>,
) -> Result<(), String> {
    let thread_id = bridge
        .thread_id
        .lock()
        .map_err(|e| e.to_string())?
        .clone()
        .ok_or("Chưa kết nối Codex")?;
    if prompt.trim().is_empty() {
        return Err("Prompt đang trống".into());
    }
    let mut stdin_guard = bridge.stdin.lock().map_err(|e| e.to_string())?;
    let stdin = stdin_guard
        .as_mut()
        .ok_or("Kênh gửi tới Codex chưa sẵn sàng")?;
    let mut active = bridge.active_turn.lock().map_err(|e| e.to_string())?;
    if active.task_id.is_some() {
        return Err("Codex đang có một lượt AVP chưa kết thúc.".into());
    }
    if let Some(id) = task_id.as_deref() {
        store.mark_codex_running(id)?;
    }
    *active = ActiveCodexTurn {
        task_id: task_id.clone(),
        turn_id: None,
    };
    if let Err(error) = send(
        stdin,
        json!({"method":"turn/start","id":2,"params":{"threadId":thread_id,"input":[{"type":"text","text":prompt}]}}),
    ) {
        if let Some(id) = task_id.as_deref() {
            let _ = store.finish_codex_task(id, "failed", Some(error.clone()));
        }
        *active = ActiveCodexTurn::default();
        return Err(error);
    }
    Ok(())
}

#[tauri::command]
fn remote_pairing_create_code(manager: State<'_, RemoteAccessManager>) -> Result<String, String> {
    manager.create_pairing_code()
}

#[tauri::command]
fn remote_pairing_pending(
    manager: State<'_, RemoteAccessManager>,
) -> Result<Option<Value>, String> {
    Ok(manager.pending_pair()?.map(
        |(request_id, client_name)| json!({"requestId": request_id, "clientName": client_name}),
    ))
}

#[tauri::command]
fn remote_pairing_approve(
    request_id: String,
    manager: State<'_, RemoteAccessManager>,
) -> Result<(), String> {
    manager.approve_pair(&request_id)
}

#[tauri::command]
fn remote_pairing_deny(
    request_id: String,
    manager: State<'_, RemoteAccessManager>,
) -> Result<(), String> {
    manager.deny_pair(&request_id)
}

#[tauri::command]
fn remote_pairing_poll(
    request_id: String,
    manager: State<'_, RemoteAccessManager>,
) -> Result<Value, String> {
    match manager.poll_pair(&request_id)? {
        PairPoll::Pending => Ok(json!({"status": "pending"})),
        PairPoll::Approved {
            session_token,
            expires_in_seconds,
        } => Ok(json!({
            "status": "approved",
            "sessionToken": session_token,
            "expiresInSeconds": expires_in_seconds
        })),
    }
}

#[tauri::command]
fn remote_access_revoke_all(manager: State<'_, RemoteAccessManager>) -> Result<(), String> {
    manager.revoke_all()
}

#[tauri::command]
fn desktop_tasks_load(store: State<'_, DesktopTaskStore>) -> Result<Vec<Value>, String> {
    store.load_tasks()
}

#[tauri::command]
fn desktop_tasks_create(
    idempotency_key: String,
    title: String,
    prompt: String,
    mode: String,
    summary: String,
    selected_agents: Option<Vec<String>>,
    store: State<'_, DesktopTaskStore>,
) -> Result<Value, String> {
    store.create_task_intent(
        &idempotency_key,
        &title,
        &prompt,
        &mode,
        &summary,
        selected_agents,
    )
}

#[tauri::command]
fn desktop_tasks_prioritize(
    task_id: String,
    store: State<'_, DesktopTaskStore>,
) -> Result<Vec<Value>, String> {
    store.prioritize_task(&task_id)
}

fn correlated_turn_id(
    requested_task_id: &str,
    active_task_id: Option<&str>,
    active_turn_id: Option<&str>,
) -> Result<String, String> {
    if active_task_id != Some(requested_task_id) {
        return Err("Từ chối ngắt: task yêu cầu không khớp task Codex đang hoạt động.".into());
    }
    active_turn_id.map(str::to_string).ok_or(
        "Codex chưa xác nhận turn ID; task vẫn ở trạng thái cancel_requested. Hãy thử lại sau."
            .into(),
    )
}

fn interrupt_codex_turn(task_id: &str, bridge: &CodexBridge) -> Result<(), String> {
    let (active_task_id, active_turn_id) = {
        let active = bridge
            .active_turn
            .lock()
            .map_err(|_| "Không đọc được Codex turn đang hoạt động.")?;
        (active.task_id.clone(), active.turn_id.clone())
    };
    let turn_id = correlated_turn_id(
        task_id,
        active_task_id.as_deref(),
        active_turn_id.as_deref(),
    )?;
    let thread_id = bridge
        .thread_id
        .lock()
        .map_err(|_| "Không đọc được Codex thread.")?
        .clone()
        .ok_or("Codex thread chưa sẵn sàng.")?;
    let request_id = bridge.next_request_id.fetch_add(1, Ordering::Relaxed);
    let (sender, receiver) = mpsc::channel();
    bridge
        .pending_responses
        .lock()
        .map_err(|_| "Không đăng ký được yêu cầu interrupt.")?
        .insert(request_id, sender);
    let send_result = (|| {
        let mut stdin = bridge
            .stdin
            .lock()
            .map_err(|_| "Không truy cập được kênh Codex.")?;
        let writer = stdin.as_mut().ok_or("Kênh Codex chưa sẵn sàng.")?;
        send(
            writer,
            json!({
                "method":"turn/interrupt",
                "id":request_id,
                "params":{"threadId":thread_id,"turnId":turn_id}
            }),
        )
    })();
    if let Err(error) = send_result {
        if let Ok(mut pending) = bridge.pending_responses.lock() {
            pending.remove(&request_id);
        }
        return Err(error);
    }
    match receiver.recv_timeout(Duration::from_secs(10)) {
        Ok(Ok(_)) => Ok(()),
        Ok(Err(error)) => Err(format!("Codex từ chối interrupt: {error}")),
        Err(mpsc::RecvTimeoutError::Timeout) => {
            if let Ok(mut pending) = bridge.pending_responses.lock() {
                pending.remove(&request_id);
            }
            Err("Hết thời gian chờ Codex xác nhận interrupt; task vẫn ở cancel_requested.".into())
        }
        Err(mpsc::RecvTimeoutError::Disconnected) => {
            Err("Kênh xác nhận interrupt từ Codex đã đóng.".into())
        }
    }
}

#[tauri::command]
fn desktop_tasks_cancel(
    task_id: String,
    bridge: State<'_, CodexBridge>,
    store: State<'_, DesktopTaskStore>,
) -> Result<Vec<Value>, String> {
    let tasks = store.cancel_task(&task_id)?;
    let target = tasks
        .iter()
        .find(|task| task.get("id").and_then(Value::as_str) == Some(task_id.as_str()))
        .ok_or("Task vừa hủy không còn trong Task Store.")?;
    let is_codex_cancel_pending = target.get("mode").and_then(Value::as_str) == Some("codex")
        && target.get("status").and_then(Value::as_str) == Some("cancel_requested");
    if is_codex_cancel_pending {
        interrupt_codex_turn(&task_id, &bridge)?;
    }
    Ok(tasks)
}

#[tauri::command]
fn desktop_tasks_patch_simulation(
    task_id: String,
    status: Option<String>,
    progress: Option<u64>,
    summary: Option<String>,
    boss_analysis: Option<String>,
    selected_agents: Option<Vec<String>>,
    workflow_plan: Option<String>,
    completed_at: Option<String>,
    store: State<'_, DesktopTaskStore>,
) -> Result<u64, String> {
    store.patch_simulation_task(
        &task_id,
        status,
        progress,
        summary,
        boss_analysis,
        selected_agents,
        workflow_plan,
        completed_at,
    )
}

#[tauri::command]
fn desktop_tasks_import_legacy(
    tasks: Vec<Value>,
    store: State<'_, DesktopTaskStore>,
) -> Result<Vec<Value>, String> {
    store.import_legacy_tasks(tasks)
}

#[cfg(test)]
mod interrupt_tests {
    use super::correlated_turn_id;

    #[test]
    fn interrupt_rejects_a_different_active_task() {
        let result =
            correlated_turn_id("task-requested", Some("task-current"), Some("turn-current"));
        assert!(result.is_err());
    }

    #[test]
    fn interrupt_requires_a_confirmed_turn_for_the_matching_task() {
        assert!(correlated_turn_id("task-current", Some("task-current"), None).is_err());
        assert_eq!(
            correlated_turn_id("task-current", Some("task-current"), Some("turn-current")).unwrap(),
            "turn-current"
        );
    }
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(CodexBridge::default())
        .manage(RemoteAccessManager::default())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|error| std::io::Error::other(error.to_string()))?;
            let task_store = DesktopTaskStore::open(app_data_dir).map_err(std::io::Error::other)?;
            app.manage(task_store);
            let pairing = app.state::<RemoteAccessManager>().inner().clone();
            bridge::start(pairing).map_err(std::io::Error::other)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            codex_connect,
            codex_status,
            codex_send_prompt,
            codex_poll,
            remote_pairing_create_code,
            remote_pairing_pending,
            remote_pairing_approve,
            remote_pairing_deny,
            remote_pairing_poll,
            remote_access_revoke_all,
            desktop_tasks_load,
            desktop_tasks_create,
            desktop_tasks_prioritize,
            desktop_tasks_cancel,
            desktop_tasks_patch_simulation,
            desktop_tasks_import_legacy
        ])
        .run(tauri::generate_context!())
        .expect("error while running AVP AI OFFICE");
}
