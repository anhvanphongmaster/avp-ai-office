use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    fs::{self, OpenOptions},
    io::Write,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Mutex,
    },
    time::{SystemTime, UNIX_EPOCH},
};

const SCHEMA_VERSION: u64 = 1;
const SNAPSHOT_PREFIX: &str = "tasks-v1-";
const SNAPSHOT_SUFFIX: &str = ".avptask";
const MAX_CODEX_ACTIVE_TASKS: usize = 3;
const MAX_WAITING_CAPACITY_TASKS: usize = 100;
const MAX_TOTAL_TASKS: usize = 10_000;
const MAX_TASK_SNAPSHOT_BYTES: usize = 20 * 1024 * 1024;
const MAX_PROMPT_BYTES: usize = 100_000;
const SNAPSHOTS_TO_KEEP: usize = 20;
const DPAPI_MAGIC: &[u8] = b"AVP-TASK-STORE-DPAPI-V1\n";
static NEXT_TASK_ID: AtomicU64 = AtomicU64::new(1);

struct StoreState {
    tasks: Vec<Value>,
    revision: u64,
    next_revision: u64,
}

pub struct DesktopTaskStore {
    directory: PathBuf,
    state: Mutex<StoreState>,
}

impl DesktopTaskStore {
    pub fn open(app_data_dir: PathBuf) -> Result<Self, String> {
        let directory = app_data_dir.join("task-store");
        fs::create_dir_all(&directory)
            .map_err(|error| format!("Không tạo được thư mục Task Store: {error}"))?;

        let mut revisions = fs::read_dir(&directory)
            .map_err(|error| format!("Không đọc được thư mục Task Store: {error}"))?
            .filter_map(Result::ok)
            .filter_map(|entry| revision_from_path(&entry.path()))
            .collect::<Vec<_>>();
        revisions.sort_unstable();
        revisions.dedup();

        let mut loaded: Option<(u64, Vec<Value>, bool)> = None;
        for revision in revisions.iter().rev().copied() {
            let path = snapshot_path(&directory, revision);
            let bytes = match fs::read(&path) {
                Ok(bytes) => bytes,
                Err(_) => continue,
            };
            let plaintext = match decrypt_store_bytes(&bytes) {
                Ok(value) => value,
                Err(_) => continue,
            };
            let envelope: Value = match serde_json::from_slice(&plaintext) {
                Ok(value) => value,
                Err(_) => continue,
            };
            let schema = envelope
                .get("schemaVersion")
                .and_then(Value::as_u64)
                .unwrap_or(0);
            if schema > SCHEMA_VERSION {
                return Err(format!(
                    "Task Store được tạo bởi schema mới hơn ({}). AVP từ chối ghi đè dữ liệu.",
                    schema
                ));
            }
            if schema != SCHEMA_VERSION
                || envelope.get("revision").and_then(Value::as_u64) != Some(revision)
            {
                continue;
            }
            let mut tasks = match envelope.get("tasks").and_then(Value::as_array) {
                Some(tasks) => tasks.clone(),
                None => continue,
            };
            let migrated = retire_removed_execution_modes(&mut tasks);
            if validate_task_shape(&tasks).is_err() {
                continue;
            }
            loaded = Some((revision, tasks, migrated));
            break;
        }

        let max_revision = revisions.last().copied().unwrap_or(0);
        let (mut revision, mut tasks, migrated) = match loaded {
            Some(value) => value,
            None if revisions.is_empty() => (0, Vec::new(), false),
            None => {
                return Err(
                    "Không tìm thấy snapshot Task Store hợp lệ. Dữ liệu gốc được giữ nguyên; AVP không tự tạo kho rỗng."
                        .into(),
                );
            }
        };

        // Startup recovery belongs to the native store, never to renderer-supplied records.
        let previous_tasks = tasks.clone();
        for task in &mut tasks {
            let status = task.get("status").and_then(Value::as_str).unwrap_or("");
            if matches!(status, "running" | "cancel_requested") {
                let object = task
                    .as_object_mut()
                    .ok_or("Task không hợp lệ khi recovery.")?;
                object.insert("status".into(), Value::String("interrupted".into()));
                let existing = object
                    .get("bossAnalysis")
                    .and_then(Value::as_str)
                    .unwrap_or("");
                let recovery_note = "AVP RECOVERY: Desktop khởi động lại khi nhiệm vụ còn đang chạy hoặc đang chờ xác nhận hủy. Hệ thống không tự chạy lại; cần đối chiếu runtime và chủ động thử lại.";
                object.insert(
                    "bossAnalysis".into(),
                    Value::String(
                        [existing, recovery_note]
                            .into_iter()
                            .filter(|part| !part.trim().is_empty())
                            .collect::<Vec<_>>()
                            .join("\n\n"),
                    ),
                );
            }
        }
        if tasks != previous_tasks {
            validate_task_shape(&tasks)?;
            if !migrated {
                validate_task_transition(&previous_tasks, &tasks)?;
            }
            revision = max_revision.saturating_add(1).max(1);
            persist_snapshot(&directory, revision, &tasks)?;
        }

        Ok(Self {
            directory,
            state: Mutex::new(StoreState {
                tasks,
                revision,
                next_revision: revision.max(max_revision).saturating_add(1).max(1),
            }),
        })
    }

    pub fn load_tasks(&self) -> Result<Vec<Value>, String> {
        let state = self.state.lock().map_err(|_| "Task Store lock bị lỗi")?;
        Ok(state.tasks.clone())
    }

