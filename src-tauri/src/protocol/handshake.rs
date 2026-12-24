use serde_json::{json, Value};

use super::message::{MessageEnvelope, PROTOCOL_VERSION};

const BOOTSTRAP_SESSION_ID: &str = "bootstrap";
const HEARTBEAT_INTERVAL_MS: u64 = 5_000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum HandshakeError {
    InvalidPhase,
    InvalidMessageKind,
    InvalidProtocolVersion,
    InvalidSequence,
    InvalidSessionId,
    InvalidPayload,
    InvalidProcessId,
    ProcessIdMismatch { expected: u32, actual: u32 },
    InvalidNonce,
    NonceMismatch,
}

impl std::fmt::Display for HandshakeError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidPhase => {
                formatter.write_str("Worker handshake message arrived in the wrong phase")
            }
            Self::InvalidMessageKind => {
                formatter.write_str("unexpected Worker handshake message kind")
            }
            Self::InvalidProtocolVersion => {
                formatter.write_str("Worker handshake protocol version is unsupported")
            }
            Self::InvalidSequence => {
                formatter.write_str("Worker handshake message sequence is invalid")
            }
            Self::InvalidSessionId => formatter.write_str("Worker handshake session ID is invalid"),
            Self::InvalidPayload => formatter.write_str("Worker handshake payload is invalid"),
            Self::InvalidProcessId => formatter.write_str("Worker handshake process ID is invalid"),
            Self::ProcessIdMismatch { expected, actual } => write!(
                formatter,
                "Worker handshake PID mismatch: expected {expected}, received {actual}"
            ),
            Self::InvalidNonce => formatter.write_str("Worker handshake nonce is invalid"),
            Self::NonceMismatch => formatter.write_str("Worker challenge echo did not match"),
        }
    }
}

impl std::error::Error for HandshakeError {}

#[derive(Debug, Clone, PartialEq, Eq)]
enum HandshakeState {
    AwaitingHello,
    AwaitingProof,
    AwaitingReady,
    Accepted,
}

/// One-shot Core-side handshake state machine.
///
/// The caller must provide a cryptographically random, per-launch session ID
/// and 32-byte nonce from the Windows system RNG. This type never generates a
/// nonce and must not be initialized with a constant or reusable challenge.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HandshakeServer {
    expected_process_id: u32,
    session_id: String,
    nonce_hex: String,
    state: HandshakeState,
}

impl HandshakeServer {
    pub fn new(
        expected_process_id: u32,
        session_id: String,
        nonce: [u8; 32],
    ) -> Result<Self, HandshakeError> {
        if expected_process_id == 0 {
            return Err(HandshakeError::InvalidProcessId);
        }
        if !valid_identifier(&session_id) || session_id == BOOTSTRAP_SESSION_ID {
            return Err(HandshakeError::InvalidSessionId);
        }
        if nonce.iter().all(|byte| *byte == 0) {
            return Err(HandshakeError::InvalidNonce);
        }

        Ok(Self {
            expected_process_id,
            session_id,
            nonce_hex: encode_hex(&nonce),
            state: HandshakeState::AwaitingHello,
        })
    }

    /// Validates the first Worker message and returns the one-time challenge.
    /// observed_client_process_id must come from GetNamedPipeClientProcessId,
    /// not from the message payload.
    pub fn accept_hello(
        &mut self,
        message: &MessageEnvelope,
        observed_client_process_id: u32,
    ) -> Result<MessageEnvelope, HandshakeError> {
        self.require_state(HandshakeState::AwaitingHello)?;
        validate_common(message, "WORKER_HELLO", BOOTSTRAP_SESSION_ID, 1)?;
        self.validate_process_id(observed_client_process_id)?;

        require_exact_payload_fields(&message.payload, &["process_id"])?;
        let process_id = payload_u32(&message.payload, "process_id")?;
        self.validate_process_id(process_id)?;

        self.state = HandshakeState::AwaitingProof;
        self.response("CORE_CHALLENGE", 1, json!({ "nonce": self.nonce_hex }))
    }

