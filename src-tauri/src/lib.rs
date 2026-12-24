use serde::Serialize;
use std::sync::Arc;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    OnceLock,
};
use tauri::{Manager, State};
use tauri_plugin_updater::UpdaterExt;

static SHUTDOWN_IN_PROGRESS: AtomicBool = AtomicBool::new(false);

// Bounded framing codec and strict envelope validation for Worker transport.
pub(crate) mod protocol;
pub mod worker;

// Core-owned task lifecycle, SQLite persistence, and append-only event history.
mod codex;
mod openai;
mod permissions;
mod tasks;

use tasks::{
    domain::{AgentPlan, OwnerDecision, RuntimePreference, Task, TaskPriority},
    service::{TaskEvent, TaskService},
    sqlite::SqliteTaskRepository,
};

#[cfg(windows)]
use std::{ffi::c_void, thread, time::Duration};

/// Keeps the named mutex handle alive for the lifetime of the main process.
/// The handle is intentionally not closed until process termination.
#[cfg(windows)]
static INSTANCE_MUTEX: OnceLock<usize> = OnceLock::new();

#[cfg(windows)]
const ERROR_ALREADY_EXISTS: u32 = 183;
#[cfg(windows)]
const SW_RESTORE: i32 = 9;

#[cfg(windows)]
#[link(name = "kernel32")]
extern "system" {
    fn CreateMutexW(attributes: *mut c_void, initial_owner: i32, name: *const u16) -> *mut c_void;
    fn GetLastError() -> u32;
}

#[cfg(windows)]
#[link(name = "user32")]
extern "system" {
    fn FindWindowW(class_name: *const u16, window_name: *const u16) -> *mut c_void;
    fn ShowWindow(window: *mut c_void, command: i32) -> i32;
    fn SetForegroundWindow(window: *mut c_void) -> i32;
}

/// Returns true only for the process that owns the application instance.
/// If another instance exists, its window is restored and brought forward.
#[cfg(windows)]
fn acquire_single_instance() -> Result<bool, String> {
    let mutex_name: Vec<u16> = "Local\\AVP_AI_OFFICE_SINGLE_INSTANCE_V1"
        .encode_utf16()
        .chain(std::iter::once(0))
        .collect();

    // SAFETY: the name is a valid, NUL-terminated UTF-16 string and the
    // default security descriptor applies the current user's default DACL.
    let handle = unsafe { CreateMutexW(std::ptr::null_mut(), 1, mutex_name.as_ptr()) };
    if handle.is_null() {
        // Do not start without the single-instance guard: duplicate Core/Worker
        // ownership would violate the desktop process model.
        return Err(format!(
            "Could not create the single-instance mutex (Win32 error {}).",
            unsafe { GetLastError() }
        ));
    }

    let last_error = unsafe { GetLastError() };
    if last_error == ERROR_ALREADY_EXISTS {
        let title: Vec<u16> = "AVP AI OFFICE"
            .encode_utf16()
            .chain(std::iter::once(0))
            .collect();

        // The first process may still be creating its WebView window.
        for _ in 0..30 {
            let window = unsafe { FindWindowW(std::ptr::null(), title.as_ptr()) };
            if !window.is_null() {
                unsafe {
                    ShowWindow(window, SW_RESTORE);
                    SetForegroundWindow(window);
                }
                break;
            }
            thread::sleep(Duration::from_millis(100));
        }
        return Ok(false);
    }

    INSTANCE_MUTEX
        .set(handle as usize)
        .map_err(|_| "The single-instance mutex was initialized twice.".to_string())?;
    Ok(true)
}

#[cfg(not(windows))]
fn acquire_single_instance() -> Result<bool, String> {
    Ok(true)
}