    pub fn create_task_intent(
        &self,
        idempotency_key: &str,
        title: &str,
        prompt: &str,
        mode: &str,
        summary: &str,
        selected_agents: Option<Vec<String>>,
    ) -> Result<Value, String> {
        let idempotency_key = idempotency_key.trim();
        let title = title.trim();
        let prompt = prompt.trim();
        let summary = summary.trim();
        if idempotency_key.is_empty() || idempotency_key.len() > 128 {
            return Err("Idempotency key phải có nội dung và không vượt 128 byte.".into());
        }
        if title.is_empty() || title.len() > 256 {
            return Err("Tiêu đề task phải có nội dung và không vượt 256 byte.".into());
        }
        if prompt.is_empty() || prompt.len() > MAX_PROMPT_BYTES {
            return Err(format!(
                "Prompt phải có nội dung và không vượt {MAX_PROMPT_BYTES} byte."
            ));
        }
        if summary.len() > 2_000 {
            return Err("Tóm tắt task không vượt 2.000 byte.".into());
        }
        if !matches!(mode, "simulation" | "codex" | "archived") {
            return Err("Task mode không được hỗ trợ.".into());
        }
        if let Some(agents) = selected_agents.as_ref() {
            if agents.len() > 20
                || agents
                    .iter()
                    .any(|agent| agent.trim().is_empty() || agent.len() > 128)
            {
                return Err("selectedAgents vượt giới hạn hoặc chứa mã phòng trống.".into());
            }
            if mode != "simulation" {
                return Err("Chỉ task simulation mới được khởi tạo với selectedAgents.".into());
            }
        }
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|error| format!("Không đọc được đồng hồ hệ thống: {error}"))?;
        let sequence = NEXT_TASK_ID.fetch_add(1, Ordering::Relaxed);
        let task_id = format!("task-{}-{}-{sequence}", now.as_nanos(), std::process::id());
        let mut task = json!({
            "id": task_id,
            "idempotencyKey": idempotency_key,
            "title": title,
            "prompt": prompt,
            "mode": mode,
            "status": "queued",
            "priority": false,
            "createdAt": format_iso_timestamp(now.as_secs(), now.subsec_millis()),
            "progress": 0,
            "summary": summary
        });
        if let Some(agents) = selected_agents {
            task["selectedAgents"] = json!(agents);
        }
        self.create_task_record(task)
    }

    fn create_task_record(&self, mut task: Value) -> Result<Value, String> {
        let mut state = self.state.lock().map_err(|_| "Task Store lock bị lỗi")?;
        let object = task.as_object_mut().ok_or("Task phải là JSON object.")?;
        if let Some(key) = object.get("idempotencyKey").and_then(Value::as_str) {
            if key.trim().is_empty() || key.len() > 128 {
                return Err("Idempotency key không hợp lệ.".into());
            }
            if let Some(existing) = state.tasks.iter().find(|existing| {
                existing.get("idempotencyKey").and_then(Value::as_str) == Some(key)
            }) {
                let same_intent = ["title", "prompt", "mode", "summary", "selectedAgents"]
                    .iter()
                    .all(|field| existing.get(*field) == object.get(*field));
                return if same_intent {
                    Ok(existing.clone())
                } else {
                    Err("Idempotency key đã được dùng cho một yêu cầu task khác.".into())
                };
            }
        }
        let id = required_string(object, "id")?.to_string();
        if state
            .tasks
            .iter()
            .any(|existing| existing.get("id").and_then(Value::as_str) == Some(id.as_str()))
        {
            return Err("Task ID đã tồn tại; không tạo trùng task.".into());
        }
        if object.get("status").and_then(Value::as_str) != Some("queued") {
            return Err("Task mới phải được gửi ở trạng thái queued.".into());
        }
        if object.get("priority").and_then(Value::as_bool) == Some(true)
            && state.tasks.iter().any(|existing| {
                existing.get("priority").and_then(Value::as_bool) == Some(true)
                    && matches!(
                        existing.get("status").and_then(Value::as_str),
                        Some("queued" | "running" | "cancel_requested")
                    )
            })
        {
            return Err(
                "Đã có một task ưu tiên; chỉ cho phép một task ưu tiên toàn hệ thống.".into(),
            );
        }
        let mode = required_string(object, "mode")?.to_string();
        let codex_count = state
            .tasks
            .iter()
            .filter(|existing| {
                existing.get("mode").and_then(Value::as_str) == Some("codex")
                    && matches!(
                        existing.get("status").and_then(Value::as_str),
                        Some("queued" | "running" | "cancel_requested")
                    )
            })
            .count();
        let pool_full = match mode.as_str() {
            "codex" => codex_count >= MAX_CODEX_ACTIVE_TASKS,
            "simulation" => false,
            _ => return Err("Task mode không được hỗ trợ.".into()),
        };
        if pool_full {
            let waiting = state
                .tasks
                .iter()
                .filter(|existing| {
                    existing.get("status").and_then(Value::as_str) == Some("waiting_capacity")
                })
                .count();
            if waiting >= MAX_WAITING_CAPACITY_TASKS {
                return Err("Danh sách chờ quá tải; không thể tiếp nhận thêm task.".into());
            }
            object.insert("status".into(), Value::String("waiting_capacity".into()));
            object.insert(
                "capacityReason".into(),
                Value::String(format!("Pool {} đã đủ slot.", mode)),
            );
        }
        let mut proposed = state.tasks.clone();
        proposed.push(task.clone());
        validate_task_shape(&proposed)?;
        validate_task_transition(&state.tasks, &proposed)?;
        let revision = state.next_revision;
        persist_snapshot(&self.directory, revision, &proposed)?;
        state.tasks = proposed;
        state.revision = revision;
        state.next_revision = revision.saturating_add(1);
        prune_snapshots(&self.directory);
        Ok(task)
    }

    pub fn prioritize_task(&self, task_id: &str) -> Result<Vec<Value>, String> {
        let mut state = self.state.lock().map_err(|_| "Task Store lock bị lỗi")?;
        let target = state
            .tasks
            .iter()
            .find(|task| task.get("id").and_then(Value::as_str) == Some(task_id))
            .ok_or("Không tìm thấy task cần ưu tiên.")?;
        if !matches!(
            target.get("status").and_then(Value::as_str),
            Some("queued" | "running" | "waiting_capacity")
        ) {
            return Err("Chỉ có thể ưu tiên task đang hoạt động hoặc chờ capacity.".into());
        }
        let mut proposed = state.tasks.clone();
        for task in &mut proposed {
            let status = task.get("status").and_then(Value::as_str).unwrap_or("");
            if !matches!(
                status,
                "queued" | "running" | "cancel_requested" | "waiting_capacity"
            ) {
                continue;
            }
            if let Some(object) = task.as_object_mut() {
                let is_target = object.get("id").and_then(Value::as_str) == Some(task_id);
                object.insert("priority".into(), Value::Bool(is_target));
            }
        }
        validate_task_shape(&proposed)?;
        validate_task_transition(&state.tasks, &proposed)?;
        let revision = state.next_revision;
        persist_snapshot(&self.directory, revision, &proposed)?;
        state.tasks = proposed;
        state.revision = revision;
        state.next_revision = revision.saturating_add(1);
        prune_snapshots(&self.directory);
        Ok(state.tasks.clone())
    }

    pub fn cancel_task(&self, task_id: &str) -> Result<Vec<Value>, String> {
        let mut state = self.state.lock().map_err(|_| "Task Store lock bị lỗi")?;
        let index = state
            .tasks
            .iter()
            .position(|task| task.get("id").and_then(Value::as_str) == Some(task_id))
            .ok_or("Không tìm thấy task cần hủy.")?;
        let status = state.tasks[index]
            .get("status")
            .and_then(Value::as_str)
            .unwrap_or("");
        if status == "cancel_requested" {
            return Ok(state.tasks.clone());
        }
        let mode = state.tasks[index]
            .get("mode")
            .and_then(Value::as_str)
            .unwrap_or("");
        let next_status = match (status, mode) {
            ("queued" | "waiting_capacity", _) => "cancelled",
            ("running", "simulation") => "cancelled",
            ("running", _) => "cancel_requested",
            _ => return Err("Task đã kết thúc; không thể hủy.".into()),
        };
        let mut proposed = state.tasks.clone();
        proposed[index]
            .as_object_mut()
            .ok_or("Task không hợp lệ.")?
            .insert("status".into(), Value::String(next_status.into()));
        validate_task_shape(&proposed)?;
        validate_task_transition(&state.tasks, &proposed)?;
        let revision = state.next_revision;
        persist_snapshot(&self.directory, revision, &proposed)?;
        state.tasks = proposed;
        state.revision = revision;
        state.next_revision = revision.saturating_add(1);
        prune_snapshots(&self.directory);
        Ok(state.tasks.clone())
    }

    pub fn mark_codex_running(&self, task_id: &str) -> Result<u64, String> {
        let mut state = self.state.lock().map_err(|_| "Task Store lock bị lỗi")?;
        let index = state
            .tasks
            .iter()
            .position(|task| task.get("id").and_then(Value::as_str) == Some(task_id))
            .ok_or("Không tìm thấy Codex task.")?;
        let target = &state.tasks[index];
        if target.get("mode").and_then(Value::as_str) != Some("codex")
            || target.get("status").and_then(Value::as_str) != Some("queued")
        {
            return Err("Chỉ Codex task đang queued mới được runtime nhận chạy.".into());
        }
        let mut proposed = state.tasks.clone();
        proposed[index]
            .as_object_mut()
            .ok_or("Task không hợp lệ.")?
            .insert("status".into(), Value::String("running".into()));
        validate_task_shape(&proposed)?;
        validate_task_transition(&state.tasks, &proposed)?;
        let revision = state.next_revision;
        persist_snapshot(&self.directory, revision, &proposed)?;
        state.tasks = proposed;
        state.revision = revision;
        state.next_revision = revision.saturating_add(1);
        prune_snapshots(&self.directory);
        Ok(revision)
    }

    pub fn finish_codex_task(
        &self,
        task_id: &str,
        outcome: &str,
        result: Option<String>,
    ) -> Result<u64, String> {
        let mut state = self.state.lock().map_err(|_| "Task Store lock bị lỗi")?;
        let index = state
            .tasks
            .iter()
            .position(|task| task.get("id").and_then(Value::as_str) == Some(task_id))
            .ok_or("Không tìm thấy Codex task cần kết thúc.")?;
        let target = &state.tasks[index];
        if target.get("mode").and_then(Value::as_str) != Some("codex") {
            return Err("Runtime Codex chỉ được kết thúc task thuộc mode codex.".into());
        }
        let current_status = target.get("status").and_then(Value::as_str).unwrap_or("");
        let next_status = match (current_status, outcome) {
            ("running", "completed") | ("cancel_requested", "completed") => "completed",
            ("running", "interrupted") => "interrupted",
            ("running", "failed") => "failed",
            ("cancel_requested", "interrupted" | "cancelled") => "cancelled",
            ("cancel_requested", "failed") => "failed",
            _ => {
                return Err(format!(
                    "Không thể kết thúc Codex task từ trạng thái {current_status} với outcome {outcome}."
                ));
            }
        };
        let mut proposed = state.tasks.clone();
        let object = proposed[index]
            .as_object_mut()
            .ok_or("Task không hợp lệ.")?;
        object.insert("status".into(), Value::String(next_status.into()));
        if next_status == "completed" {
            object.insert("progress".into(), Value::Number(6_u64.into()));
        }
        if let Some(value) = result {
            object.insert("bossAnalysis".into(), Value::String(value));
        }
        validate_task_shape(&proposed)?;
        validate_task_transition(&state.tasks, &proposed)?;
        let revision = state.next_revision;
        persist_snapshot(&self.directory, revision, &proposed)?;
        state.tasks = proposed;
        state.revision = revision;
        state.next_revision = revision.saturating_add(1);
        prune_snapshots(&self.directory);
        Ok(revision)
    }

    pub fn patch_simulation_task(
        &self,
        task_id: &str,
        status: Option<String>,
        progress: Option<u64>,
        summary: Option<String>,
        boss_analysis: Option<String>,
        selected_agents: Option<Vec<String>>,
        workflow_plan: Option<String>,
        completed_at: Option<String>,
    ) -> Result<u64, String> {
        let mut state = self.state.lock().map_err(|_| "Task Store lock bị lỗi")?;
        let index = state
            .tasks
            .iter()
            .position(|existing| existing.get("id").and_then(Value::as_str) == Some(task_id))
            .ok_or("Không tìm thấy task cần cập nhật.")?;
        if state.tasks[index].get("mode").and_then(Value::as_str) != Some("simulation") {
            return Err("Renderer chỉ được cập nhật tiến trình của task simulation.".into());
        }

        let mut proposed = state.tasks.clone();
        let object = proposed[index]
            .as_object_mut()
            .ok_or("Task không hợp lệ.")?;
        if let Some(value) = status {
            object.insert("status".into(), Value::String(value));
        }
        if let Some(value) = progress {
            object.insert("progress".into(), Value::Number(value.into()));
        }
        if let Some(value) = summary {
            object.insert("summary".into(), Value::String(value));
        }
        if let Some(value) = boss_analysis {
            object.insert("bossAnalysis".into(), Value::String(value));
        }
        if let Some(value) = selected_agents {
            object.insert("selectedAgents".into(), json!(value));
        }
        if let Some(value) = workflow_plan {
            object.insert("workflowPlan".into(), Value::String(value));
        }
        if let Some(value) = completed_at {
            object.insert("completedAt".into(), Value::String(value));
        }

        validate_task_shape(&proposed)?;
        validate_task_transition(&state.tasks, &proposed)?;
        let revision = state.next_revision;
        persist_snapshot(&self.directory, revision, &proposed)?;
        state.tasks = proposed;
        state.revision = revision;
        state.next_revision = revision.saturating_add(1);
        prune_snapshots(&self.directory);
        Ok(revision)
    }

    pub fn import_legacy_tasks(&self, tasks: Vec<Value>) -> Result<Vec<Value>, String> {
        validate_task_shape(&tasks)?;
        let mut state = self.state.lock().map_err(|_| "Task Store lock bị lỗi")?;
        if state.revision != 0 || !state.tasks.is_empty() {
            if state.tasks == tasks {
                return Ok(state.tasks.clone());
            }
            return Err(
                "Task Store Desktop đã có dữ liệu khác; từ chối ghi đè dữ liệu legacy.".into(),
            );
        }
        if tasks.is_empty() {
            return Ok(Vec::new());
        }
        persist_snapshot(&self.directory, state.next_revision, &tasks)?;
        state.revision = state.next_revision;
        state.next_revision = state.next_revision.saturating_add(1);
        state.tasks = tasks;
        prune_snapshots(&self.directory);
        Ok(state.tasks.clone())
    }
}