    /// Validates the challenge echo on the PID-checked pipe. The caller must
    /// query GetNamedPipeClientProcessId again immediately before this call.
    pub fn accept_proof(
        &mut self,
        message: &MessageEnvelope,
        observed_client_process_id: u32,
    ) -> Result<MessageEnvelope, HandshakeError> {
        self.require_state(HandshakeState::AwaitingProof)?;
        validate_common(message, "WORKER_PROOF", &self.session_id, 2)?;
        self.validate_process_id(observed_client_process_id)?;

        require_exact_payload_fields(&message.payload, &["nonce", "process_id"])?;
        let process_id = payload_u32(&message.payload, "process_id")?;
        self.validate_process_id(process_id)?;

        let supplied_nonce = message
            .payload
            .get("nonce")
            .and_then(Value::as_str)
            .ok_or(HandshakeError::InvalidNonce)?;
        if !constant_time_equal(supplied_nonce.as_bytes(), self.nonce_hex.as_bytes()) {
            return Err(HandshakeError::NonceMismatch);
        }

        self.state = HandshakeState::AwaitingReady;
        self.response(
            "SESSION_ACCEPTED",
            2,
            json!({ "heartbeat_interval_ms": HEARTBEAT_INTERVAL_MS }),
        )
    }

    /// Accepts the final readiness acknowledgement. The OS transport must
    /// query GetNamedPipeClientProcessId immediately before calling.
    pub fn accept_ready(
        &mut self,
        message: &MessageEnvelope,
        observed_client_process_id: u32,
    ) -> Result<(), HandshakeError> {
        self.require_state(HandshakeState::AwaitingReady)?;
        validate_common(message, "WORKER_READY", &self.session_id, 3)?;
        self.validate_process_id(observed_client_process_id)?;

        require_exact_payload_fields(&message.payload, &["process_id", "ready"])?;
        let process_id = payload_u32(&message.payload, "process_id")?;
        self.validate_process_id(process_id)?;
        if message.payload.get("ready").and_then(Value::as_bool) != Some(true) {
            return Err(HandshakeError::InvalidPayload);
        }

        self.state = HandshakeState::Accepted;
        Ok(())
    }

    pub fn is_accepted(&self) -> bool {
        self.state == HandshakeState::Accepted
    }

    pub fn session_id(&self) -> &str {
        &self.session_id
    }

    fn require_state(&self, expected: HandshakeState) -> Result<(), HandshakeError> {
        if self.state != expected {
            return Err(HandshakeError::InvalidPhase);
        }
        Ok(())
    }

    fn validate_process_id(&self, actual: u32) -> Result<(), HandshakeError> {
        if actual != self.expected_process_id {
            return Err(HandshakeError::ProcessIdMismatch {
                expected: self.expected_process_id,
                actual,
            });
        }
        Ok(())
    }

    fn response(
        &self,
        kind: &str,
        sequence: u64,
        payload: Value,
    ) -> Result<MessageEnvelope, HandshakeError> {
        Ok(MessageEnvelope {
            protocol_version: PROTOCOL_VERSION,
            message_id: format!("{}-{}", kind.to_ascii_lowercase(), self.session_id),
            session_id: self.session_id.clone(),
            sequence,
            kind: kind.to_owned(),
            payload,
        })
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum ClientHandshakeState {
    AwaitingChallenge,
    AwaitingSessionAccepted,
    ReadyPending,
    Ready,
}

/// Worker-side handshake state machine. It validates every Core response
/// before the caller writes the next message to the authenticated pipe.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HandshakeClient {
    process_id: u32,
    session_id: Option<String>,
    nonce_hex: Option<String>,
    state: ClientHandshakeState,
}

impl HandshakeClient {
    pub fn new(process_id: u32) -> Result<Self, HandshakeError> {
        if process_id == 0 {
            return Err(HandshakeError::InvalidProcessId);
        }
        Ok(Self {
            process_id,
            session_id: None,
            nonce_hex: None,
            state: ClientHandshakeState::AwaitingChallenge,
        })
    }

