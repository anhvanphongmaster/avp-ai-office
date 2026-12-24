use serde_json::{Map, Value};
use std::fmt;

use super::framing::MAX_FRAME_SIZE;

pub const PROTOCOL_VERSION: u64 = 1;
const MAX_IDENTIFIER_LENGTH: usize = 128;

const MESSAGE_KINDS: [&str; 18] = [
    "WORKER_HELLO",
    "CORE_CHALLENGE",
    "WORKER_PROOF",
    "SESSION_ACCEPTED",
    "WORKER_READY",
    "PING",
    "PONG",
    "SHUTDOWN",
    "CANCEL_ATTEMPT",
    "EXECUTE_ATTEMPT",
    "PAUSE",
    "RESUME",
    "WORKER_STATUS",
    "ATTEMPT_ACCEPTED",
    "ATTEMPT_PROGRESS",
    "ATTEMPT_RESULT",
    "ATTEMPT_FAILED",
    "WORKER_FATAL",
];

#[derive(Debug, Clone, PartialEq)]
pub struct MessageEnvelope {
    pub protocol_version: u64,
    pub message_id: String,
    pub session_id: String,
    pub sequence: u64,
    pub kind: String,
    pub payload: Value,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum MessageError {
    InvalidJson(String),
    InvalidEnvelope,
    MissingField(&'static str),
    InvalidField(&'static str),
    UnsupportedVersion(u64),
    UnknownMessageKind(String),
    FrameTooLarge { length: usize, maximum: usize },
    SequenceMismatch { expected: u64, actual: u64 },
    SequenceExhausted,
}

impl fmt::Display for MessageError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidJson(error) => write!(formatter, "invalid JSON message: {error}"),
            Self::InvalidEnvelope => formatter.write_str("protocol message must be an object with exactly six fields"),
            Self::MissingField(field) => write!(formatter, "protocol message is missing field {field}"),
            Self::InvalidField(field) => write!(formatter, "protocol message field {field} is invalid"),
            Self::UnsupportedVersion(version) => {
                write!(formatter, "unsupported protocol version {version}")
            }
            Self::UnknownMessageKind(kind) => {
                write!(formatter, "unknown protocol message kind {kind}")
            }
            Self::FrameTooLarge { length, maximum } => write!(
                formatter,
                "JSON message is {length} bytes; maximum frame size is {maximum}"
            ),
            Self::SequenceMismatch { expected, actual } => write!(
                formatter,
                "out-of-order protocol sequence: expected {expected}, received {actual}"
            ),
            Self::SequenceExhausted => formatter.write_str("protocol sequence space is exhausted"),
        }
    }
}

impl std::error::Error for MessageError {}

impl MessageEnvelope {
    pub fn parse(bytes: &[u8]) -> Result<Self, MessageError> {
        if bytes.is_empty() || bytes.len() > MAX_FRAME_SIZE {
            return Err(MessageError::FrameTooLarge {
                length: bytes.len(),
                maximum: MAX_FRAME_SIZE,
            });
        }

        let value: Value = serde_json::from_slice(bytes)
            .map_err(|error| MessageError::InvalidJson(error.to_string()))?;
        let object = value.as_object().ok_or(MessageError::InvalidEnvelope)?;

        const REQUIRED_FIELDS: [&str; 6] = [
            "protocol_version",
            "message_id",
            "session_id",
            "sequence",
            "kind",
            "payload",
        ];

        if object.len() != REQUIRED_FIELDS.len()
            || REQUIRED_FIELDS.iter().any(|field| !object.contains_key(*field))
        {
            return Err(MessageError::InvalidEnvelope);
        }

        Self::from_object(object)
    }

    fn from_object(object: &Map<String, Value>) -> Result<Self, MessageError> {
        let version = object
            .get("protocol_version")
            .and_then(Value::as_u64)
            .ok_or(MessageError::InvalidField("protocol_version"))?;

        if version != PROTOCOL_VERSION {
            return Err(MessageError::UnsupportedVersion(version));
        }

        let message_id = required_identifier(object, "message_id")?;
        let session_id = required_identifier(object, "session_id")?;

        let sequence = object
            .get("sequence")
            .and_then(Value::as_u64)
            .filter(|sequence| *sequence > 0)
            .ok_or(MessageError::InvalidField("sequence"))?;

        let kind = object
            .get("kind")
            .and_then(Value::as_str)
            .ok_or(MessageError::InvalidField("kind"))?
            .to_owned();

        if !MESSAGE_KINDS.contains(&kind.as_str()) {
            return Err(MessageError::UnknownMessageKind(kind));
        }

        let payload = object
            .get("payload")
            .filter(|payload| payload.is_object())
            .cloned()
            .ok_or(MessageError::InvalidField("payload"))?;

        Ok(Self {
            protocol_version: version,
            message_id,
            session_id,
            sequence,
            kind,
            payload,
        })
    }

    pub fn to_json_bytes(&self) -> Result<Vec<u8>, MessageError> {
        if self.protocol_version != PROTOCOL_VERSION {
            return Err(MessageError::UnsupportedVersion(self.protocol_version));
        }
        validate_identifier(&self.message_id, "message_id")?;
        validate_identifier(&self.session_id, "session_id")?;
        if self.sequence == 0 {
            return Err(MessageError::InvalidField("sequence"));
        }
        if !MESSAGE_KINDS.contains(&self.kind.as_str()) {
            return Err(MessageError::UnknownMessageKind(self.kind.clone()));
        }
        if !self.payload.is_object() {
            return Err(MessageError::InvalidField("payload"));
        }

        let value = serde_json::json!({
            "protocol_version": self.protocol_version,
            "message_id": self.message_id,
            "session_id": self.session_id,
            "sequence": self.sequence,
            "kind": self.kind,
            "payload": self.payload,
        });
        let bytes =
            serde_json::to_vec(&value).map_err(|error| MessageError::InvalidJson(error.to_string()))?;

        if bytes.len() > MAX_FRAME_SIZE {
            return Err(MessageError::FrameTooLarge {
                length: bytes.len(),
                maximum: MAX_FRAME_SIZE,
            });
        }

        Ok(bytes)
    }
}