fn snapshot_path(directory: &Path, revision: u64) -> PathBuf {
    directory.join(format!("{SNAPSHOT_PREFIX}{revision:020}{SNAPSHOT_SUFFIX}"))
}

fn revision_from_path(path: &Path) -> Option<u64> {
    let name = path.file_name()?.to_str()?;
    let number = name
        .strip_prefix(SNAPSHOT_PREFIX)?
        .strip_suffix(SNAPSHOT_SUFFIX)?;
    number.parse().ok()
}

fn persist_snapshot(directory: &Path, revision: u64, tasks: &[Value]) -> Result<(), String> {
    let path = snapshot_path(directory, revision);
    let envelope = json!({
        "schemaVersion": SCHEMA_VERSION,
        "revision": revision,
        "savedAtUnixSeconds": SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs(),
        "tasks": tasks,
    });
    let plaintext = serde_json::to_vec(&envelope)
        .map_err(|error| format!("Không mã hóa được snapshot JSON: {error}"))?;
    let protected = encrypt_store_bytes(&plaintext)?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .map_err(|error| format!("Không tạo được snapshot mới: {error}"))?;
    if let Err(error) = file.write_all(&protected).and_then(|_| file.sync_all()) {
        let _ = fs::remove_file(&path);
        return Err(format!("Không ghi bền vững được snapshot: {error}"));
    }
    Ok(())
}