    pub fn hello(&self) -> Result<MessageEnvelope, HandshakeError> {
        self.require_state(ClientHandshakeState::AwaitingChallenge)?;
        Ok(MessageEnvelope {
            protocol_version: PROTOCOL_VERSION,
            message_id: format!("worker-hello-{}", self.process_id),
            session_id: BOOTSTRAP_SESSION_ID.to_owned(),
            sequence: 1,
            kind: "WORKER_HELLO".to_owned(),
            payload: json!({ "process_id": self.process_id }),
        })
    }

    pub fn accept_challenge(
        &mut self,
        message: &MessageEnvelope,
    ) -> Result<MessageEnvelope, HandshakeError> {
        self.require_state(ClientHandshakeState::AwaitingChallenge)?;
        if message.protocol_version != PROTOCOL_VERSION
            || message.kind != "CORE_CHALLENGE"
            || message.sequence != 1
            || !valid_identifier(&message.session_id)
            || message.session_id == BOOTSTRAP_SESSION_ID
        {
            return Err(HandshakeError::InvalidMessageKind);
        }
        require_exact_payload_fields(&message.payload, &["nonce"])?;

        let nonce_hex = message
            .payload
            .get("nonce")
            .and_then(Value::as_str)
            .ok_or(HandshakeError::InvalidNonce)?;
        if nonce_hex.len() != 64
            || !nonce_hex
                .bytes()
                .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
        {
            return Err(HandshakeError::InvalidNonce);
        }

        self.session_id = Some(message.session_id.clone());
        self.nonce_hex = Some(nonce_hex.to_owned());
        self.state = ClientHandshakeState::AwaitingSessionAccepted;

        Ok(MessageEnvelope {
            protocol_version: PROTOCOL_VERSION,
            message_id: format!("worker-proof-{}", self.process_id),
            session_id: message.session_id.clone(),
            sequence: 2,
            kind: "WORKER_PROOF".to_owned(),
            payload: json!({
                "process_id": self.process_id,
                "nonce": nonce_hex
            }),
        })
    }

    pub fn accept_session_accepted(
        &mut self,
        message: &MessageEnvelope,
    ) -> Result<MessageEnvelope, HandshakeError> {
        self.require_state(ClientHandshakeState::AwaitingSessionAccepted)?;
        let session_id = self
            .session_id
            .as_deref()
            .ok_or(HandshakeError::InvalidSessionId)?;
        validate_common(message, "SESSION_ACCEPTED", session_id, 2)?;
        require_exact_payload_fields(&message.payload, &["heartbeat_interval_ms"])?;

        let heartbeat_interval = message
            .payload
            .get("heartbeat_interval_ms")
            .and_then(Value::as_u64)
            .filter(|value| (1_000..=30_000).contains(value))
            .ok_or(HandshakeError::InvalidPayload)?;

        self.state = ClientHandshakeState::ReadyPending;
        Ok(MessageEnvelope {
            protocol_version: PROTOCOL_VERSION,
            message_id: format!("worker-ready-{}", self.process_id),
            session_id: session_id.to_owned(),
            sequence: 3,
            kind: "WORKER_READY".to_owned(),
            payload: json!({
                "process_id": self.process_id,
                "ready": true,
                "heartbeat_interval_ms": heartbeat_interval
            }),
        })
    }

    /// Call only after the WORKER_READY frame has been written successfully.
    pub fn mark_ready_sent(&mut self) -> Result<(), HandshakeError> {
        self.require_state(ClientHandshakeState::ReadyPending)?;
        self.state = ClientHandshakeState::Ready;
        Ok(())
    }

    pub fn is_ready(&self) -> bool {
        self.state == ClientHandshakeState::Ready
    }

