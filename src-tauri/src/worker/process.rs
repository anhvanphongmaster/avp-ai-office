#![cfg(windows)]

use std::{ffi::OsString, time::Duration};

use serde_json::{json, Value};

use crate::protocol::{
    handshake::HandshakeClient,
    message::{MessageEnvelope, PROTOCOL_VERSION},
    windows_pipe::{connect_worker, PipeConnection, PipeError},
};

const BOOTSTRAP_SESSION_ID: &str = "bootstrap";

#[derive(Debug)]
struct WorkerLaunchArgs {
    pipe_name: String,
    core_process_id: u32,
    session_id: String,
}

impl WorkerLaunchArgs {
    fn parse(args: &[OsString]) -> Result<Self, String> {
        let mut pipe_name = None;
        let mut core_process_id = None;
        let mut session_id = None;

        let mut index = 0;
        while index < args.len() {
            let key = args[index]
                .to_str()
                .ok_or_else(|| "Worker argument key is not valid UTF-8".to_owned())?;
            let value = args
                .get(index + 1)
                .and_then(|value| value.to_str())
                .ok_or_else(|| format!("Worker argument {key} has no value"))?;

            match key {
                "--pipe" if pipe_name.is_none() => pipe_name = Some(value.to_owned()),
                "--core-pid" if core_process_id.is_none() => {
                    let parsed = value
                        .parse::<u32>()
                        .map_err(|_| "Worker Core PID is invalid".to_owned())?;
                    if parsed == 0 {
                        return Err("Worker Core PID must be nonzero".to_owned());
                    }
                    core_process_id = Some(parsed);
                }
                "--session-id" if session_id.is_none() => {
                    if !valid_identifier(value) || value == BOOTSTRAP_SESSION_ID {
                        return Err("Worker session ID is invalid".to_owned());
                    }
                    session_id = Some(value.to_owned());
                }
                _ => return Err(format!("Worker argument {key} is unknown or duplicated")),
            }
            index += 2;
        }

        if args.len() != 6 {
            return Err(
                "Worker launch requires exactly --pipe, --core-pid and --session-id".to_owned(),
            );
        }

        Ok(Self {
            pipe_name: pipe_name.ok_or_else(|| "Worker pipe name is missing".to_owned())?,
            core_process_id: core_process_id
                .ok_or_else(|| "Worker Core PID is missing".to_owned())?,
            session_id: session_id.ok_or_else(|| "Worker session ID is missing".to_owned())?,
        })
    }
}

/// Entry point used by the desktop executable's private Worker mode.
/// The Worker authenticates the Core control channel and executes only explicitly
/// dispatched, text-only OpenAI tasks. It has no app, file, browser, or GUI tools.
pub fn run_worker_process(args: &[OsString]) -> i32 {
    match run_worker(args) {
        Ok(()) => 0,
        Err(error) => {
            eprintln!("AVP AI OFFICE Worker stopped: {error}");
            1
        }
    }
}

fn run_worker(args: &[OsString]) -> Result<(), String> {
    let launch = WorkerLaunchArgs::parse(args)?;
    let mut connection = connect_worker(
        &launch.pipe_name,
        launch.core_process_id,
        Duration::from_secs(10),
    )
    .map_err(|error| format!("could not connect to Core: {error}"))?;

    let worker_pid = crate::protocol::windows_pipe::current_process_id();
    let mut handshake = HandshakeClient::new(worker_pid).map_err(|error| error.to_string())?;

    let hello = handshake.hello().map_err(|error| error.to_string())?;
    connection
        .write_message(&hello)
        .map_err(format_pipe_error)?;

    let challenge = connection
        .read_message_timeout(Duration::from_secs(8))
        .map_err(format_pipe_error)?;
    connection
        .verify_peer_process_id(launch.core_process_id)
        .map_err(format_pipe_error)?;
    let proof = handshake
        .accept_challenge(&challenge)
        .map_err(|error| format!("Core challenge rejected: {error}"))?;
    if handshake.session_id() != Some(launch.session_id.as_str()) {
        return Err("Core challenge session ID does not match Worker launch context".to_owned());
    }
    connection
        .write_message(&proof)
        .map_err(format_pipe_error)?;

    let accepted = connection
        .read_message_timeout(Duration::from_secs(8))
        .map_err(format_pipe_error)?;
    connection
        .verify_peer_process_id(launch.core_process_id)
        .map_err(format_pipe_error)?;
    let ready = handshake
        .accept_session_accepted(&accepted)
        .map_err(|error| format!("Core session acceptance rejected: {error}"))?;
    connection
        .write_message(&ready)
        .map_err(format_pipe_error)?;
    handshake
        .mark_ready_sent()
        .map_err(|error| error.to_string())?;

    run_control_loop(
        connection,
        &launch.session_id,
        worker_pid,
        launch.core_process_id,
    )
}

