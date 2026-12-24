use std::sync::{Mutex, OnceLock};

static WORKER_HEALTH: OnceLock<Mutex<&'static str>> = OnceLock::new();

fn health_cell() -> &'static Mutex<&'static str> {
    WORKER_HEALTH.get_or_init(|| Mutex::new("partial"))
}

fn set_health(value: &'static str) {
    let mut health = health_cell()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    *health = value;
}

/// The status is set to ready only after a real child process has completed
/// the pipe handshake and answered a heartbeat.
#[cfg(windows)]
pub fn health_code() -> &'static str {
    *health_cell()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[cfg(not(windows))]
pub fn health_code() -> &'static str {
    "not_implemented"
}

#[cfg(windows)]
mod windows_runtime {
    use super::{set_health, Mutex, OnceLock};
    use crate::protocol::{
        handshake::HandshakeServer,
        message::{MessageEnvelope, PROTOCOL_VERSION},
        windows_pipe::{create_instance, current_process_id, PipeConnection},
    };
    use crate::{
        permissions::policy::{evaluate as evaluate_permission, Operation, PolicyDecision},
        tasks::{
            domain::{RequiredCapability, RuntimeKind, RuntimePreference},
            service::TaskService,
            sqlite::SqliteTaskRepository,
        },
        worker::supervisor::{WorkerSupervisor, MAX_RESTARTS},
    };
    use serde_json::{json, Value};
    use std::{
        ffi::{c_void, OsString},
        io,
        os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle, RawHandle},
        process::{Child, Command, ExitStatus, Stdio},
        sync::{
            atomic::{AtomicBool, AtomicU64, Ordering},
            Arc,
        },
        thread,
        time::{Duration, Instant},
    };

    const PIPE_ACCEPT_TIMEOUT: Duration = Duration::from_secs(10);
    const HANDSHAKE_TIMEOUT: Duration = Duration::from_secs(8);
    const HEARTBEAT_READ_TIMEOUT: Duration = Duration::from_secs(7);
    const SHUTDOWN_GRACE: Duration = Duration::from_secs(3);
    const HEARTBEAT_INTERVAL: Duration = Duration::from_secs(5);
    const EXECUTION_RESPONSE_TIMEOUT: Duration = Duration::from_secs(610);

    static ATTEMPT_ID_COUNTER: AtomicU64 = AtomicU64::new(1);
    static SHUTDOWN_REQUESTED: AtomicBool = AtomicBool::new(false);
    static SUPERVISOR_STARTED: AtomicBool = AtomicBool::new(false);

    fn supervisor_control_lock() -> &'static Mutex<()> {
        static CONTROL: OnceLock<Mutex<()>> = OnceLock::new();
        CONTROL.get_or_init(|| Mutex::new(()))
    }

    pub fn request_shutdown() {
        SHUTDOWN_REQUESTED.store(true, Ordering::Release);
    }

    pub fn start_core_worker_supervisor(task_service: Arc<TaskService<SqliteTaskRepository>>) {
        let _guard = supervisor_control_lock()
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Err(error) = start_core_worker_supervisor_locked(task_service) {
            eprintln!("AVP Worker supervisor could not start: {error}");
        }
    }

    fn start_core_worker_supervisor_locked(
        task_service: Arc<TaskService<SqliteTaskRepository>>,
    ) -> Result<(), String> {
        if SUPERVISOR_STARTED
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .is_err()
        {
            return Ok(());
        }

        SHUTDOWN_REQUESTED.store(false, Ordering::Release);
        set_health("partial");

        match thread::Builder::new()
            .name("avp-worker-supervisor".to_owned())
            .spawn(move || core_supervisor_loop(task_service))
        {
            Ok(handle) => {
                let mut slot = supervisor_thread_cell()
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                *slot = Some(handle);
                Ok(())
            }
            Err(error) => {
                SUPERVISOR_STARTED.store(false, Ordering::Release);
                set_health("partial");
                Err(format!("could not create supervisor thread: {error}"))
            }
        }
    }

    fn supervisor_thread_cell() -> &'static Mutex<Option<thread::JoinHandle<()>>> {
        static HANDLE: OnceLock<Mutex<Option<thread::JoinHandle<()>>>> = OnceLock::new();
        HANDLE.get_or_init(|| Mutex::new(None))
    }

    /// Signals shutdown, joins the Core-owned supervisor and reaps its child.
    /// The caller should invoke this from a background thread, not the UI thread.
    fn stop_core_worker_supervisor_locked() {
        SHUTDOWN_REQUESTED.store(true, Ordering::Release);
        let handle = supervisor_thread_cell()
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .take();

        if let Some(handle) = handle {
            if handle.join().is_err() {
                eprintln!("AVP Worker supervisor thread panicked during shutdown");
            }
        }
        SUPERVISOR_STARTED.store(false, Ordering::Release);
        set_health("partial");
    }

    pub fn stop_core_worker_supervisor() {
        let _guard = supervisor_control_lock()
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        stop_core_worker_supervisor_locked();
    }

    /// Restarts only the Worker control process. Task dispatch remains closed.
    /// Returns when a new supervisor thread has started, not when its heartbeat
    /// becomes Ready; the UI must continue reading the native health command.
    pub fn restart_core_worker_supervisor(
        task_service: Arc<TaskService<SqliteTaskRepository>>,
    ) -> Result<(), String> {
        let _guard = supervisor_control_lock()
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        stop_core_worker_supervisor_locked();
        start_core_worker_supervisor_locked(task_service)
    }

    pub fn run_worker_process(args: &[OsString]) -> i32 {
        crate::worker::process::run_worker_process(args)
    }

    fn core_supervisor_loop(task_service: Arc<TaskService<SqliteTaskRepository>>) {
        let mut supervisor = WorkerSupervisor::default();

        loop {
            if SHUTDOWN_REQUESTED.load(Ordering::Acquire) {
                set_health("partial");
                break;
            }

            let generation = match supervisor.begin_start() {
                Ok(generation) => generation,
                Err(error) => {
                    eprintln!("AVP Worker restart policy stopped: {error}");
                    set_health("partial");
                    break;
                }
            };

            match run_worker_attempt(&mut supervisor, generation, &task_service) {
                Ok(()) => {
                    set_health("partial");
                    break;
                }
                Err(error) => {
                    if let Err(recovery_error) = task_service.recover_interrupted_attempts() {
                        eprintln!(
                            "AVP task recovery after Worker failure failed: {recovery_error}"
                        );
                    }
                    let _ = supervisor.record_failure(generation, error.clone());
                    set_health("partial");
                    eprintln!("AVP Worker attempt failed: {error}");

                    if SHUTDOWN_REQUESTED.load(Ordering::Acquire)
                        || supervisor.restart_count() >= MAX_RESTARTS
                    {
                        break;
                    }

                    for _ in 0..20 {
                        if SHUTDOWN_REQUESTED.load(Ordering::Acquire) {
                            break;
                        }
                        thread::sleep(Duration::from_millis(100));
                    }
                }
            }
        }
    }

    fn run_worker_attempt(
        supervisor: &mut WorkerSupervisor,
        generation: u64,
        task_service: &TaskService<SqliteTaskRepository>,
    ) -> Result<(), String> {
        // Create the pipe and its security descriptor before launching the
        // child, so an unrelated local process cannot win the connection race.
        let (server, session_id, nonce) =
            create_instance().map_err(|error| format!("create pipe: {error}"))?;
        let pipe_name = server.pipe_name().to_owned();
        let core_pid = current_process_id();
        let executable = std::env::current_exe()
            .map_err(|error| format!("resolve desktop executable: {error}"))?;

        // The pipe name is random and per-launch. The PID argument is only an
        // expected value; the Worker independently verifies the actual server PID.
        let child = Command::new(executable)
            .arg("--avp-execution-worker")
            .arg("--pipe")
            .arg(pipe_name)
            .arg("--core-pid")
            .arg(core_pid.to_string())
            .arg("--session-id")
            .arg(session_id.clone())
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|error| format!("launch Worker child: {error}"))?;

        let worker_pid = child.id();
        let mut child = ChildGuard::new(child)
            .map_err(|error| format!("contain Worker process in Job Object: {error}"))?;
        supervisor
            .process_spawned(generation, worker_pid)
            .map_err(|error| error.to_string())?;

        let mut pipe = server
            .accept_with_cancel(worker_pid, PIPE_ACCEPT_TIMEOUT, || {
                SHUTDOWN_REQUESTED.load(Ordering::Acquire)
            })
            .map_err(|error| format!("accept Worker pipe: {error}"))?;

        let mut handshake = HandshakeServer::new(worker_pid, session_id.clone(), nonce)
            .map_err(|error| format!("initialize Core handshake: {error}"))?;

        let hello = pipe
            .read_message_timeout_with_cancel(HANDSHAKE_TIMEOUT, || {
                SHUTDOWN_REQUESTED.load(Ordering::Acquire)
            })
            .map_err(|error| format!("read Worker HELLO: {error}"))?;
        let hello_pid = pipe
            .verify_peer_process_id(worker_pid)
            .map_err(|error| format!("revalidate Worker PID for HELLO: {error}"))?;
        let challenge = handshake
            .accept_hello(&hello, hello_pid)
            .map_err(|error| format!("validate Worker HELLO: {error}"))?;
        pipe.write_message(&challenge)
            .map_err(|error| format!("write Core challenge: {error}"))?;

        let proof = pipe
            .read_message_timeout_with_cancel(HANDSHAKE_TIMEOUT, || {
                SHUTDOWN_REQUESTED.load(Ordering::Acquire)
            })
            .map_err(|error| format!("read Worker proof: {error}"))?;
        let proof_pid = pipe
            .verify_peer_process_id(worker_pid)
            .map_err(|error| format!("revalidate Worker PID for proof: {error}"))?;
        let accepted = handshake
            .accept_proof(&proof, proof_pid)
            .map_err(|error| format!("validate Worker proof: {error}"))?;
        pipe.write_message(&accepted)
            .map_err(|error| format!("write session acceptance: {error}"))?;

        let ready = pipe
            .read_message_timeout_with_cancel(HANDSHAKE_TIMEOUT, || {
                SHUTDOWN_REQUESTED.load(Ordering::Acquire)
            })
            .map_err(|error| format!("read Worker readiness: {error}"))?;
        let ready_pid = pipe
            .verify_peer_process_id(worker_pid)
            .map_err(|error| format!("revalidate Worker PID for readiness: {error}"))?;
        handshake
            .accept_ready(&ready, ready_pid)
            .map_err(|error| format!("validate Worker readiness: {error}"))?;
        if !handshake.is_accepted() {
            return Err("Core handshake did not reach accepted state".to_owned());
        }

        supervisor
            .handshake_accepted(generation, worker_pid, session_id.clone())
            .map_err(|error| error.to_string())?;

        let mut core_sequence = 3_u64;
        let mut worker_sequence = 4_u64;
        loop {
            if SHUTDOWN_REQUESTED.load(Ordering::Acquire) {
                shutdown_worker(
                    supervisor,
                    &mut child,
                    &mut pipe,
                    &session_id,
                    core_sequence,
                )?;
                return Ok(());
            }

            if let Some(status) = child
                .try_wait()
                .map_err(|error| format!("monitor Worker process: {error}"))?
            {
                return Err(format!("Worker process exited unexpectedly: {status}"));
            }

            let ping_sequence = core_sequence;
            pipe.write_message(&envelope(
                &session_id,
                ping_sequence,
                "PING",
                json!({ "ping_sequence": ping_sequence }),
            ))
            .map_err(|error| format!("send Worker heartbeat: {error}"))?;
            core_sequence = core_sequence
                .checked_add(1)
                .ok_or_else(|| "Core protocol sequence exhausted".to_owned())?;

            let pong = match pipe.read_message_timeout_with_cancel(HEARTBEAT_READ_TIMEOUT, || {
                SHUTDOWN_REQUESTED.load(Ordering::Acquire)
            }) {
                Ok(message) => message,
                Err(_) if SHUTDOWN_REQUESTED.load(Ordering::Acquire) => {
                    shutdown_worker(
                        supervisor,
                        &mut child,
                        &mut pipe,
                        &session_id,
                        core_sequence,
                    )?;
                    return Ok(());
                }
                Err(error) => return Err(format!("read Worker heartbeat: {error}")),
            };
            pipe.verify_peer_process_id(worker_pid)
                .map_err(|error| format!("revalidate Worker PID for heartbeat: {error}"))?;
            validate_pong(
                &pong,
                &session_id,
                worker_sequence,
                ping_sequence,
                worker_pid,
            )?;
            worker_sequence = worker_sequence
                .checked_add(1)
                .ok_or_else(|| "Worker protocol sequence exhausted".to_owned())?;

            supervisor
                .record_heartbeat(generation, worker_pid, &session_id, Instant::now())
                .map_err(|error| error.to_string())?;

            if !supervisor.can_dispatch_at(Instant::now()) {
                return Err("Worker heartbeat expired; dispatch gate closed".to_owned());
            }
            // Report Worker readiness only after Core has validated the first
            // heartbeat against the process ID, session, and ping sequence.
            set_health("ready");

            // OpenAI is dispatched only when explicitly selected on the Task.
            // Auto and Codex Local are never silently substituted.
            if dispatch_next_openai_task(
                task_service,
                supervisor,
                generation,
                worker_pid,
                &session_id,
                &mut pipe,
                &mut core_sequence,
                &mut worker_sequence,
            )? {
                continue;
            }
            if dispatch_next_codex_task(
                task_service,
                supervisor,
                generation,
                worker_pid,
                &session_id,
                &mut pipe,
                &mut core_sequence,
                &mut worker_sequence,
            )? {
                continue;
            }

            // Keep heartbeat cadence without making application shutdown
            // wait for an uninterruptible sleep.
            let next_heartbeat = Instant::now() + HEARTBEAT_INTERVAL;
            while !SHUTDOWN_REQUESTED.load(Ordering::Acquire) && Instant::now() < next_heartbeat {
                thread::sleep(Duration::from_millis(100));
            }
        }
    }

    fn new_attempt_id() -> String {
        let timestamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_micros();
        let counter = ATTEMPT_ID_COUNTER.fetch_add(1, Ordering::Relaxed);
        format!("attempt-{timestamp}-{counter}")
    }

    /// Starts one explicitly selected OpenAI text-only attempt and waits for a
    /// bounded, PID/session/sequence-validated Worker result.
    fn dispatch_next_openai_task(
        task_service: &TaskService<SqliteTaskRepository>,
        supervisor: &mut WorkerSupervisor,
        generation: u64,
        worker_pid: u32,
        session_id: &str,
        pipe: &mut PipeConnection,
        core_sequence: &mut u64,
        worker_sequence: &mut u64,
    ) -> Result<bool, String> {
        if !crate::openai::has_saved_api_key() {
            return Ok(false);
        }

        let task = task_service
            .list_execution_candidates()
            .map_err(|error| error.to_string())?
            .into_iter()
            .find(|task| {
                task.agent_id != "ceo"
                    && task.runtime_preference == RuntimePreference::OpenAiApi
                    && !task.requires_gui
            });

        let Some(task) = task else {
            return Ok(false);
        };

        // Enforce the role policy at the Core dispatch boundary. Frontend
        // profile labels are informational only and cannot authorize execution.
        let permission = evaluate_permission(&task.agent_id, Operation::CreateDraft);
        if permission != PolicyDecision::AllowedByRole {
            let reason = match permission {
                PolicyDecision::RequiresOwnerApproval => {
                    "OpenAI text execution requires an Owner approval ticket that is not available in this runtime.".to_owned()
                }
                PolicyDecision::Denied => {
                    format!("Core Permission Policy denied text execution for Agent '{}'.", task.agent_id)
                }
                PolicyDecision::AllowedByRole => unreachable!(),
            };
            let attempt_id = new_attempt_id();
            let started = if task.status == crate::tasks::domain::TaskStatus::RevisionRequested {
                task_service.start_revision_attempt(&task.id, attempt_id, RuntimeKind::OpenAiApi)
            } else {
                task_service.start_attempt(&task.id, attempt_id, RuntimeKind::OpenAiApi)
            }
            .map_err(|error| error.to_string())?;
            task_service
                .mark_execution_failed_with_error(&started.id, reason)
                .map_err(|error| error.to_string())?;
            return Ok(true);
        }

        let attempt_id = new_attempt_id();
        let started = if task.status == crate::tasks::domain::TaskStatus::RevisionRequested {
            task_service.start_revision_attempt(
                &task.id,
                attempt_id.clone(),
                RuntimeKind::OpenAiApi,
            )
        } else {
            task_service.start_attempt(&task.id, attempt_id.clone(), RuntimeKind::OpenAiApi)
        }
        .map_err(|error| error.to_string())?;

        let request_sequence = *core_sequence;
        let request = envelope(
            session_id,
            request_sequence,
            "EXECUTE_ATTEMPT",
            json!({
                "task_id": started.id,
                "attempt_id": attempt_id,
                "runtime": "open_ai_api",
                "agent_id": started.agent_id,
                "description": started.description,
                "previous_output": started.execution_output.as_deref().unwrap_or("")
            }),
        );
        if let Err(error) = pipe.write_message(&request) {
            let reason = format!("Could not send task to Worker: {error}");
            let _ = task_service.mark_execution_failed_with_error(&started.id, &reason);
            return Err(reason);
        }
        *core_sequence = core_sequence
            .checked_add(1)
            .ok_or_else(|| "Core protocol sequence exhausted".to_owned())?;

        let response = match pipe
            .read_message_timeout_with_cancel(EXECUTION_RESPONSE_TIMEOUT, || {
                SHUTDOWN_REQUESTED.load(Ordering::Acquire)
            }) {
            Ok(response) => response,
            Err(error) => {
                let reason = if SHUTDOWN_REQUESTED.load(Ordering::Acquire) {
                    "Desktop shutdown interrupted the OpenAI task.".to_owned()
                } else {
                    format!("Worker did not return an execution result: {error}")
                };
                let _ = task_service.mark_execution_failed_with_error(&started.id, &reason);
                return Err(reason);
            }
        };
        pipe.verify_peer_process_id(worker_pid)
            .map_err(|error| format!("revalidate Worker PID after task execution: {error}"))?;

        let outcome = validate_attempt_result(
            &response,
            session_id,
            *worker_sequence,
            &started.id,
            &attempt_id,
        )?;
        *worker_sequence = worker_sequence
            .checked_add(1)
            .ok_or_else(|| "Worker protocol sequence exhausted".to_owned())?;

        match outcome {
            Ok(output) => {
                task_service
                    .mark_execution_succeeded_with_output(&started.id, output)
                    .map_err(|error| error.to_string())?;
            }
            Err(error_message) => {
                task_service
                    .mark_execution_failed_with_error(&started.id, error_message)
                    .map_err(|error| error.to_string())?;
            }
        }

        // A bounded model request can outlast the idle heartbeat lease. The
        // authenticated result refreshes the lease before another dispatch.
        supervisor
            .record_heartbeat(generation, worker_pid, session_id, Instant::now())
            .map_err(|error| error.to_string())?;
        if !supervisor.can_dispatch_at(Instant::now()) {
            return Err("Worker dispatch lease was not restored after task execution".to_owned());
        }

        Ok(true)
    }

    fn dispatch_next_codex_task(
        task_service: &TaskService<SqliteTaskRepository>,
        supervisor: &mut WorkerSupervisor,
        generation: u64,
        worker_pid: u32,
        session_id: &str,
        pipe: &mut PipeConnection,
        core_sequence: &mut u64,
        worker_sequence: &mut u64,
    ) -> Result<bool, String> {
        let task = task_service
            .list_execution_candidates()
            .map_err(|error| error.to_string())?
            .into_iter()
            .find(|task| {
                task.agent_id == "technology"
                    && task.runtime_preference == RuntimePreference::CodexLocal
                    && !task.requires_gui
                    && task.required_capability == Some(RequiredCapability::CodeWorkspace)
            });

        let Some(task) = task else {
            return Ok(false);
        };
        if !crate::codex::is_available() {
            return Ok(false);
        }

        // Codex is restricted to the Technology Agent and a writable AVP
        // workspace. Both capability checks are enforced by Core before dispatch.
        let policy_allowed = [
            Operation::RunSandboxedTools,
            Operation::WriteAssignedWorkspace,
        ]
        .into_iter()
        .all(|operation| {
            evaluate_permission(&task.agent_id, operation) == PolicyDecision::AllowedByRole
        });
        if !policy_allowed {
            let reason = format!(
                "Core Permission Policy denied Codex workspace execution for Agent '{}'.",
                task.agent_id
            );
            let attempt_id = new_attempt_id();
            let started = if task.status == crate::tasks::domain::TaskStatus::RevisionRequested {
                task_service.start_revision_attempt(&task.id, attempt_id, RuntimeKind::CodexLocal)
            } else {
                task_service.start_attempt(&task.id, attempt_id, RuntimeKind::CodexLocal)
            }
            .map_err(|error| error.to_string())?;
            task_service
                .mark_execution_failed_with_error(&started.id, reason)
                .map_err(|error| error.to_string())?;
            return Ok(true);
        }

        let attempt_id = new_attempt_id();
        let started = if task.status == crate::tasks::domain::TaskStatus::RevisionRequested {
            task_service.start_revision_attempt(
                &task.id,
                attempt_id.clone(),
                RuntimeKind::CodexLocal,
            )
        } else {
            task_service.start_attempt(&task.id, attempt_id.clone(), RuntimeKind::CodexLocal)
        }
        .map_err(|error| error.to_string())?;

        let request_sequence = *core_sequence;
        let request = envelope(
            session_id,
            request_sequence,
            "EXECUTE_ATTEMPT",
            json!({
                "task_id": started.id,
                "attempt_id": attempt_id,
                "runtime": "codex_local",
                "agent_id": started.agent_id,
                "description": started.description,
                "previous_output": started.execution_output.as_deref().unwrap_or("")
            }),
        );
        if let Err(error) = pipe.write_message(&request) {
            let reason = format!("Could not send task to Worker: {error}");
            let _ = task_service.mark_execution_failed_with_error(&started.id, &reason);
            return Err(reason);
        }
        *core_sequence = core_sequence
            .checked_add(1)
            .ok_or_else(|| "Core protocol sequence exhausted".to_owned())?;

        let response = match pipe
            .read_message_timeout_with_cancel(EXECUTION_RESPONSE_TIMEOUT, || {
                SHUTDOWN_REQUESTED.load(Ordering::Acquire)
            }) {
            Ok(response) => response,
            Err(error) => {
                let reason = if SHUTDOWN_REQUESTED.load(Ordering::Acquire) {
                    "Desktop shutdown interrupted the Codex Local task.".to_owned()
                } else {
                    format!("Worker did not return an execution result: {error}")
                };
                let _ = task_service.mark_execution_failed_with_error(&started.id, &reason);
                return Err(reason);
            }
        };
        pipe.verify_peer_process_id(worker_pid)
            .map_err(|error| format!("revalidate Worker PID after task execution: {error}"))?;

        let outcome = validate_attempt_result(
            &response,
            session_id,
            *worker_sequence,
            &started.id,
            &attempt_id,
        )?;
        *worker_sequence = worker_sequence
            .checked_add(1)
            .ok_or_else(|| "Worker protocol sequence exhausted".to_owned())?;

        match outcome {
            Ok(output) => {
                task_service
                    .mark_execution_succeeded_with_output(&started.id, output)
                    .map_err(|error| error.to_string())?;
            }
            Err(error_message) => {
                task_service
                    .mark_execution_failed_with_error(&started.id, error_message)
                    .map_err(|error| error.to_string())?;
            }
        }

        // A bounded model request can outlast the idle heartbeat lease. The
        // authenticated result refreshes the lease before another dispatch.
        supervisor
            .record_heartbeat(generation, worker_pid, session_id, Instant::now())
            .map_err(|error| error.to_string())?;
        if !supervisor.can_dispatch_at(Instant::now()) {
            return Err("Worker dispatch lease was not restored after task execution".to_owned());
        }

        Ok(true)
    }

    fn validate_attempt_result(
        message: &MessageEnvelope,
        session_id: &str,
        expected_sequence: u64,
        expected_task_id: &str,
        expected_attempt_id: &str,
    ) -> Result<Result<String, String>, String> {
        if message.protocol_version != PROTOCOL_VERSION
            || message.session_id != session_id
            || message.sequence != expected_sequence
        {
            return Err("Worker task result did not match the active protocol session".to_owned());
        }

        let payload = message
            .payload
            .as_object()
            .ok_or_else(|| "Worker task result payload is not an object".to_owned())?;
        if payload.get("task_id").and_then(Value::as_str) != Some(expected_task_id)
            || payload.get("attempt_id").and_then(Value::as_str) != Some(expected_attempt_id)
        {
            return Err(
                "Worker task result does not match the dispatched task and attempt".to_owned(),
            );
        }

        match message.kind.as_str() {
            "ATTEMPT_RESULT" => {
                if payload.len() != 3 {
                    return Err("Worker success result contains unexpected fields".to_owned());
                }
                let output = payload
                    .get("output")
                    .and_then(Value::as_str)
                    .filter(|value| !value.trim().is_empty() && value.chars().count() <= 100_000)
                    .ok_or_else(|| "Worker returned empty or oversized output".to_owned())?;
                Ok(Ok(output.to_owned()))
            }
            "ATTEMPT_FAILED" => {
                if payload.len() != 3 {
                    return Err("Worker failure result contains unexpected fields".to_owned());
                }
                let error = payload
                    .get("error_message")
                    .and_then(Value::as_str)
                    .filter(|value| !value.trim().is_empty() && value.chars().count() <= 8_000)
                    .ok_or_else(|| "Worker returned an invalid error detail".to_owned())?;
                Ok(Err(error.to_owned()))
            }
            other => Err(format!(
                "Worker returned unsupported task result kind: {other}"
            )),
        }
    }

    fn shutdown_worker(
        supervisor: &mut WorkerSupervisor,
        child: &mut ChildGuard,
        pipe: &mut PipeConnection,
        session_id: &str,
        sequence: u64,
    ) -> Result<(), String> {
        supervisor
            .begin_shutdown()
            .map_err(|error| error.to_string())?;
        pipe.write_message(&envelope(session_id, sequence, "SHUTDOWN", json!({})))
            .map_err(|error| format!("send Worker shutdown: {error}"))?;

        match child.wait_until_exit(SHUTDOWN_GRACE) {
            Ok(Some(status)) if status.success() => {}
            Ok(Some(status)) => {
                return Err(format!("Worker shutdown returned {status}"));
            }
            Ok(None) => {
                child.terminate();
                return Err("Worker did not exit within the graceful shutdown window".to_owned());
            }
            Err(error) => {
                child.terminate();
                return Err(format!("wait for Worker shutdown: {error}"));
            }
        }

        supervisor
            .shutdown_complete()
            .map_err(|error| error.to_string())?;
        Ok(())
    }

    fn envelope(session_id: &str, sequence: u64, kind: &str, payload: Value) -> MessageEnvelope {
        MessageEnvelope {
            protocol_version: PROTOCOL_VERSION,
            message_id: format!("{}-{sequence}", kind.to_ascii_lowercase()),
            session_id: session_id.to_owned(),
            sequence,
            kind: kind.to_owned(),
            payload,
        }
    }

    fn validate_pong(
        message: &MessageEnvelope,
        session_id: &str,
        expected_sequence: u64,
        ping_sequence: u64,
        worker_pid: u32,
    ) -> Result<(), String> {
        if message.protocol_version != PROTOCOL_VERSION
            || message.session_id != session_id
            || message.sequence != expected_sequence
            || message.kind != "PONG"
        {
            return Err("Worker heartbeat envelope did not match the active session".to_owned());
        }

        let payload = message
            .payload
            .as_object()
            .ok_or_else(|| "Worker PONG payload is not an object".to_owned())?;
        if payload.len() != 2
            || payload.get("ping_sequence").and_then(Value::as_u64) != Some(ping_sequence)
            || payload.get("process_id").and_then(Value::as_u64) != Some(worker_pid as u64)
        {
            return Err("Worker PONG did not acknowledge the expected ping and PID".to_owned());
        }
        Ok(())
    }

    fn create_kill_on_close_job(child: &Child) -> io::Result<OwnedHandle> {
        use windows_sys::Win32::System::JobObjects::{
            AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
            SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
            JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
        };

        // SAFETY: null attributes and name request a private unnamed Job Object.
        let raw_job = unsafe { CreateJobObjectW(std::ptr::null(), std::ptr::null()) };
        if raw_job.is_null() {
            return Err(io::Error::last_os_error());
        }

        // SAFETY: raw_job is a newly created, uniquely owned Windows handle.
        let job = unsafe { OwnedHandle::from_raw_handle(raw_job as RawHandle) };
        let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;

        // SAFETY: limits is initialized and remains alive for the duration of
        // the call; the structure size matches JobObjectExtendedLimitInformation.
        let configured = unsafe {
            SetInformationJobObject(
                job.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE,
                JobObjectExtendedLimitInformation,
                (&limits as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast::<c_void>(),
                std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
            )
        };
        if configured == 0 {
            return Err(io::Error::last_os_error());
        }

        // SAFETY: Child owns a live process handle with assignment rights;
        // the Job Object handle is live and configured above.
        let assigned = unsafe {
            AssignProcessToJobObject(
                job.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE,
                child.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE,
            )
        };
        if assigned == 0 {
            return Err(io::Error::last_os_error());
        }

        Ok(job)
    }

    struct ChildGuard {
        child: Child,
        // Closing the Core's final Job Object handle terminates a Worker that
        // would otherwise survive an abrupt Core crash or forced exit.
        _job: OwnedHandle,
        exited: bool,
    }

    impl ChildGuard {
        fn new(mut child: Child) -> io::Result<Self> {
            let job = match create_kill_on_close_job(&child) {
                Ok(job) => job,
                Err(error) => {
                    let _ = child.kill();
                    let _ = child.wait();
                    return Err(error);
                }
            };

            Ok(Self {
                child,
                _job: job,
                exited: false,
            })
        }

        fn try_wait(&mut self) -> io::Result<Option<ExitStatus>> {
            let status = self.child.try_wait()?;
            if status.is_some() {
                self.exited = true;
            }
            Ok(status)
        }

        fn wait_until_exit(&mut self, timeout: Duration) -> io::Result<Option<ExitStatus>> {
            let started = Instant::now();
            loop {
                if let Some(status) = self.try_wait()? {
                    return Ok(Some(status));
                }
                if started.elapsed() >= timeout {
                    return Ok(None);
                }
                thread::sleep(Duration::from_millis(50));
            }
        }

        fn terminate(&mut self) {
            if !self.exited {
                let _ = self.child.kill();
                let _ = self.child.wait();
                self.exited = true;
            }
        }
    }

    impl Drop for ChildGuard {
        fn drop(&mut self) {
            self.terminate();
        }
    }

    #[cfg(test)]
    mod tests {
        use super::create_kill_on_close_job;
        use std::{
            process::{Command, Stdio},
            thread,
            time::{Duration, Instant},
        };

        #[test]
        fn closing_the_core_job_handle_terminates_the_worker_child() {
            let mut child = Command::new("cmd.exe")
                .args(["/C", "ping -n 30 127.0.0.1 > NUL"])
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .expect("start long-running test child");

            let job = create_kill_on_close_job(&child)
                .expect("assign test child to a kill-on-close Job Object");

            // Simulates the Core process losing its final Job Object handle.
            drop(job);

            let deadline = Instant::now() + Duration::from_secs(5);
            loop {
                if child
                    .try_wait()
                    .expect("query test child exit state")
                    .is_some()
                {
                    break;
                }

                assert!(
                    Instant::now() < deadline,
                    "Worker child remained alive after the Core Job Object handle closed"
                );
                thread::sleep(Duration::from_millis(50));
            }
        }
    }
}