    pub fn session_id(&self) -> Option<&str> {
        self.session_id.as_deref()
    }

    fn require_state(&self, expected: ClientHandshakeState) -> Result<(), HandshakeError> {
        if self.state != expected {
            return Err(HandshakeError::InvalidPhase);
        }
        Ok(())
    }
}

fn validate_common(
    message: &MessageEnvelope,
    kind: &str,
    session_id: &str,
    sequence: u64,
) -> Result<(), HandshakeError> {
    if message.protocol_version != PROTOCOL_VERSION {
        return Err(HandshakeError::InvalidProtocolVersion);
    }
    if message.kind != kind {
        return Err(HandshakeError::InvalidMessageKind);
    }
    if message.session_id != session_id {
        return Err(HandshakeError::InvalidSessionId);
    }
    if message.sequence != sequence {
        return Err(HandshakeError::InvalidSequence);
    }
    if !message.payload.is_object() {
        return Err(HandshakeError::InvalidPayload);
    }
    Ok(())
}

fn require_exact_payload_fields(
    payload: &Value,
    expected_fields: &[&str],
) -> Result<(), HandshakeError> {
    let object = payload.as_object().ok_or(HandshakeError::InvalidPayload)?;
    if object.len() != expected_fields.len()
        || expected_fields
            .iter()
            .any(|field| !object.contains_key(*field))
    {
        return Err(HandshakeError::InvalidPayload);
    }
    Ok(())
}

fn payload_u32(payload: &Value, field: &'static str) -> Result<u32, HandshakeError> {
    payload
        .get(field)
        .and_then(Value::as_u64)
        .and_then(|value| u32::try_from(value).ok())
        .filter(|value| *value > 0)
        .ok_or(HandshakeError::InvalidProcessId)
}

fn valid_identifier(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 128
        && value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
}

fn encode_hex(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut encoded = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        encoded.push(HEX[(byte >> 4) as usize] as char);
        encoded.push(HEX[(byte & 0x0f) as usize] as char);
    }
    encoded
}

fn constant_time_equal(left: &[u8], right: &[u8]) -> bool {
    if left.len() != right.len() {
        return false;
    }
    let mut difference = 0_u8;
    for (left_byte, right_byte) in left.iter().zip(right) {
        difference |= left_byte ^ right_byte;
    }
    difference == 0
}

#[cfg(test)]
mod tests {
    use super::{HandshakeError, HandshakeServer};
    use crate::protocol::message::{MessageEnvelope, PROTOCOL_VERSION};
    use serde_json::json;

    const WORKER_PID: u32 = 4200;
    const SESSION_ID: &str = "session-0123456789abcdef";
    const CHALLENGE_NONCE: [u8; 32] = [0x5a; 32];

    fn message(
        session_id: &str,
        sequence: u64,
        kind: &str,
        payload: serde_json::Value,
    ) -> MessageEnvelope {
        MessageEnvelope {
            protocol_version: PROTOCOL_VERSION,
            message_id: format!("message-{sequence}"),
            session_id: session_id.to_owned(),
            sequence,
            kind: kind.to_owned(),
            payload,
        }
    }

    fn server() -> HandshakeServer {
        HandshakeServer::new(WORKER_PID, SESSION_ID.to_owned(), CHALLENGE_NONCE).unwrap()
    }

    fn hello(pid: u32) -> MessageEnvelope {
        message("bootstrap", 1, "WORKER_HELLO", json!({ "process_id": pid }))
    }

    fn proof(pid: u32, nonce: &str) -> MessageEnvelope {
        message(
            SESSION_ID,
            2,
            "WORKER_PROOF",
            json!({ "process_id": pid, "nonce": nonce }),
        )
    }

    fn nonce_hex() -> String {
        "5a".repeat(32)
    }