fn prune_snapshots(directory: &Path) {
    let mut entries = match fs::read_dir(directory) {
        Ok(entries) => entries
            .filter_map(Result::ok)
            .filter_map(|entry| {
                let path = entry.path();
                revision_from_path(&path).map(|revision| (revision, path))
            })
            .collect::<Vec<_>>(),
        Err(_) => return,
    };
    entries.sort_by_key(|entry| entry.0);
    let remove_count = entries.len().saturating_sub(SNAPSHOTS_TO_KEEP);
    for (_, path) in entries.into_iter().take(remove_count) {
        let _ = fs::remove_file(path);
    }
}

fn retire_removed_execution_modes(tasks: &mut [Value]) -> bool {
    let mut changed = false;
    for task in tasks {
        let mode = task.get("mode").and_then(Value::as_str).unwrap_or("");
        if !matches!(mode, "normal" | "local") {
            continue;
        }
        if let Some(object) = task.as_object_mut() {
            let status = object.get("status").and_then(Value::as_str).unwrap_or("");
            if !matches!(status, "completed" | "failed" | "cancelled" | "interrupted") {
                object.insert("status".into(), Value::String("cancelled".into()));
            }
            object.insert("mode".into(), Value::String("archived".into()));
            let old_analysis = object
                .get("bossAnalysis")
                .and_then(Value::as_str)
                .unwrap_or("");
            let migration_note = "AVP: runtime removed; archived as history, not executable.";
            object.insert(
                "bossAnalysis".into(),
                Value::String(
                    [old_analysis, migration_note]
                        .into_iter()
                        .filter(|value| !value.trim().is_empty())
                        .collect::<Vec<_>>()
                        .join("\n\n"),
                ),
            );
            changed = true;
        }
    }
    changed
}