fn run_control_loop(
    mut connection: PipeConnection,
    session_id: &str,
    worker_pid: u32,
    expected_core_pid: u32,
) -> Result<(), String> {
    let mut expected_core_sequence = 3_u64;
    let mut next_worker_sequence = 4_u64;

    loop {
        let incoming = connection
            .read_message_timeout(Duration::from_secs(15))
            .map_err(format_pipe_error)?;
        connection
            .verify_peer_process_id(expected_core_pid)
            .map_err(format_pipe_error)?;
        let expected_kind = match incoming.kind.as_str() {
            "PING" => "PING",
            "SHUTDOWN" => "SHUTDOWN",
            "EXECUTE_ATTEMPT" => "EXECUTE_ATTEMPT",
            _ => {
                return Err(format!(
                    "Core sent an unsupported message kind: {}",
                    incoming.kind
                ))
            }
        };
        validate_message(&incoming, expected_kind, session_id, expected_core_sequence)?;
        expected_core_sequence = expected_core_sequence
            .checked_add(1)
            .ok_or_else(|| "Core message sequence is exhausted".to_owned())?;

        match incoming.kind.as_str() {
            "PING" => {
                let payload = incoming
                    .payload
                    .as_object()
                    .ok_or_else(|| "Core PING payload is not an object".to_owned())?;
                if payload.len() != 1
                    || payload.get("ping_sequence").and_then(Value::as_u64)
                        != Some(incoming.sequence)
                {
                    return Err("Core PING payload did not match its sequence".to_owned());
                }

                let response = message(
                    &format!("worker-pong-{next_worker_sequence}"),
                    session_id,
                    next_worker_sequence,
                    "PONG",
                    json!({
                        "ping_sequence": incoming.sequence,
                        "process_id": worker_pid
                    }),
                );
                connection
                    .write_message(&response)
                    .map_err(format_pipe_error)?;
                next_worker_sequence = next_worker_sequence
                    .checked_add(1)
                    .ok_or_else(|| "Worker message sequence is exhausted".to_owned())?;
            }
            "SHUTDOWN" => {
                if incoming
                    .payload
                    .as_object()
                    .is_none_or(|payload| !payload.is_empty())
                {
                    return Err("Core SHUTDOWN payload is invalid".to_owned());
                }
                return Ok(());
            }
            "EXECUTE_ATTEMPT" => {
                let payload = incoming
                    .payload
                    .as_object()
                    .ok_or_else(|| "Core execution payload is not an object".to_owned())?;
                if payload.len() != 6 {
                    return Err(
                        "Core execution payload contains missing or unexpected fields".to_owned(),
                    );
                }

                let task_id = payload
                    .get("task_id")
                    .and_then(Value::as_str)
                    .filter(|value| valid_identifier(value))
                    .ok_or_else(|| "Core execution task ID is invalid".to_owned())?;
                let attempt_id = payload
                    .get("attempt_id")
                    .and_then(Value::as_str)
                    .filter(|value| valid_identifier(value))
                    .ok_or_else(|| "Core execution attempt ID is invalid".to_owned())?;
                let runtime = payload
                    .get("runtime")
                    .and_then(Value::as_str)
                    .ok_or_else(|| "Core execution runtime is missing".to_owned())?;
                if runtime != "open_ai_api" && runtime != "codex_local" {
                    return Err(format!("Worker does not support runtime: {runtime}"));
                }
                let agent_id = payload
                    .get("agent_id")
                    .and_then(Value::as_str)
                    .ok_or_else(|| "Core execution Agent ID is missing".to_owned())?;
                let description = payload
                    .get("description")
                    .and_then(Value::as_str)
                    .filter(|value| !value.trim().is_empty() && value.chars().count() <= 20_000)
                    .ok_or_else(|| "Core execution description is invalid".to_owned())?;
                let previous_output = payload
                    .get("previous_output")
                    .and_then(Value::as_str)
                    .filter(|value| value.chars().count() <= 100_000)
                    .filter(|value| !value.trim().is_empty());

                let execution_result = match runtime {
                    "open_ai_api" => {
                        crate::openai::execute_task(agent_id, description, previous_output)
                    }
                    "codex_local" => {
                        crate::codex::execute_task(agent_id, description, previous_output)
                    }
                    _ => Err(format!("Worker does not support runtime: {runtime}")),
                };
                let (kind, result_payload) = match execution_result {
                    Ok(output) => (
                        "ATTEMPT_RESULT",
                        json!({
                            "task_id": task_id,
                            "attempt_id": attempt_id,
                            "output": output
                        }),
                    ),
                    Err(error) => (
                        "ATTEMPT_FAILED",
                        json!({
                            "task_id": task_id,
                            "attempt_id": attempt_id,
                            "error_message": error.chars().take(8_000).collect::<String>()
                        }),
                    ),
                };

                let response = message(
                    &format!(
                        "worker-{}-{}",
                        kind.to_ascii_lowercase(),
                        next_worker_sequence
                    ),
                    session_id,
                    next_worker_sequence,
                    kind,
                    result_payload,
                );
                connection
                    .write_message(&response)
                    .map_err(format_pipe_error)?;
                next_worker_sequence = next_worker_sequence
                    .checked_add(1)
                    .ok_or_else(|| "Worker message sequence is exhausted".to_owned())?;
            }
            _ => unreachable!("message kinds were validated before dispatch"),
        }
    }
}

