#![cfg(windows)]

use std::{
    process::{Child, Command, Stdio},
    sync::mpsc::{self, RecvTimeoutError},
    thread,
    time::{Duration, Instant},
};

use serde_json::{json, Value};

use crate::{
    permissions::policy::PolicyDecision,
    protocol::{
        handshake::HandshakeServer,
        message::{MessageEnvelope, PROTOCOL_VERSION},
        windows_pipe::{create_instance, current_process_id, PipeConnection, PipeError},
    },
    worker::supervisor::{
        WorkerSupervisor, DEFAULT_HEARTBEAT_TIMEOUT, MAX_RESTARTS,
    },
    APP_SHUTTING_DOWN, WORKER_STATUS,
};

const START_TIMEOUT: Duration = Duration::from_secs(10);
const HEARTBEAT_INTERVAL: Duration = Duration::from_secs(5);
const HEARTBEAT_POLL: Duration = Duration::from_millis(250);
const SHUTDOWN_TIMEOUT: Duration = Duration::from_secs(3);

const STATUS_STARTING: u8 = 1;
const STATUS_READY: u8 = 2;
const STATUS_DEGRADED: u8 = 3;
const STATUS_STOPPED: u8 = 4;

enum AttemptResult {
    Restart(String),
    Stopped,
}

struct ChildGuard(Child);

impl ChildGuard {
    fn id(&self) -> u32 {
        self.0.id()
    }

    fn try_wait(&mut self) -> std::io::Result<Option<std::process::ExitStatus>> {
        self.0.try_wait()
    }

    fn terminate(&mut self) {
        if matches!(self.0.try_wait(), Ok(None)) {
            let _ = self.0.kill();
        }
        let _ = self.0.wait();
    }

    fn wait_for_exit(&mut self, timeout: Duration) -> std::io::Result<bool> {
        let deadline = Instant::now() + timeout;
        loop {
            if self.0.try_wait()?.is_some() {
                return Ok(true);
            }
            if Instant::now() >= deadline {
                return Ok(false);
            }
            thread::sleep(Duration::from_millis(50));
        }
    }
}

impl Drop for ChildGuard {
    fn drop(&mut self) {
        self.terminate();
    }
}

pub fn start() -> Result<(), String> {
    thread::Builder::new()
        .name("avp-worker-supervisor".to_owned())
        .spawn(supervisor_loop)
        .map(|_| ())
        .map_err(|error| format!("could not start Worker supervisor thread: {error}"))
}

fn supervisor_loop() {
    let mut supervisor = WorkerSupervisor::new(DEFAULT_HEARTBEAT_TIMEOUT);

    while !APP_SHUTTING_DOWN.load(std::sync::atomic::Ordering::Acquire) {
        let generation = match supervisor.begin_start() {
            Ok(generation) => generation,
            Err(error) => {
                eprintln!("AVP Worker supervisor stopped: {error}");
                WORKER_STATUS.store(STATUS_DEGRADED, std::sync::atomic::Ordering::Release);
                return;
            }
        };

        WORKER_STATUS.store(STATUS_STARTING, std::sync::atomic::Ordering::Release);
        match run_one_attempt(&mut supervisor, generation) {
            Ok(AttemptResult::Stopped) => {
                WORKER_STATUS.store(STATUS_STOPPED, std::sync::atomic::Ordering::Release);
                return;
            }
            Ok(AttemptResult::Restart(reason)) | Err(reason) => {
                let _ = supervisor.record_failure(generation, reason.clone());
                WORKER_STATUS.store(STATUS_DEGRADED, std::sync::atomic::Ordering::Release);
                eprintln!("AVP Worker attempt failed: {reason}");

                if supervisor.restart_count() >= MAX_RESTARTS {
                    eprintln!("AVP Worker reached the bounded restart limit");
                    return;
                }

                let backoff = Duration::from_secs(1_u64 << supervisor.restart_count());
                let deadline = Instant::now() + backoff;
                while Instant::now() < deadline
                    && !APP_SHUTTING_DOWN.load(std::sync::atomic::Ordering::Acquire)
                {
                    thread::sleep(Duration::from_millis(100));
                }
            }
        }
    }

    WORKER_STATUS.store(STATUS_STOPPED, std::sync::atomic::Ordering::Release);
}