fn validate_task_shape(tasks: &[Value]) -> Result<(), String> {
    let serialized_size = serde_json::to_vec(tasks)
        .map_err(|error| format!("Không kiểm tra được kích thước Task Store: {error}"))?
        .len();
    if serialized_size > MAX_TASK_SNAPSHOT_BYTES {
        return Err("Task Store vượt giới hạn snapshot 20 MiB.".into());
    }
    if tasks.len() > MAX_TOTAL_TASKS {
        return Err(format!(
            "Task Store vượt giới hạn {MAX_TOTAL_TASKS} bản ghi."
        ));
    }

    let mut ids = HashSet::with_capacity(tasks.len());
    let mut codex_active_count = 0usize;
    let mut waiting_capacity_count = 0usize;

    for task in tasks {
        let object = task
            .as_object()
            .ok_or("Mỗi task phải là một JSON object.")?;
        let id = required_string(object, "id")?;
        let title = required_string(object, "title")?;
        let prompt = required_string(object, "prompt")?;
        let summary = required_string(object, "summary")?;
        let mode = required_string(object, "mode")?;
        let status = required_string(object, "status")?;
        let created_at = required_string(object, "createdAt")?;

        if id.len() > 128 || title.len() > 256 || summary.len() > 2_000 {
            return Err("Task chứa ID, tiêu đề hoặc tóm tắt vượt giới hạn.".into());
        }
        if prompt.is_empty() || prompt.len() > MAX_PROMPT_BYTES {
            return Err(format!(
                "Prompt phải có nội dung và không vượt {MAX_PROMPT_BYTES} byte."
            ));
        }
        if created_at.len() > 64 {
            return Err("createdAt không hợp lệ.".into());
        }
        if !matches!(mode, "simulation" | "codex" | "archived") {
            return Err("Task mode không được hỗ trợ.".into());
        }
        if !matches!(
            status,
            "queued"
                | "running"
                | "cancel_requested"
                | "waiting_capacity"
                | "completed"
                | "failed"
                | "cancelled"
                | "interrupted"
        ) {
            return Err("Task status không được hỗ trợ.".into());
        }
        if !object.get("priority").and_then(Value::as_bool).is_some() {
            return Err("Task priority phải là boolean.".into());
        }
        let progress = object
            .get("progress")
            .and_then(Value::as_u64)
            .ok_or("Task progress phải là số nguyên không âm.")?;
        if progress > 100 {
            return Err("Task progress không được vượt 100.".into());
        }
        if let Some(value) = object.get("bossAnalysis") {
            if !value.is_string() || value.as_str().map(str::len).unwrap_or(usize::MAX) > 100_000 {
                return Err("bossAnalysis phải là chuỗi không vượt 100 KiB.".into());
            }
        }
        if let Some(value) = object.get("workflowPlan") {
            if !value.is_string() || value.as_str().map(str::len).unwrap_or(usize::MAX) > 20_000 {
                return Err("workflowPlan phải là chuỗi không vượt 20 KiB.".into());
            }
        }
        if let Some(value) = object.get("capacityReason") {
            if !value.is_string() || value.as_str().map(str::len).unwrap_or(usize::MAX) > 256 {
                return Err("capacityReason không hợp lệ.".into());
            }
        }
        if let Some(value) = object.get("completedAt") {
            if !value.is_string() || value.as_str().map(str::len).unwrap_or(usize::MAX) > 64 {
                return Err("completedAt không hợp lệ.".into());
            }
        }
        if let Some(value) = object.get("idempotencyKey") {
            if !value.is_string()
                || value.as_str().map(str::len).unwrap_or(usize::MAX) > 128
                || value.as_str().map(str::trim).unwrap_or("").is_empty()
            {
                return Err("idempotencyKey không hợp lệ.".into());
            }
        }
        if let Some(value) = object.get("selectedAgents") {
            let agents = value.as_array().ok_or("selectedAgents phải là mảng.")?;
            // Bound both the number and length of selected agent identifiers.
            if agents.len() > 20
                || agents
                    .iter()
                    .any(|agent| agent.as_str().map(str::len).unwrap_or(usize::MAX) > 128)
            {
                return Err("selectedAgents vượt giới hạn.".into());
            }
        }
        if !ids.insert(id.to_string()) {
            return Err("Phát hiện task ID trùng lặp.".into());
        }
        if status == "waiting_capacity" {
            waiting_capacity_count += 1;
            continue;
        }
        if matches!(status, "queued" | "running" | "cancel_requested") {
            match mode {
                "codex" => codex_active_count += 1,
                "simulation" | "archived" => {}
                _ => unreachable!("mode has already been validated"),
            }
        }
    }
    if codex_active_count > MAX_CODEX_ACTIVE_TASKS {
        return Err(format!(
            "Codex task pool vượt giới hạn {MAX_CODEX_ACTIVE_TASKS}."
        ));
    }
    if waiting_capacity_count > MAX_WAITING_CAPACITY_TASKS {
        return Err(format!(
            "Capacity wait list vượt giới hạn {MAX_WAITING_CAPACITY_TASKS}."
        ));
    }
    Ok(())
}

fn format_iso_timestamp(unix_seconds: u64, milliseconds: u32) -> String {
    let days = (unix_seconds / 86_400) as i64;
    let seconds_of_day = unix_seconds % 86_400;
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let day_of_era = z - era * 146_097;
    let year_of_era =
        (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let mut year = year_of_era + era * 400;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let month_prime = (5 * day_of_year + 2) / 153;
    let day = day_of_year - (153 * month_prime + 2) / 5 + 1;
    let month = month_prime + if month_prime < 10 { 3 } else { -9 };
    year += if month <= 2 { 1 } else { 0 };
    let hour = seconds_of_day / 3_600;
    let minute = (seconds_of_day % 3_600) / 60;
    let second = seconds_of_day % 60;
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}.{milliseconds:03}Z")
}

fn required_string<'a>(
    object: &'a serde_json::Map<String, Value>,
    key: &str,
) -> Result<&'a str, String> {
    object
        .get(key)
        .and_then(Value::as_str)
        .filter(|value| !value.trim().is_empty())
        .ok_or_else(|| format!("Thiếu trường chuỗi bắt buộc: {key}"))
}

fn validate_task_transition(current: &[Value], proposed: &[Value]) -> Result<(), String> {
    let current_by_id = current
        .iter()
        .filter_map(|task| Some((task.get("id")?.as_str()?, task)))
        .collect::<HashMap<_, _>>();

    let proposed_ids = proposed
        .iter()
        .filter_map(|task| task.get("id").and_then(Value::as_str))
        .collect::<HashSet<_>>();

    if current_by_id.keys().any(|id| !proposed_ids.contains(id)) {
        return Err("Không được xóa task khỏi lịch sử Desktop Task Store.".into());
    }

    for next in proposed {
        let next_object = next.as_object().ok_or("Task phải là object.")?;
        let id = required_string(next_object, "id")?;
        let Some(previous) = current_by_id.get(id) else {
            if !matches!(
                next.get("status").and_then(Value::as_str),
                Some("queued" | "waiting_capacity")
            ) {
                return Err(
                    "Task mới chỉ được tạo ở trạng thái queued hoặc waiting_capacity.".into(),
                );
            }
            continue;
        };
        let previous_object = previous.as_object().ok_or("Task cũ không hợp lệ.")?;

        const ALLOWED_FIELDS: [&str; 11] = [
            "id",
            "title",
            "prompt",
            "mode",
            "createdAt",
            "status",
            "priority",
            "progress",
            "summary",
            "bossAnalysis",
            "idempotencyKey",
        ];
        const OPTIONAL_FIELDS: [&str; 4] = [
            "selectedAgents",
            "workflowPlan",
            "completedAt",
            "capacityReason",
        ];
        if next_object.keys().any(|key| {
            !ALLOWED_FIELDS.contains(&key.as_str()) && !OPTIONAL_FIELDS.contains(&key.as_str())
        }) {
            return Err(format!("Task {id} chứa trường không được phép cập nhật."));
        }

        for immutable_key in [
            "id",
            "title",
            "prompt",
            "mode",
            "createdAt",
            "idempotencyKey",
        ] {
            if previous_object.get(immutable_key) != next_object.get(immutable_key) {
                return Err(format!(
                    "Không được sửa trường bất biến {immutable_key} của task {id}."
                ));
            }
        }

        let old_status = previous.get("status").and_then(Value::as_str).unwrap_or("");
        let new_status = next.get("status").and_then(Value::as_str).unwrap_or("");
        let previous_mode = previous.get("mode").and_then(Value::as_str).unwrap_or("");
        let valid_transition = match old_status {
            "waiting_capacity" => matches!(new_status, "waiting_capacity" | "queued" | "cancelled"),
            "queued" => matches!(
                new_status,
                "queued" | "running" | "completed" | "failed" | "cancelled" | "interrupted"
            ),
            "running" => {
                matches!(
                    new_status,
                    "running"
                        | "cancel_requested"
                        | "queued"
                        | "completed"
                        | "failed"
                        | "interrupted"
                ) || (previous_mode == "simulation" && new_status == "cancelled")
            }
            "cancel_requested" => {
                matches!(new_status, "cancel_requested" | "cancelled" | "interrupted")
            }
            "completed" | "failed" | "cancelled" | "interrupted" => *previous == next,
            _ => false,
        };
        if !valid_transition {
            return Err(format!(
                "Chuyển trạng thái task không hợp lệ: {old_status} → {new_status}."
            ));
        }

        let old_progress = previous
            .get("progress")
            .and_then(Value::as_u64)
            .unwrap_or(0);
        let new_progress = next.get("progress").and_then(Value::as_u64).unwrap_or(0);
        if new_progress < old_progress {
            return Err(format!("Không được giảm progress của task {id}."));
        }
    }
    Ok(())
}