    #[test]
    fn worker_client_completes_the_same_handshake_contract() {
        use super::HandshakeClient;

        let mut client = HandshakeClient::new(WORKER_PID).unwrap();
        let hello = client.hello().unwrap();
        assert_eq!(hello.kind, "WORKER_HELLO");
        assert_eq!(hello.session_id, "bootstrap");
        assert_eq!(hello.payload["process_id"], WORKER_PID);

        let mut core = server();
        let challenge = core.accept_hello(&hello, WORKER_PID).unwrap();
        let proof = client.accept_challenge(&challenge).unwrap();
        assert_eq!(proof.kind, "WORKER_PROOF");
        assert_eq!(proof.session_id, SESSION_ID);

        let accepted = core.accept_proof(&proof, WORKER_PID).unwrap();
        let ready = client.accept_session_accepted(&accepted).unwrap();
        assert_eq!(ready.kind, "WORKER_READY");
        assert_eq!(ready.sequence, 3);
        assert!(!client.is_ready());

        core.accept_ready(&ready, WORKER_PID).unwrap();
        client.mark_ready_sent().unwrap();
        assert!(core.is_accepted());
        assert!(client.is_ready());
    }

    #[test]
    fn worker_client_rejects_wrong_session_nonce_and_heartbeat_bounds() {
        use super::HandshakeClient;

        let mut client = HandshakeClient::new(WORKER_PID).unwrap();
        let bad_challenge = message(
            "bad session",
            1,
            "CORE_CHALLENGE",
            json!({ "nonce": nonce_hex() }),
        );
        assert_eq!(
            client.accept_challenge(&bad_challenge),
            Err(HandshakeError::InvalidMessageKind)
        );

        let mut client = HandshakeClient::new(WORKER_PID).unwrap();
        let mut core = server();
        let hello = client.hello().unwrap();
        let challenge = core.accept_hello(&hello, WORKER_PID).unwrap();
        let proof = client.accept_challenge(&challenge).unwrap();
        let accepted = core.accept_proof(&proof, WORKER_PID).unwrap();
        let bad_heartbeat = message(
            SESSION_ID,
            2,
            "SESSION_ACCEPTED",
            json!({ "heartbeat_interval_ms": 60_000 }),
        );
        assert_eq!(
            client.accept_session_accepted(&bad_heartbeat),
            Err(HandshakeError::InvalidPayload)
        );
        assert_eq!(
            client.accept_session_accepted(&accepted)
                .unwrap()
                .kind,
            "WORKER_READY"
        );
    }

    #[test]
    fn worker_client_cannot_mark_ready_before_writing_ready_message() {
        use super::HandshakeClient;

        let mut client = HandshakeClient::new(WORKER_PID).unwrap();
        assert_eq!(client.mark_ready_sent(), Err(HandshakeError::InvalidPhase));
        assert!(!client.is_ready());
    }

    #[test]
    fn completes_the_full_one_time_handshake() {
        let mut server = server();
        let challenge = server.accept_hello(&hello(WORKER_PID), WORKER_PID).unwrap();

        assert_eq!(challenge.kind, "CORE_CHALLENGE");
        assert_eq!(challenge.sequence, 1);
        assert_eq!(challenge.session_id, SESSION_ID);
        assert_eq!(challenge.payload["nonce"], nonce_hex());

        let accepted = server
            .accept_proof(&proof(WORKER_PID, &nonce_hex()), WORKER_PID)
            .unwrap();
        assert_eq!(accepted.kind, "SESSION_ACCEPTED");
        assert_eq!(accepted.sequence, 2);
        assert_eq!(accepted.payload["heartbeat_interval_ms"], 5_000);

        let ready = message(
            SESSION_ID,
            3,
            "WORKER_READY",
            json!({ "process_id": WORKER_PID, "ready": true }),
        );
        assert!(server.accept_ready(&ready, WORKER_PID).is_ok());
        assert!(server.is_accepted());
    }