fn required_identifier(
    object: &Map<String, Value>,
    field: &'static str,
) -> Result<String, MessageError> {
    let value = object
        .get(field)
        .and_then(Value::as_str)
        .ok_or(MessageError::MissingField(field))?;
    validate_identifier(value, field)?;
    Ok(value.to_owned())
}

fn validate_identifier(value: &str, field: &'static str) -> Result<(), MessageError> {
    if value.is_empty()
        || value.len() > MAX_IDENTIFIER_LENGTH
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
    {
        return Err(MessageError::InvalidField(field));
    }
    Ok(())
}

/// Enforces strictly increasing, gap-free message sequences per direction/session.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SequenceGuard {
    next: Option<u64>,
}

impl SequenceGuard {
    pub fn new() -> Self {
        Self { next: Some(1) }
    }

    pub fn accept(&mut self, actual: u64) -> Result<(), MessageError> {
        let expected = self.next.ok_or(MessageError::SequenceExhausted)?;
        if actual != expected {
            return Err(MessageError::SequenceMismatch { expected, actual });
        }
        self.next = expected.checked_add(1);
        Ok(())
    }
}

impl Default for SequenceGuard {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::{MessageEnvelope, MessageError, SequenceGuard};
    use serde_json::json;

    const VALID_MESSAGE: &[u8] = br#"{
        "protocol_version": 1,
        "message_id": "message-001",
        "session_id": "session-001",
        "sequence": 1,
        "kind": "PING",
        "payload": {}
    }"#;

    #[test]
    fn parses_a_valid_message_envelope() {
        let message = MessageEnvelope::parse(VALID_MESSAGE).unwrap();

        assert_eq!(message.protocol_version, 1);
        assert_eq!(message.message_id, "message-001");
        assert_eq!(message.session_id, "session-001");
        assert_eq!(message.sequence, 1);
        assert_eq!(message.kind, "PING");
        assert_eq!(message.payload, json!({}));
    }

    #[test]
    fn rejects_unsupported_protocol_version() {
        let bytes = VALID_MESSAGE
            .windows(b"protocol_version".len() + 1)
            .position(|window| window == b"protocol_version")
            .map(|index| {
                let mut message = VALID_MESSAGE.to_vec();
                let version_index = index + b"protocol_version".len() + 4;
                message[version_index] = b'2';
                message
            })
            .unwrap();

        assert!(matches!(
            MessageEnvelope::parse(&bytes),
            Err(MessageError::UnsupportedVersion(2))
        ));
    }

    #[test]
    fn rejects_unknown_message_kinds() {
        let bytes = br#"{
            "protocol_version":1,
            "message_id":"message-001",
            "session_id":"session-001",
            "sequence":1,
            "kind":"EXECUTE_SHELL",
            "payload":{}
        }"#;

        assert!(matches!(
            MessageEnvelope::parse(bytes),
            Err(MessageError::UnknownMessageKind(kind)) if kind == "EXECUTE_SHELL"
        ));
    }

    #[test]
    fn rejects_unrecognized_envelope_fields() {
        let bytes = br#"{
            "protocol_version":1,
            "message_id":"message-001",
            "session_id":"session-001",
            "sequence":1,
            "kind":"PING",
            "payload":{},
            "unexpected":true
        }"#;

        assert_eq!(
            MessageEnvelope::parse(bytes),
            Err(MessageError::InvalidEnvelope)
        );
    }

    #[test]
    fn rejects_non_object_payload() {
        let bytes = br#"{
            "protocol_version":1,
            "message_id":"message-001",
            "session_id":"session-001",
            "sequence":1,
            "kind":"PING",
            "payload":[]
        }"#;

        assert!(matches!(
            MessageEnvelope::parse(bytes),
            Err(MessageError::InvalidField("payload"))
        ));
    }

    #[test]
    fn serializes_and_parses_a_message() {
        let message = MessageEnvelope {
            protocol_version: 1,
            message_id: "message-002".to_owned(),
            session_id: "session-001".to_owned(),
            sequence: 2,
            kind: "PONG".to_owned(),
            payload: json!({ "healthy": true }),
        };

        let bytes = message.to_json_bytes().unwrap();
        assert_eq!(MessageEnvelope::parse(&bytes).unwrap(), message);
    }

    #[test]
    fn sequence_guard_rejects_duplicates_and_gaps() {
        let mut guard = SequenceGuard::new();

        assert!(guard.accept(1).is_ok());
        assert_eq!(
            guard.accept(1),
            Err(MessageError::SequenceMismatch {
                expected: 2,
                actual: 1
            })
        );
        assert_eq!(
            guard.accept(3),
            Err(MessageError::SequenceMismatch {
                expected: 2,
                actual: 3
            })
        );
        assert!(guard.accept(2).is_ok());
    }

    #[test]
    fn sequence_guard_does_not_wrap_after_u64_max() {
        let mut guard = SequenceGuard { next: Some(u64::MAX) };

        assert!(guard.accept(u64::MAX).is_ok());
        assert_eq!(guard.accept(1), Err(MessageError::SequenceExhausted));
    }
}