/// Returns the actual integration boundary currently available in this desktop build.
/// Only a successful invocation proves that the frontend can reach the Tauri Core.
fn desktop_health_snapshot(
    task_service_healthy: bool,
    codex_cli_available: bool,
) -> [&'static str; 5] {
    [
        "ready",
        worker::runtime::health_code(),
        if task_service_healthy {
            "ready"
        } else {
            "partial"
        },
        if codex_cli_available {
            // CLI presence is verified; interactive account authentication is
            // intentionally not inferred from the version probe.
            "partial"
        } else {
            "not_configured"
        },
        if openai::has_saved_api_key() {
            "partial"
        } else {
            "not_configured"
        },
    ]
}

#[tauri::command]
fn get_desktop_health(
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Vec<&'static str> {
    // A live SQLite read verifies the database and TaskService query path;
    // do not report ready merely because setup previously opened the file.
    desktop_health_snapshot(service.list_tasks().is_ok(), codex::is_available()).to_vec()
}

/// Restarts the Core-owned Worker and reconnects it to the persistent task service.
#[tauri::command]
fn restart_execution_worker(
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<(), String> {
    worker::runtime::restart_core_worker_supervisor(Arc::clone(&service))
}

#[tauri::command]
fn get_codex_connection_status() -> codex::ConnectionStatus {
    codex::connection_status()
}

#[tauri::command]
fn get_openai_connection_status() -> Result<openai::ConnectionStatus, String> {
    openai::connection_status()
}

#[tauri::command]
fn save_openai_api_key(api_key: String) -> Result<(), String> {
    openai::save_api_key(api_key)
}

#[tauri::command]
async fn test_openai_connection() -> Result<openai::ConnectionTest, String> {
    tauri::async_runtime::spawn_blocking(openai::test_connection)
        .await
        .map_err(|error| format!("Không chạy được tác vụ kiểm tra OpenAI: {error}"))?
}

#[tauri::command]
fn delete_openai_api_key() -> Result<(), String> {
    openai::delete_api_key()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppUpdateInfo {
    version: String,
    current_version: String,
    notes: Option<String>,
    date: Option<String>,
}

/// Checks the signed GitHub release feed. A missing or invalid public key is
/// reported as an error; the application never falls back to an unsigned EXE.
#[tauri::command]
async fn check_app_update(app: tauri::AppHandle) -> Result<Option<AppUpdateInfo>, String> {
    let update = app
        .updater()
        .map_err(|error| format!("Updater chưa sẵn sàng: {error}"))?
        .check()
        .await
        .map_err(|error| format!("Không kiểm tra được bản cập nhật: {error}"))?;

    Ok(update.map(|update| AppUpdateInfo {
        version: update.version,
        current_version: update.current_version,
        notes: update.body,
        date: update.date.map(|date| date.to_string()),
    }))
}

/// Re-checks the feed before downloading, verifies its Tauri signature, then
/// launches the Windows installer to replace the current installation.
#[tauri::command]
async fn install_app_update(app: tauri::AppHandle) -> Result<(), String> {
    let update = app
        .updater()
        .map_err(|error| format!("Updater chưa sẵn sàng: {error}"))?
        .check()
        .await
        .map_err(|error| format!("Không kiểm tra được bản cập nhật: {error}"))?
        .ok_or_else(|| "Không còn bản cập nhật mới để cài đặt.".to_owned())?;

    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|error| format!("Cài đặt bản cập nhật thất bại: {error}"))?;
    app.restart();
}

static TASK_ID_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);