    #[test]
    fn rejects_hello_from_a_different_process() {
        let mut server = server();
        assert_eq!(
            server.accept_hello(&hello(WORKER_PID + 1), WORKER_PID + 1),
            Err(HandshakeError::ProcessIdMismatch {
                expected: WORKER_PID,
                actual: WORKER_PID + 1
            })
        );
        assert!(!server.is_accepted());
    }

    #[test]
    fn rejects_a_forged_payload_pid_when_the_os_reports_another_client() {
        let mut server = server();

        assert_eq!(
            server.accept_hello(&hello(WORKER_PID), WORKER_PID + 1),
            Err(HandshakeError::ProcessIdMismatch {
                expected: WORKER_PID,
                actual: WORKER_PID + 1
            })
        );
        assert!(!server.is_accepted());
    }

    #[test]
    fn rejects_wrong_session_and_sequence() {
        let mut server = server();
        let wrong_session = message(
            "other-session",
            1,
            "WORKER_HELLO",
            json!({ "process_id": WORKER_PID }),
        );
        assert_eq!(
            server.accept_hello(&wrong_session, WORKER_PID),
            Err(HandshakeError::InvalidSessionId)
        );

        let wrong_sequence = message(
            "bootstrap",
            2,
            "WORKER_HELLO",
            json!({ "process_id": WORKER_PID }),
        );
        assert_eq!(
            server.accept_hello(&wrong_sequence, WORKER_PID),
            Err(HandshakeError::InvalidSequence)
        );
    }

    #[test]
    fn rejects_replayed_or_out_of_order_handshake_messages() {
        let mut server = server();
        server.accept_hello(&hello(WORKER_PID), WORKER_PID).unwrap();

        assert_eq!(
            server.accept_hello(&hello(WORKER_PID), WORKER_PID),
            Err(HandshakeError::InvalidPhase)
        );
    }

    #[test]
    fn rejects_a_wrong_nonce_without_accepting_the_session() {
        let mut server = server();
        server.accept_hello(&hello(WORKER_PID), WORKER_PID).unwrap();

        assert_eq!(
            server.accept_proof(&proof(WORKER_PID, &"00".repeat(32)), WORKER_PID),
            Err(HandshakeError::NonceMismatch)
        );
        assert!(!server.is_accepted());
    }

    #[test]
    fn rejects_a_nonce_with_the_wrong_length() {
        let mut server = server();
        server.accept_hello(&hello(WORKER_PID), WORKER_PID).unwrap();

        assert_eq!(
            server.accept_proof(&proof(WORKER_PID, "5a"), WORKER_PID),
            Err(HandshakeError::NonceMismatch)
        );
    }

    #[test]
    fn rejects_ready_before_challenge_proof() {
        let mut server = server();
        let ready = message(
            SESSION_ID,
            3,
            "WORKER_READY",
            json!({ "process_id": WORKER_PID, "ready": true }),
        );

        assert_eq!(
            server.accept_ready(&ready, WORKER_PID),
            Err(HandshakeError::InvalidPhase)
        );
    }

    #[test]
    fn rejects_extra_payload_fields() {
        let mut server = server();
        let extra = message(
            "bootstrap",
            1,
            "WORKER_HELLO",
            json!({ "process_id": WORKER_PID, "unexpected": true }),
        );

        assert_eq!(
            server.accept_hello(&extra, WORKER_PID),
            Err(HandshakeError::InvalidPayload)
        );
    }

    #[test]
    fn rejects_zero_or_bootstrap_session_ids() {
        assert_eq!(
            HandshakeServer::new(WORKER_PID, String::new(), CHALLENGE_NONCE),
            Err(HandshakeError::InvalidSessionId)
        );
        assert_eq!(
            HandshakeServer::new(WORKER_PID, "bootstrap".to_owned(), CHALLENGE_NONCE),
            Err(HandshakeError::InvalidSessionId)
        );
        assert_eq!(
            HandshakeServer::new(WORKER_PID, SESSION_ID.to_owned(), [0; 32]),
            Err(HandshakeError::InvalidNonce)
        );
    }
}