#[cfg(windows)]
fn encrypt_store_bytes(plaintext: &[u8]) -> Result<Vec<u8>, String> {
    let protected = dpapi_transform(plaintext, true)
        .map_err(|error| format!("Windows DPAPI không mã hóa được Task Store: {error}"))?;
    let mut output = Vec::with_capacity(DPAPI_MAGIC.len() + protected.len());
    output.extend_from_slice(DPAPI_MAGIC);
    output.extend_from_slice(&protected);
    Ok(output)
}

#[cfg(windows)]
fn decrypt_store_bytes(ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    let protected = ciphertext
        .strip_prefix(DPAPI_MAGIC)
        .ok_or("Snapshot không có chữ ký mã hóa DPAPI AVP hợp lệ.")?;
    dpapi_transform(protected, false)
        .map_err(|error| format!("Windows DPAPI không giải mã được Task Store: {error}"))
}

#[cfg(not(windows))]
fn encrypt_store_bytes(_plaintext: &[u8]) -> Result<Vec<u8>, String> {
    Err("Task Store mã hóa DPAPI hiện chỉ hỗ trợ Windows Desktop.".into())
}

#[cfg(not(windows))]
fn decrypt_store_bytes(_ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    Err("Task Store mã hóa DPAPI hiện chỉ hỗ trợ Windows Desktop.".into())
}