fn run_one_attempt(
    supervisor: &mut WorkerSupervisor,
    generation: u64,
) -> Result<AttemptResult, String> {
    let (server, session_id, nonce) =
        create_instance().map_err(|error| format!("could not create the Worker pipe: {error}"))?;

    let executable = std::env::current_exe()
        .map_err(|error| format!("could not resolve the desktop executable: {error}"))?;
    let core_pid = current_process_id();

    let mut command = Command::new(executable);
    command
        .arg("--avp-internal-worker")
        .arg("--pipe")
        .arg(server.pipe_name())
        .arg("--core-pid")
        .arg(core_pid.to_string())
        .arg("--session-id")
        .arg(&session_id)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    use std::os::windows::process::CommandExt;
    command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW

    let child = command
        .spawn()
        .map_err(|error| format!("could not spawn the Worker process: {error}"))?;
    let mut child = ChildGuard(child);
    let worker_pid = child.id();

    supervisor
        .process_spawned(generation, worker_pid)
        .map_err(|error| error.to_string())?;

    let mut connection = server
        .accept(worker_pid, START_TIMEOUT)
        .map_err(|error| format!("Worker pipe accept failed: {error}"))?;

    let mut handshake = HandshakeServer::new(worker_pid, session_id.clone(), nonce)
        .map_err(|error| format!("could not initialize Worker handshake: {error}"))?;

    let hello = connection
        .read_message()
        .map_err(|error| format!("could not read Worker HELLO: {error}"))?;
    let challenge = handshake
        .accept_hello(&hello, connection.peer_process_id())
        .map_err(|error| format!("Worker HELLO was rejected: {error}"))?;
    connection
        .write_message(&challenge)
        .map_err(|error| format!("could not send Core challenge: {error}"))?;

    let proof = connection
        .read_message()
        .map_err(|error| format!("could not read Worker proof: {error}"))?;
    let accepted = handshake
        .accept_proof(&proof, connection.peer_process_id())
        .map_err(|error| format!("Worker proof was rejected: {error}"))?;
    connection
        .write_message(&accepted)
        .map_err(|error| format!("could not accept Worker session: {error}"))?;

    let ready = connection
        .read_message()
        .map_err(|error| format!("could not read Worker READY: {error}"))?;
    handshake
        .accept_ready(&ready, connection.peer_process_id())
        .map_err(|error| format!("Worker READY was rejected: {error}"))?;

    if !handshake.is_accepted() {
        return Err("Worker handshake did not reach the accepted state".to_owned());
    }

    supervisor
        .handshake_accepted(generation, worker_pid, session_id.clone(), Instant::now())
        .map_err(|error| error.to_string())?;
    WORKER_STATUS.store(STATUS_READY, std::sync::atomic::Ordering::Release);

    let reader = connection
        .try_clone()
        .map_err(|error| format!("could not clone the Worker pipe for monitoring: {error}"))?;
    let (sender, receiver) = mpsc::channel();
    thread::Builder::new()
        .name("avp-worker-pipe-reader".to_owned())
        .spawn(move || read_worker_messages(reader, sender))
        .map_err(|error| format!("could not start Worker pipe reader: {error}"))?;

    monitor_ready_worker(
        &mut child,
        &mut connection,
        &receiver,
        supervisor,
        generation,
        worker_pid,
        &session_id,
    )
}

fn read_worker_messages(
    mut connection: PipeConnection,
    sender: mpsc::Sender<Result<MessageEnvelope, String>>,
) {
    loop {
        let result = connection
            .read_message()
            .map_err(|error| format!("Worker pipe read failed: {error}"));
        let finished = result.is_err();
        if sender.send(result).is_err() || finished {
            return;
        }
    }
}