fn message(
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

fn validate_message(
    message: &MessageEnvelope,
    expected_kind: &str,
    expected_session_id: &str,
    expected_sequence: u64,
) -> Result<(), String> {
    if message.protocol_version != PROTOCOL_VERSION {
        return Err("Core protocol version is unsupported".to_owned());
    }
    if message.kind != expected_kind {
        return Err(format!(
            "expected message {expected_kind}, received {}",
            message.kind
        ));
    }
    if message.session_id != expected_session_id {
        return Err("Core message session ID does not match this Worker instance".to_owned());
    }
    if message.sequence != expected_sequence {
        return Err(format!(
            "Core message sequence mismatch: expected {expected_sequence}, received {}",
            message.sequence
        ));
    }
    Ok(())
}

fn valid_identifier(value: &str) -> bool {
    !value.is_empty()
        && value != BOOTSTRAP_SESSION_ID
        && value.len() <= 128
        && value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
}
fn format_pipe_error(error: PipeError) -> String {
    error.to_string()
}

#[cfg(test)]
mod tests {
    use super::{run_control_loop, valid_identifier, WorkerLaunchArgs, BOOTSTRAP_SESSION_ID};
    use crate::protocol::{
        message::{MessageEnvelope, PROTOCOL_VERSION},
        windows_pipe::{connect_worker, create_instance, current_process_id},
    };
    use serde_json::json;
    use std::{ffi::OsString, thread, time::Duration};

    #[test]
    fn parses_only_the_expected_worker_arguments() {
        let args = [
            OsString::from("--pipe"),
            OsString::from(r"\\.\pipe\AVP_AI_OFFICE_0123456789abcdef"),
            OsString::from("--core-pid"),
            OsString::from("1234"),
            OsString::from("--session-id"),
            OsString::from("0123456789abcdef0123456789abcdef"),
        ];
        let parsed = WorkerLaunchArgs::parse(&args).unwrap();
        assert_eq!(parsed.core_process_id, 1234);
        assert_eq!(parsed.session_id, "0123456789abcdef0123456789abcdef");
    }

    #[test]
    fn rejects_duplicate_or_unknown_worker_arguments() {
        let args = [
            OsString::from("--pipe"),
            OsString::from("pipe"),
            OsString::from("--pipe"),
            OsString::from("other"),
            OsString::from("--core-pid"),
            OsString::from("1234"),
        ];
        assert!(WorkerLaunchArgs::parse(&args).is_err());
    }

    #[test]
    fn rejects_bootstrap_as_a_worker_session_identifier() {
        assert!(!valid_identifier(""));
        assert!(valid_identifier("session-01"));
        assert!(!valid_identifier(BOOTSTRAP_SESSION_ID));
    }

    #[test]
    fn control_loop_answers_ping_and_exits_on_shutdown() {
        let (server, _session_id, _nonce) = create_instance().unwrap();
        let pipe_name = server.pipe_name().to_owned();
        let process_id = current_process_id();
        let worker_pipe_name = pipe_name.clone();

        let worker = thread::spawn(move || {
            let connection =
                connect_worker(&worker_pipe_name, process_id, Duration::from_secs(5)).unwrap();
            run_control_loop(connection, "session-control-test", process_id, process_id)
        });

        let mut core = server.accept(process_id, Duration::from_secs(5)).unwrap();
        assert_eq!(core.verify_peer_process_id(process_id).unwrap(), process_id);

        let ping = MessageEnvelope {
            protocol_version: PROTOCOL_VERSION,
            message_id: "core-ping-3".to_owned(),
            session_id: "session-control-test".to_owned(),
            sequence: 3,
            kind: "PING".to_owned(),
            payload: json!({ "ping_sequence": 3 }),
        };
        core.write_message(&ping).unwrap();

        let pong = core.read_message_timeout(Duration::from_secs(5)).unwrap();
        assert_eq!(pong.kind, "PONG");
        assert_eq!(pong.sequence, 4);
        assert_eq!(pong.session_id, "session-control-test");
        assert_eq!(pong.payload["ping_sequence"], 3);
        assert_eq!(pong.payload["process_id"], process_id);

        let shutdown = MessageEnvelope {
            protocol_version: PROTOCOL_VERSION,
            message_id: "core-shutdown-4".to_owned(),
            session_id: "session-control-test".to_owned(),
            sequence: 4,
            kind: "SHUTDOWN".to_owned(),
            payload: json!({}),
        };
        core.write_message(&shutdown).unwrap();

        worker.join().unwrap().unwrap();
    }

    #[test]
    fn rejects_missing_or_extra_worker_launch_arguments() {
        assert!(WorkerLaunchArgs::parse(&[]).is_err());

        let args = [
            OsString::from("--pipe"),
            OsString::from(r"\\.\pipe\AVP_AI_OFFICE_0123456789abcdef"),
            OsString::from("--core-pid"),
            OsString::from("1234"),
            OsString::from("--session-id"),
            OsString::from("0123456789abcdef0123456789abcdef"),
            OsString::from("--unexpected"),
            OsString::from("value"),
        ];
        assert!(WorkerLaunchArgs::parse(&args).is_err());
    }
}