#[cfg(windows)]
pub fn start_core_worker_supervisor(
    task_service: std::sync::Arc<
        crate::tasks::service::TaskService<crate::tasks::sqlite::SqliteTaskRepository>,
    >,
) {
    windows_runtime::start_core_worker_supervisor(task_service)
}

#[cfg(not(windows))]
pub fn start_core_worker_supervisor(
    _task_service: std::sync::Arc<
        crate::tasks::service::TaskService<crate::tasks::sqlite::SqliteTaskRepository>,
    >,
) {
}

#[cfg(windows)]
pub fn request_shutdown() {
    windows_runtime::request_shutdown()
}

#[cfg(not(windows))]
pub fn request_shutdown() {}

#[cfg(windows)]
pub fn stop_core_worker_supervisor() {
    windows_runtime::stop_core_worker_supervisor()
}

#[cfg(not(windows))]
pub fn stop_core_worker_supervisor() {}

#[cfg(windows)]
pub fn restart_core_worker_supervisor(
    task_service: std::sync::Arc<
        crate::tasks::service::TaskService<crate::tasks::sqlite::SqliteTaskRepository>,
    >,
) -> Result<(), String> {
    windows_runtime::restart_core_worker_supervisor(task_service)
}

#[cfg(not(windows))]
pub fn restart_core_worker_supervisor(
    _task_service: std::sync::Arc<
        crate::tasks::service::TaskService<crate::tasks::sqlite::SqliteTaskRepository>,
    >,
) -> Result<(), String> {
    Err("Execution Worker restart is available only in the Windows desktop app".to_owned())
}

#[cfg(windows)]
pub fn run_worker_process(args: &[std::ffi::OsString]) -> i32 {
    windows_runtime::run_worker_process(args)
}

#[cfg(not(windows))]
pub fn run_worker_process(_args: &[std::ffi::OsString]) -> i32 {
    1
}