#[cfg(windows)]
fn dpapi_transform(input: &[u8], encrypt: bool) -> std::io::Result<Vec<u8>> {
    use std::{ffi::c_void, io, ptr};

    #[repr(C)]
    struct DataBlob {
        cb_data: u32,
        pb_data: *mut u8,
    }

    #[link(name = "Crypt32")]
    extern "system" {
        fn CryptProtectData(
            data_in: *const DataBlob,
            description: *const u16,
            optional_entropy: *const DataBlob,
            reserved: *mut c_void,
            prompt: *mut c_void,
            flags: u32,
            data_out: *mut DataBlob,
        ) -> i32;
        fn CryptUnprotectData(
            data_in: *const DataBlob,
            description: *mut *mut u16,
            optional_entropy: *const DataBlob,
            reserved: *mut c_void,
            prompt: *mut c_void,
            flags: u32,
            data_out: *mut DataBlob,
        ) -> i32;
    }
    #[link(name = "Kernel32")]
    extern "system" {
        fn LocalFree(memory: *mut c_void) -> *mut c_void;
    }

    if input.len() > u32::MAX as usize {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "Dữ liệu quá lớn cho DPAPI.",
        ));
    }
    let input_blob = DataBlob {
        cb_data: input.len() as u32,
        pb_data: input.as_ptr() as *mut u8,
    };
    let mut output_blob = DataBlob {
        cb_data: 0,
        pb_data: ptr::null_mut(),
    };
    let mut description: *mut u16 = ptr::null_mut();
    let flags = 0x1; // CRYPTPROTECT_UI_FORBIDDEN
    let succeeded = unsafe {
        if encrypt {
            CryptProtectData(
                &input_blob,
                ptr::null(),
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                flags,
                &mut output_blob,
            )
        } else {
            CryptUnprotectData(
                &input_blob,
                &mut description,
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                flags,
                &mut output_blob,
            )
        }
    };

    if succeeded == 0 {
        return Err(io::Error::last_os_error());
    }

    let result = unsafe {
        std::slice::from_raw_parts(output_blob.pb_data, output_blob.cb_data as usize).to_vec()
    };
    unsafe {
        if !output_blob.pb_data.is_null() {
            LocalFree(output_blob.pb_data as *mut c_void);
        }
        if !description.is_null() {
            LocalFree(description as *mut c_void);
        }
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn task_with_mode(id: &str, status: &str, progress: u64, mode: &str) -> Value {
        json!({
            "id": id,
            "title": format!("Task {id}"),
            "prompt": "Kiểm thử Task Store",
            "mode": mode,
            "status": status,
            "priority": false,
            "createdAt": "2026-12-22T00:00:00.000Z",
            "progress": progress,
            "summary": "Task Store validation test"
        })
    }

    fn task(id: &str, status: &str, progress: u64) -> Value {
        task_with_mode(id, status, progress, "simulation")
    }

    #[test]
    fn formats_native_task_timestamp_as_utc_iso8601() {
        assert_eq!(
            format_iso_timestamp(1_797_897_600, 42),
            "2026-12-22T00:00:00.042Z"
        );
    }

    #[test]
    fn accepts_cancel_requested_as_an_active_task_state() {
        let tasks = vec![task("cancel-pending", "cancel_requested", 2)];
        assert!(validate_task_shape(&tasks).is_ok());
    }

    #[test]
    fn running_task_must_request_cancellation_before_cancelled() {
        let current = vec![task_with_mode("running", "running", 2, "codex")];
        let requested = vec![task_with_mode("running", "cancel_requested", 2, "codex")];
        let cancelled = vec![task_with_mode("running", "cancelled", 2, "codex")];
        assert!(validate_task_transition(&current, &requested).is_ok());
        assert!(validate_task_transition(&current, &cancelled).is_err());
        assert!(validate_task_transition(&requested, &cancelled).is_ok());
    }

    #[test]
    fn cancellation_request_cannot_resume_to_queued() {
        let current = vec![task("cancel-pending", "cancel_requested", 2)];
        let proposed = vec![task("cancel-pending", "queued", 2)];
        assert!(validate_task_transition(&current, &proposed).is_err());
    }

    #[test]
    fn rejects_fourth_active_codex_task() {
        let tasks = (0..4)
            .map(|i| task_with_mode(&format!("c-{i}"), "queued", 0, "codex"))
            .collect::<Vec<_>>();
        assert!(validate_task_shape(&tasks).is_err());
    }

    #[test]
    fn retires_legacy_normal_and_local_tasks_as_archived_history() {
        let mut tasks = vec![
            task_with_mode("legacy-normal", "running", 25, "normal"),
            task_with_mode("legacy-local", "completed", 100, "local"),
        ];

        assert!(retire_removed_execution_modes(&mut tasks));
        assert_eq!(tasks[0]["mode"], "archived");
        assert_eq!(tasks[0]["status"], "cancelled");
        assert_eq!(tasks[1]["mode"], "archived");
        assert_eq!(tasks[1]["status"], "completed");
        assert!(validate_task_shape(&tasks).is_ok());
    }

    #[test]
    fn waiting_capacity_task_does_not_consume_admission_slot() {
        let mut tasks = (0..MAX_CODEX_ACTIVE_TASKS)
            .map(|i| task_with_mode(&format!("c-{i}"), "queued", 0, "codex"))
            .collect::<Vec<_>>();
        tasks.push(task_with_mode("c-wait", "waiting_capacity", 0, "codex"));
        assert!(validate_task_shape(&tasks).is_ok());
    }

    #[test]
    fn permits_new_task_to_enter_capacity_wait_list() {
        let current = Vec::new();
        let proposed = vec![task_with_mode("wait", "waiting_capacity", 0, "codex")];
        assert!(validate_task_transition(&current, &proposed).is_ok());
    }

    #[test]
    fn permits_capacity_wait_task_to_be_admitted_or_cancelled() {
        let current = vec![task_with_mode("wait", "waiting_capacity", 0, "codex")];
        let admitted = vec![task_with_mode("wait", "queued", 0, "codex")];
        let cancelled = vec![task_with_mode("wait", "cancelled", 0, "codex")];
        assert!(validate_task_transition(&current, &admitted).is_ok());
        assert!(validate_task_transition(&current, &cancelled).is_ok());
    }

    #[test]
    fn rejects_duplicate_task_ids() {
        let tasks = vec![
            task("duplicate", "queued", 0),
            task("duplicate", "queued", 0),
        ];
        assert!(validate_task_shape(&tasks).is_err());
    }

    #[test]
    fn permits_running_task_to_be_marked_interrupted() {
        let current = vec![task("one", "running", 2)];
        let proposed = vec![task("one", "interrupted", 2)];
        assert!(validate_task_transition(&current, &proposed).is_ok());
    }

    #[test]
    fn rejects_resuming_an_interrupted_task_without_a_new_task_id() {
        let current = vec![task("one", "interrupted", 2)];
        let proposed = vec![task("one", "queued", 2)];
        assert!(validate_task_transition(&current, &proposed).is_err());
    }

    #[test]
    fn rejects_deleting_task_history() {
        let current = vec![task("one", "completed", 3)];
        assert!(validate_task_transition(&current, &Vec::new()).is_err());
    }

    #[test]
    fn rejects_mutating_terminal_task_metadata() {
        let current = vec![task("done", "completed", 3)];
        let mut changed = task("done", "completed", 3);
        changed["summary"] = Value::String("tampered result".into());
        assert!(validate_task_transition(&current, &[changed]).is_err());
    }

    #[test]
    fn rejects_reducing_task_progress() {
        let current = vec![task("one", "running", 3)];
        let proposed = vec![task("one", "running", 2)];
        assert!(validate_task_transition(&current, &proposed).is_err());
    }

    #[cfg(windows)]
    #[test]
    fn native_task_intent_generates_identity_and_is_idempotent() {
        let directory = std::env::temp_dir().join(format!(
            "avp-task-intent-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let store = DesktopTaskStore::open(directory.clone()).expect("store opens");
        let first = store
            .create_task_intent(
                "request-unique-1",
                "Native task",
                "Create a task through native intent",
                "simulation",
                "Native summary",
                Some(vec!["research".into(), "technology".into()]),
            )
            .expect("native intent accepted");
        let repeated = store
            .create_task_intent(
                "request-unique-1",
                "Native task",
                "Create a task through native intent",
                "simulation",
                "Native summary",
                Some(vec!["research".into(), "technology".into()]),
            )
            .expect("same idempotency key returns existing task");
        assert_eq!(first["id"], repeated["id"]);
        assert_eq!(first["createdAt"], repeated["createdAt"]);
        assert!(first["id"].as_str().unwrap().starts_with("task-"));
        assert_eq!(first["status"], "queued");
        assert_eq!(first["priority"], false);
        assert_eq!(first["selectedAgents"][0], "research");
        assert!(store
            .create_task_intent(
                "request-unique-1",
                "Different task",
                "Different prompt",
                "simulation",
                "Different summary",
                None,
            )
            .is_err());
        assert_eq!(store.load_tasks().unwrap().len(), 1);
        drop(store);
        fs::remove_dir_all(directory).expect("test directory cleanup");
    }

    #[cfg(windows)]
    #[test]
    fn native_create_enforces_codex_admission_pool_and_rejects_retired_modes() {
        let directory = std::env::temp_dir().join(format!(
            "avp-task-admission-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let store = DesktopTaskStore::open(directory.clone()).expect("store opens");

        for index in 0..4 {
            let created = store
                .create_task_record(task_with_mode(
                    &format!("codex-{index}"),
                    "queued",
                    0,
                    "codex",
                ))
                .expect("Codex task accepted");
            let expected = if index < MAX_CODEX_ACTIVE_TASKS {
                "queued"
            } else {
                "waiting_capacity"
            };
            assert_eq!(
                created.get("status").and_then(Value::as_str),
                Some(expected)
            );
        }

        for mode in ["normal", "local"] {
            assert!(store
                .create_task_record(task_with_mode(
                    &format!("retired-{mode}"),
                    "queued",
                    0,
                    mode,
                ))
                .is_err());
        }

        store
            .create_task_record(task_with_mode("simulation-0", "queued", 0, "simulation"))
            .expect("Simulation task accepted");

        let all = store.load_tasks().expect("tasks load");
        assert_eq!(
            all.iter()
                .filter(|task| {
                    task.get("mode").and_then(Value::as_str) == Some("codex")
                        && task.get("status").and_then(Value::as_str) == Some("queued")
                })
                .count(),
            MAX_CODEX_ACTIVE_TASKS
        );
        assert_eq!(
            all.iter()
                .filter(|task| {
                    task.get("mode").and_then(Value::as_str) == Some("codex")
                        && task.get("status").and_then(Value::as_str) == Some("waiting_capacity")
                })
                .count(),
            1
        );
        assert_eq!(
            all.iter()
                .filter(|task| task.get("mode").and_then(Value::as_str) == Some("simulation"))
                .count(),
            1
        );
        drop(store);
        fs::remove_dir_all(directory).expect("test directory cleanup");
    }

    #[cfg(windows)]
    #[test]
    fn startup_recovery_persists_running_and_cancel_requested_as_interrupted() {
        let directory = std::env::temp_dir().join(format!(
            "avp-task-recovery-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let store = DesktopTaskStore::open(directory.clone()).expect("store opens");
        store
            .create_task_record(task("running-task", "queued", 1))
            .unwrap();
        store
            .create_task_record(task_with_mode("cancel-task", "queued", 2, "codex"))
            .unwrap();

        store
            .patch_simulation_task(
                "running-task",
                Some("running".into()),
                None,
                None,
                None,
                None,
                None,
                None,
            )
            .unwrap();
        store.mark_codex_running("cancel-task").unwrap();
        store.cancel_task("cancel-task").unwrap();
        drop(store);

        let reopened = DesktopTaskStore::open(directory.clone()).expect("store reopens");
        let recovered = reopened.load_tasks().expect("recovered tasks load");
        for id in ["running-task", "cancel-task"] {
            let item = recovered.iter().find(|item| item["id"] == id).unwrap();
            assert_eq!(item["status"], "interrupted");
            assert!(item["bossAnalysis"]
                .as_str()
                .unwrap_or("")
                .contains("AVP RECOVERY"));
        }
        drop(reopened);

        let reopened_again =
            DesktopTaskStore::open(directory.clone()).expect("store reopens again");
        assert!(reopened_again
            .load_tasks()
            .unwrap()
            .iter()
            .all(|item| item["status"] == "interrupted"));
        fs::remove_dir_all(directory).expect("test directory cleanup");
    }

    #[cfg(windows)]
    #[test]
    fn renderer_patch_rejects_non_simulation_tasks() {
        let directory = std::env::temp_dir().join(format!(
            "avp-task-patch-guard-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let store = DesktopTaskStore::open(directory.clone()).expect("store opens");
        store
            .create_task_record(task_with_mode("codex", "queued", 0, "codex"))
            .unwrap();
        assert!(store
            .patch_simulation_task(
                "codex",
                Some("completed".into()),
                Some(6),
                None,
                Some("forged result".into()),
                None,
                None,
                None,
            )
            .is_err());
        assert_eq!(store.load_tasks().unwrap()[0]["status"], "queued");
        fs::remove_dir_all(directory).expect("test directory cleanup");
    }

    #[cfg(windows)]
    #[test]
    fn simulation_cancellation_is_terminal_without_runtime_acknowledgement() {
        let directory = std::env::temp_dir().join(format!(
            "avp-simulation-cancel-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let store = DesktopTaskStore::open(directory.clone()).expect("store opens");
        store
            .create_task_record(task_with_mode("simulation", "queued", 0, "simulation"))
            .unwrap();
        store
            .patch_simulation_task(
                "simulation",
                Some("running".into()),
                None,
                None,
                None,
                None,
                None,
                None,
            )
            .unwrap();
        store.cancel_task("simulation").unwrap();
        assert_eq!(store.load_tasks().unwrap()[0]["status"], "cancelled");
        fs::remove_dir_all(directory).expect("test directory cleanup");
    }

    #[cfg(windows)]
    #[test]
    fn native_codex_runtime_owns_start_and_finish_transitions() {
        let directory = std::env::temp_dir().join(format!(
            "avp-codex-lifecycle-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let store = DesktopTaskStore::open(directory.clone()).expect("store opens");
        store
            .create_task_record(task_with_mode("codex", "queued", 0, "codex"))
            .unwrap();
        store.mark_codex_running("codex").unwrap();
        assert_eq!(store.load_tasks().unwrap()[0]["status"], "running");
        store
            .finish_codex_task("codex", "completed", Some("verified output".into()))
            .unwrap();
        let completed = store.load_tasks().unwrap();
        assert_eq!(completed[0]["status"], "completed");
        assert_eq!(completed[0]["progress"], 6);
        assert_eq!(completed[0]["bossAnalysis"], "verified output");
        assert!(store.mark_codex_running("codex").is_err());
        fs::remove_dir_all(directory).expect("test directory cleanup");
    }

    #[cfg(windows)]
    #[test]
    fn dpapi_round_trip_uses_current_windows_user() {
        let sample = b"AVP task data test";
        let encrypted = encrypt_store_bytes(sample).expect("DPAPI encryption should succeed");
        assert_ne!(encrypted, sample);
        let decrypted = decrypt_store_bytes(&encrypted).expect("DPAPI decryption should succeed");
        assert_eq!(decrypted, sample);
    }

    #[cfg(windows)]
    #[test]
    fn repeated_legacy_import_is_idempotent() {
        let directory = std::env::temp_dir().join(format!(
            "avp-task-store-migration-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let store = DesktopTaskStore::open(directory.clone()).expect("store opens");
        let legacy = vec![task("legacy", "completed", 2)];
        assert_eq!(store.import_legacy_tasks(legacy.clone()).unwrap(), legacy);
        assert_eq!(store.import_legacy_tasks(legacy.clone()).unwrap(), legacy);
        drop(store);
        fs::remove_dir_all(directory).expect("test directory cleanup");
    }

    #[cfg(windows)]
    #[test]
    fn encrypted_snapshot_survives_store_reopen() {
        let directory = std::env::temp_dir().join(format!(
            "avp-task-store-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let store = DesktopTaskStore::open(directory.clone()).expect("store opens");
        store
            .create_task_record(task("round-trip", "queued", 0))
            .expect("snapshot saves");
        drop(store);

        let reopened = DesktopTaskStore::open(directory.clone()).expect("store reopens");
        assert_eq!(reopened.load_tasks().unwrap().len(), 1);
        fs::remove_dir_all(directory).expect("test directory cleanup");
    }
}
