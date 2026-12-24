use std::fmt;
use std::io::{self, Read, Write};

/// Maximum payload size accepted by the Core ↔ Worker protocol (1 MiB).
pub const MAX_FRAME_SIZE: usize = 1024 * 1024;

#[derive(Debug)]
pub enum FrameError {
    EmptyPayload,
    PayloadTooLarge { length: usize, maximum: usize },
    Io(io::Error),
}

impl fmt::Display for FrameError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyPayload => formatter.write_str("protocol frame payload cannot be empty"),
            Self::PayloadTooLarge { length, maximum } => write!(
                formatter,
                "protocol frame payload is {length} bytes; maximum is {maximum}"
            ),
            Self::Io(error) => write!(formatter, "protocol frame I/O failed: {error}"),
        }
    }
}

impl std::error::Error for FrameError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Io(error) => Some(error),
            Self::EmptyPayload | Self::PayloadTooLarge { .. } => None,
        }
    }
}

impl From<io::Error> for FrameError {
    fn from(error: io::Error) -> Self {
        Self::Io(error)
    }
}

/// Writes one frame: a 4-byte little-endian payload length followed by bytes.
///
/// JSON parsing, protocol-version checks, session authentication, and message
/// sequencing are deliberately handled by higher protocol layers.
pub fn write_frame<W: Write>(writer: &mut W, payload: &[u8]) -> Result<(), FrameError> {
    validate_length(payload.len())?;
    let length = (payload.len() as u32).to_le_bytes();
    writer.write_all(&length)?;
    writer.write_all(payload)?;
    Ok(())
}

/// Reads exactly one frame and rejects empty or oversized payloads before
/// allocating the payload buffer.
pub fn read_frame<R: Read>(reader: &mut R) -> Result<Vec<u8>, FrameError> {
    let mut header = [0_u8; 4];
    reader.read_exact(&mut header)?;
    let length = u32::from_le_bytes(header) as usize;
    validate_length(length)?;

    let mut payload = vec![0_u8; length];
    reader.read_exact(&mut payload)?;
    Ok(payload)
}

fn validate_length(length: usize) -> Result<(), FrameError> {
    if length == 0 {
        return Err(FrameError::EmptyPayload);
    }
    if length > MAX_FRAME_SIZE {
        return Err(FrameError::PayloadTooLarge {
            length,
            maximum: MAX_FRAME_SIZE,
        });
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{read_frame, write_frame, FrameError, MAX_FRAME_SIZE};
    use std::io::{Cursor, ErrorKind};

    #[test]
    fn writes_little_endian_length_before_payload() {
        let mut bytes = Vec::new();
        write_frame(&mut bytes, b"{\"kind\":\"PING\"}").unwrap();

        assert_eq!(&bytes[..4], &(15_u32).to_le_bytes());
        assert_eq!(&bytes[4..], b"{\"kind\":\"PING\"}");
    }

    #[test]
    fn round_trips_one_frame() {
        let payload = br#"{"protocol_version":1,"kind":"PING"}"#;
        let mut bytes = Vec::new();
        write_frame(&mut bytes, payload).unwrap();

        let decoded = read_frame(&mut Cursor::new(bytes)).unwrap();
        assert_eq!(decoded, payload);
    }

    #[test]
    fn rejects_empty_payload_on_write() {
        let error = write_frame(&mut Vec::new(), b"").unwrap_err();
        assert!(matches!(error, FrameError::EmptyPayload));
    }

    #[test]
    fn rejects_zero_length_header_on_read() {
        let error = read_frame(&mut Cursor::new(0_u32.to_le_bytes())).unwrap_err();
        assert!(matches!(error, FrameError::EmptyPayload));
    }

    #[test]
    fn rejects_oversized_frame_before_reading_payload() {
        let length = (MAX_FRAME_SIZE as u32 + 1).to_le_bytes();
        let error = read_frame(&mut Cursor::new(length)).unwrap_err();

        assert!(matches!(
            error,
            FrameError::PayloadTooLarge {
                length: actual,
                maximum
            } if actual == MAX_FRAME_SIZE + 1 && maximum == MAX_FRAME_SIZE
        ));
    }

    #[test]
    fn rejects_truncated_payload() {
        let mut bytes = (5_u32).to_le_bytes().to_vec();
        bytes.extend_from_slice(b"abc");

        let error = read_frame(&mut Cursor::new(bytes)).unwrap_err();
        match error {
            FrameError::Io(source) => assert_eq!(source.kind(), ErrorKind::UnexpectedEof),
            other => panic!("expected an I/O truncation error, got {other:?}"),
        }
    }

    #[test]
    fn accepts_the_maximum_payload_size() {
        let payload = vec![0x5a; MAX_FRAME_SIZE];
        let mut bytes = Vec::new();
        write_frame(&mut bytes, &payload).unwrap();

        let decoded = read_frame(&mut Cursor::new(bytes)).unwrap();
        assert_eq!(decoded, payload);
    }

    #[test]
    fn rejects_payload_larger_than_the_maximum_on_write() {
        let payload = vec![0x5a; MAX_FRAME_SIZE + 1];
        let error = write_frame(&mut Vec::new(), &payload).unwrap_err();

        assert!(matches!(
            error,
            FrameError::PayloadTooLarge {
                length,
                maximum
            } if length == MAX_FRAME_SIZE + 1 && maximum == MAX_FRAME_SIZE
        ));
    }

    #[test]
    fn reads_consecutive_frames_without_crossing_boundaries() {
        let mut bytes = Vec::new();
        write_frame(&mut bytes, b"first").unwrap();
        write_frame(&mut bytes, b"second").unwrap();

        let mut reader = Cursor::new(bytes);
        assert_eq!(read_frame(&mut reader).unwrap(), b"first");
        assert_eq!(read_frame(&mut reader).unwrap(), b"second");
    }

    #[test]
    fn rejects_truncated_header() {
        let error = read_frame(&mut Cursor::new([0_u8, 1_u8])).unwrap_err();
        match error {
            FrameError::Io(source) => assert_eq!(source.kind(), ErrorKind::UnexpectedEof),
            other => panic!("expected a header truncation error, got {other:?}"),
        }
    }
}