fn monitor_ready_worker(
    child: &mut ChildGuard,
    connection: &mut PipeConnection,
    receiver: &mpsc::Receiver<Result<MessageEnvelope, String>>,
    supervisor: &mut WorkerSupervisor,
    generation: u64,
    worker_pid: u32,
    session_id: &str,
) -> Result<AttemptResult, String> {
    let mut core_sequence = 3_u64;
    let mut worker_sequence = 4_u64;
    let mut pending_ping: Option<(u64, Instant)> = None;
    let mut last_heartbeat = Instant::now() - HEARTBEAT_INTERVAL;

    loop {
        if APP_SHUTTING_DOWN.load(std::sync::atomic::Ordering::Acquire) {
            supervisor
                .begin_shutdown()
                .map_err(|error| error.to_string())?;
            let shutdown = envelope(
                &format!("core-shutdown-{core_sequence}"),
                session_id,
                core_sequence,
                "SHUTDOWN",
                json!({ "reason": "core_exit" }),
            );
            connection
                .write_message(&shutdown)
                .map_err(|error| format!("could not send Worker shutdown: {error}"))?;

            let response = receiver
                .recv_timeout(SHUTDOWN_TIMEOUT)
                .map_err(|error| format!("Worker shutdown acknowledgement timed out: {error}"))?
                .map_err(|error| format!("Worker pipe closed during shutdown: {error}"))?;
            validate_incoming(
                &response,
                "WORKER_STATUS",
                session_id,
                worker_sequence,
                worker_pid,
            )?;
            if response.payload.get("status").and_then(Value::as_str) != Some("stopped") {
                return Err("Worker did not acknowledge a stopped state".to_owned());
            }

            if !child
                .wait_for_exit(SHUTDOWN_TIMEOUT)
                .map_err(|error| format!("could not wait for Worker exit: {error}"))?
            {
                child.terminate();
                return Err("Worker did not exit within the graceful shutdown deadline".to_owned());
            }

            supervisor
                .shutdown_complete()
                .map_err(|error| error.to_string())?;
            return Ok(AttemptResult::Stopped);
        }

        let now = Instant::now();
        if pending_ping.is_none() && now.duration_since(last_heartbeat) >= HEARTBEAT_INTERVAL {
            let ping = envelope(
                &format!("core-ping-{core_sequence}"),
                session_id,
                core_sequence,
                "PING",
                json!({ "sent_at_ms": now.elapsed().as_millis() as u64 }),
            );
            connection
                .write_message(&ping)
                .map_err(|error| format!("could not send Worker heartbeat: {error}"))?;
            pending_ping = Some((core_sequence, now));
            core_sequence = core_sequence
                .checked_add(1)
                .ok_or_else(|| "Core message sequence is exhausted".to_owned())?;
        }

        if pending_ping
            .is_some_and(|(_, sent_at)| now.duration_since(sent_at) > DEFAULT_HEARTBEAT_TIMEOUT)
        {
            return Err("Worker heartbeat timed out".to_owned());
        }

        if let Some(exit) = child
            .try_wait()
            .map_err(|error| format!("could not inspect Worker process: {error}"))?
        {
            return Err(format!("Worker process exited unexpectedly ({exit})"));
        }

        match receiver.recv_timeout(HEARTBEAT_POLL) {
            Ok(Ok(message)) => {
                let expected_sequence = worker_sequence;
                validate_incoming(
                    &message,
                    "PONG",
                    session_id,
                    expected_sequence,
                    worker_pid,
                )?;
                worker_sequence = worker_sequence
                    .checked_add(1)
                    .ok_or_else(|| "Worker message sequence is exhausted".to_owned())?;

                if pending_ping.take().is_none() {
                    return Err("Worker sent an unsolicited heartbeat response".to_owned());
                }

                let heartbeat_time = Instant::now();
                supervisor
                    .record_heartbeat(
                        generation,
                        worker_pid,
                        session_id,
                        heartbeat_time,
                    )
                    .map_err(|error| error.to_string())?;
                if !supervisor.check_heartbeat(heartbeat_time) {
                    return Err("Worker heartbeat state became stale".to_owned());
                }
                last_heartbeat = heartbeat_time;
            }
            Ok(Err(error)) => return Err(error),
            Err(RecvTimeoutError::Disconnected) => {
                return Err("Worker pipe reader disconnected".to_owned())
            }
            Err(RecvTimeoutError::Timeout) => {}
        }
    }
}

fn validate_incoming(
    message: &MessageEnvelope,
    expected_kind: &str,
    session_id: &str,
    expected_sequence: u64,
    expected_worker_pid: u32,
) -> Result<(), String> {
    if message.protocol_version != PROTOCOL_VERSION {
        return Err("Worker protocol version mismatch".to_owned());
    }
    if message.kind != expected_kind {
        return Err(format!(
            "expected Worker message {expected_kind}, received {}",
            message.kind
        ));
    }
    if message.session_id != session_id || message.sequence != expected_sequence {
        return Err("Worker session or sequence validation failed".to_owned());
    }
    let process_id = message
        .payload
        .get("process_id")
        .and_then(Value::as_u64)
        .ok_or_else(|| "Worker response does not contain a process ID".to_owned())?;
    if process_id != u64::from(expected_worker_pid) {
        return Err("Worker response process ID does not match the spawned process".to_owned());
    }
    Ok(())
}

fn envelope(
    message_id: &str,
    session_id: &str,
    sequence: u64,
    kind: &str,
    payload: Value,
) -> MessageEnvelope {
    MessageEnvelope {
        protocol_version: PROTOCOL_VERSION,
        message_id: message_id.to_owned(),
        session_id: session_id.to_owned(),
        sequence,
        kind: kind.to_owned(),
        payload,
    }
}