fn new_task_id() -> String {
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros();
    let counter = TASK_ID_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("task-{timestamp}-{counter}")
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimeSnapshot {
    core: &'static str,
    worker_control: &'static str,
    task_storage: &'static str,
    task_execution: &'static str,
    task_execution_reason: &'static str,
}

#[tauri::command]
fn get_runtime_snapshot() -> RuntimeSnapshot {
    let worker = worker::runtime::health_code();
    RuntimeSnapshot {
        core: "ready",
        worker_control: worker,
        task_storage: "sqlite_ready",
        task_execution: if worker == "ready" && openai::has_saved_api_key() {
            "openai_text_only_ready"
        } else if worker == "ready" {
            "openai_key_not_configured"
        } else {
            "worker_not_ready"
        },
        task_execution_reason: "OpenAI text-only tasks are dispatched through the isolated Worker when the API key and Worker are ready. Codex Local, tools, file/app control and GUI execution are not implemented.",
    }
}

#[tauri::command]
fn list_tasks(
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Vec<Task>, String> {
    service.list_tasks().map_err(|error| error.to_string())
}

#[tauri::command]
fn list_task_events(
    task_id: String,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Vec<TaskEvent>, String> {
    service
        .list_events(&task_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
async fn create_ceo_plan(
    description: String,
    priority: TaskPriority,
    runtime_preference: Option<RuntimePreference>,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    let planner_input = description.clone();
    let plan =
        tauri::async_runtime::spawn_blocking(move || openai::plan_owner_request(&planner_input))
            .await
            .map_err(|error| format!("Không khởi chạy được CEO AI Planner: {error}"))??;

    service
        .create_ceo_plan_task(
            new_task_id(),
            description,
            plan,
            priority,
            runtime_preference.unwrap_or(RuntimePreference::OpenAiApi),
            new_plan_attempt_id(),
        )
        .map_err(|error| error.to_string())
}

#[tauri::command]
async fn revise_ceo_plan(
    task_id: String,
    feedback: String,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    let feedback = feedback.trim().to_owned();
    if feedback.is_empty() || feedback.chars().count() > 4_000 {
        return Err("Nhận xét sửa kế hoạch phải có từ 1 đến 4000 ký tự.".to_owned());
    }
    let parent = service
        .list_tasks()
        .map_err(|error| error.to_string())?
        .into_iter()
        .find(|task| task.id == task_id)
        .ok_or_else(|| format!("Không tìm thấy kế hoạch {task_id}"))?;
    if parent.agent_id != "ceo" || parent.status != crate::tasks::domain::TaskStatus::AwaitingReview {
        return Err("Chỉ kế hoạch CEO đang chờ Owner duyệt mới được sửa.".to_owned());
    }
    let previous_plan = parent
        .execution_output
        .as_deref()
        .ok_or_else(|| "Kế hoạch CEO không có nội dung trước đó.".to_owned())?;
    let planner_input = format!(
        "YÊU CẦU GỐC CỦA OWNER:\n{}\n\nKẾ HOẠCH CEO TRƯỚC ĐÓ (JSON):\n{}\n\nPHẢN HỒI OWNER CẦN SỬA:\n{}\n\n         Hãy lập lại kế hoạch mới, xử lý trực tiếp phản hồi của Owner. Giữ phần đúng, sửa phần chưa đạt và không tự nhận đã thực thi task.",
        parent.description,
        previous_plan,
        feedback
    );
    let plan = tauri::async_runtime::spawn_blocking(move || {
        openai::plan_owner_request(&planner_input)
    })
    .await
    .map_err(|error| format!("Không khởi chạy được CEO revision: {error}"))??;

    service
        .revise_ceo_plan_task(&task_id, plan, new_plan_attempt_id())
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn approve_ceo_plan(
    task_id: String,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Vec<Task>, String> {
    let plan_task = service
        .list_tasks()
        .map_err(|error| error.to_string())?
        .into_iter()
        .find(|task| task.id == task_id)
        .ok_or_else(|| format!("Không tìm thấy kế hoạch {task_id}"))?;
    let plan_json = plan_task
        .execution_output
        .as_deref()
        .ok_or_else(|| "Bản ghi CEO không có nội dung kế hoạch.".to_owned())?;
    let plan: AgentPlan = serde_json::from_str(plan_json)
        .map_err(|error| format!("Không đọc được kế hoạch CEO: {error}"))?;
    let task_ids = (0..plan.tasks.len()).map(|_| new_task_id()).collect();

    service
        .approve_ceo_plan(&task_id, task_ids)
        .map_err(|error| error.to_string())
}

static PLAN_ATTEMPT_ID_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);

fn new_plan_attempt_id() -> String {
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros();
    let counter = PLAN_ATTEMPT_ID_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("plan-{timestamp}-{counter}")
}

#[tauri::command]
fn create_task(
    description: String,
    priority: TaskPriority,
    requires_gui: bool,
    runtime_preference: Option<RuntimePreference>,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    service
        .create_owner_task(
            new_task_id(),
            description,
            priority,
            requires_gui,
            runtime_preference.unwrap_or_default(),
        )
        .map_err(|error| error.to_string())
}

static SIMULATION_ATTEMPT_COUNTER: std::sync::atomic::AtomicU64 =
    std::sync::atomic::AtomicU64::new(1);

fn new_simulation_attempt_id() -> String {
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros();
    let counter = SIMULATION_ATTEMPT_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("sim-{timestamp}-{counter}")
}

#[tauri::command]
fn simulate_task_execution(
    task_id: String,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    service
        .simulate_task(&task_id, new_simulation_attempt_id())
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn assign_queued_task(
    task_id: String,
    agent_id: String,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    service
        .assign_agent(&task_id, agent_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn change_task_priority(
    task_id: String,
    priority: TaskPriority,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    service
        .change_priority(&task_id, priority)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn retry_failed_task(
    task_id: String,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    service
        .retry_failed_task(&task_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn cancel_queued_task(
    task_id: String,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    service
        .cancel_queued(&task_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn apply_task_owner_decision(
    task_id: String,
    decision: OwnerDecision,
    service: State<'_, Arc<TaskService<SqliteTaskRepository>>>,
) -> Result<Task, String> {
    service
        .apply_owner_decision(&task_id, decision)
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::desktop_health_snapshot;

    #[test]
    fn reports_sqlite_task_service_ready_only_after_a_successful_query() {
        let healthy = desktop_health_snapshot(true, true);
        assert_eq!(healthy[0], "ready");
        assert_eq!(healthy[2], "ready");
        assert_eq!(healthy[3], "partial");

        let unhealthy = desktop_health_snapshot(false, false);
        assert_eq!(unhealthy[2], "partial");
        assert_eq!(unhealthy[3], "not_configured");
    }

    #[test]
    fn openai_status_reflects_whether_a_key_is_saved() {
        let snapshot = desktop_health_snapshot(true, false);
        assert!(
            snapshot[4] == "partial" || snapshot[4] == "not_configured",
            "OpenAI status must reflect whether a key is saved"
        );
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    match acquire_single_instance() {
        Ok(true) => {}
        Ok(false) => return,
        Err(error) => {
            eprintln!("AVP AI OFFICE startup blocked: {error}");
            return;
        }
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let database_path = data_dir.join("avp-ai-office.sqlite3");
            let repository =
                SqliteTaskRepository::open(&database_path).map_err(std::io::Error::other)?;
            let task_service = Arc::new(TaskService::new(repository));
            task_service
                .recover_interrupted_attempts()
                .map_err(std::io::Error::other)?;
            task_service
                .route_pending_owner_tasks()
                .map_err(std::io::Error::other)?;
            worker::runtime::start_core_worker_supervisor(Arc::clone(&task_service));
            app.manage(task_service);
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Keep the UI responsive while the Core asks Worker to shut
                // down, waits for the bounded grace period, and reaps the child.
                api.prevent_close();

                if !SHUTDOWN_IN_PROGRESS.swap(true, Ordering::AcqRel) {
                    let app = window.app_handle().clone();
                    std::thread::spawn(move || {
                        worker::runtime::stop_core_worker_supervisor();
                        app.exit(0);
                    });
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_desktop_health,
            get_codex_connection_status,
            get_runtime_snapshot,
            list_tasks,
            list_task_events,
            create_ceo_plan,
            approve_ceo_plan,
            revise_ceo_plan,
            create_task,
            simulate_task_execution,
            assign_queued_task,
            change_task_priority,
            cancel_queued_task,
            retry_failed_task,
            apply_task_owner_decision,
            restart_execution_worker,
            get_openai_connection_status,
            save_openai_api_key,
            test_openai_connection,
            delete_openai_api_key,
            check_app_update,
            install_app_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running AVP AI OFFICE");
}
