#![cfg(windows)]

use super::{
    framing::{read_frame, write_frame, FrameError, MAX_FRAME_SIZE},
    message::{MessageEnvelope, MessageError},
};
use std::{
    fs::File,
    io, mem,
    os::windows::io::{AsRawHandle, FromRawHandle, IntoRawHandle, OwnedHandle, RawHandle},
    ptr::{null, null_mut},
    time::Duration,
};

use windows_sys::Win32::{
    Foundation::{
        GetLastError, LocalFree, ERROR_PIPE_CONNECTED, ERROR_PIPE_LISTENING, INVALID_HANDLE_VALUE,
    },
    Security::{
        Authorization::{
            ConvertSidToStringSidW, ConvertStringSecurityDescriptorToSecurityDescriptorW,
            SDDL_REVISION_1,
        },
        Cryptography::{BCryptGenRandom, BCRYPT_USE_SYSTEM_PREFERRED_RNG},
        GetTokenInformation, TokenUser, SECURITY_ATTRIBUTES, TOKEN_QUERY, TOKEN_USER,
    },
    Storage::FileSystem::{
        CreateFileW, FILE_ATTRIBUTE_NORMAL, FILE_FLAG_FIRST_PIPE_INSTANCE, OPEN_EXISTING,
    },
    System::{
        Pipes::{
            ConnectNamedPipe, CreateNamedPipeW, GetNamedPipeClientProcessId,
            GetNamedPipeServerProcessId, PeekNamedPipe, SetNamedPipeHandleState, WaitNamedPipeW,
            PIPE_NOWAIT, PIPE_READMODE_BYTE, PIPE_REJECT_REMOTE_CLIENTS, PIPE_TYPE_BYTE, PIPE_WAIT,
        },
        Threading::{GetCurrentProcess, GetCurrentProcessId, OpenProcessToken},
    },
};

const PIPE_ACCESS_DUPLEX: u32 = 0x0000_0003;
const PIPE_BUFFER_SIZE: u32 = 64 * 1024;
const PIPE_NAME_PREFIX: &str = r"\\.\pipe\AVP_AI_OFFICE_";
const MAX_PIPE_NAME_TOKEN_LENGTH: usize = 64;

#[derive(Debug)]
pub enum PipeError {
    Io(io::Error),
    Frame(FrameError),
    Message(MessageError),
    InvalidPipeName,
    InvalidSecurityDescriptor,
    InvalidToken,
    InvalidSid,
    ProcessIdMismatch { expected: u32, actual: u32 },
    RandomGenerationFailed(i32),
}

impl std::fmt::Display for PipeError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Io(error) => write!(formatter, "Windows named pipe operation failed: {error}"),
            Self::Frame(error) => write!(formatter, "Worker frame error: {error}"),
            Self::Message(error) => write!(formatter, "Worker message error: {error}"),
            Self::InvalidPipeName => formatter.write_str("Worker pipe name is invalid"),
            Self::InvalidSecurityDescriptor => formatter
                .write_str("Could not create the restricted Worker pipe security descriptor"),
            Self::InvalidToken => {
                formatter.write_str("Could not read the current Windows user token")
            }
            Self::InvalidSid => {
                formatter.write_str("Could not resolve the current Windows user SID")
            }
            Self::ProcessIdMismatch { expected, actual } => write!(
                formatter,
                "Named Pipe peer PID mismatch: expected {expected}, received {actual}"
            ),
            Self::RandomGenerationFailed(status) => {
                write!(
                    formatter,
                    "Windows system RNG failed with NTSTATUS {status:#x}"
                )
            }
        }
    }
}

impl std::error::Error for PipeError {}

impl From<io::Error> for PipeError {
    fn from(error: io::Error) -> Self {
        Self::Io(error)
    }
}

impl From<FrameError> for PipeError {
    fn from(error: FrameError) -> Self {
        Self::Frame(error)
    }
}

impl From<MessageError> for PipeError {
    fn from(error: MessageError) -> Self {
        Self::Message(error)
    }
}

/// One endpoint of the Core-to-Worker transport. The peer PID comes only from
/// the corresponding GetNamedPipe*ProcessId Windows API.
#[derive(Debug, Clone, Copy)]
enum PipePeerKind {
    Client,
    Server,
}

pub struct PipeConnection {
    file: File,
    peer_kind: PipePeerKind,
}

impl PipeConnection {
    /// Re-queries the live OS pipe handle instead of trusting a PID copied
    /// from a protocol payload or an earlier connection event.
    pub fn verify_peer_process_id(&self, expected: u32) -> Result<u32, PipeError> {
        if expected == 0 {
            return Err(PipeError::InvalidToken);
        }

        let raw = self.file.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE;
        let mut actual = 0_u32;
        let result = unsafe {
            match self.peer_kind {
                PipePeerKind::Client => GetNamedPipeClientProcessId(raw, &mut actual),
                PipePeerKind::Server => GetNamedPipeServerProcessId(raw, &mut actual),
            }
        };
        if result == 0 {
            return Err(PipeError::Io(io::Error::last_os_error()));
        }
        if actual != expected {
            return Err(PipeError::ProcessIdMismatch { expected, actual });
        }
        Ok(actual)
    }

    pub fn write_message(&mut self, message: &MessageEnvelope) -> Result<(), PipeError> {
        let payload = message.to_json_bytes()?;
        write_frame(&mut self.file, &payload)?;
        Ok(())
    }

    pub fn read_message(&mut self) -> Result<MessageEnvelope, PipeError> {
        let payload = read_frame(&mut self.file)?;
        Ok(MessageEnvelope::parse(&payload)?)
    }

    /// Duplicates the connected pipe handle. One clone may read while another
    /// writes; each direction must still have a single owner.
    pub fn try_clone(&self) -> Result<Self, PipeError> {
        Ok(Self {
            file: self.file.try_clone()?,
            peer_kind: self.peer_kind,
        })
    }

    /// Reads a complete frame incrementally, sharing one deadline between
    /// the header and payload. This also supports frames larger than the
    /// Named Pipe's 64-KiB buffer without waiting for the full frame in-buffer.
    pub fn read_message_timeout(
        &mut self,
        timeout: Duration,
    ) -> Result<MessageEnvelope, PipeError> {
        self.read_message_timeout_with_cancel(timeout, || false)
    }

    /// Same bounded reader, but allows the Core supervisor to interrupt a
    /// pending read during desktop shutdown.
    pub fn read_message_timeout_with_cancel<F>(
        &mut self,
        timeout: Duration,
        mut is_cancelled: F,
    ) -> Result<MessageEnvelope, PipeError>
    where
        F: FnMut() -> bool,
    {
        let started = std::time::Instant::now();
        let mut header = [0_u8; 4];
        self.read_exact_timeout(&mut header, started, timeout, &mut is_cancelled)?;

        let length = u32::from_le_bytes(header) as usize;
        if length == 0 {
            return Err(PipeError::Frame(FrameError::EmptyPayload));
        }
        if length > MAX_FRAME_SIZE {
            return Err(PipeError::Frame(FrameError::PayloadTooLarge {
                length,
                maximum: MAX_FRAME_SIZE,
            }));
        }

        let mut payload = vec![0_u8; length];
        self.read_exact_timeout(&mut payload, started, timeout, &mut is_cancelled)?;
        Ok(MessageEnvelope::parse(&payload)?)
    }

    fn read_exact_timeout<F>(
        &mut self,
        output: &mut [u8],
        started: std::time::Instant,
        timeout: Duration,
        is_cancelled: &mut F,
    ) -> Result<(), PipeError>
    where
        F: FnMut() -> bool,
    {
        let raw = self.file.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE;
        let mut offset = 0_usize;

        while offset < output.len() {
            if is_cancelled() {
                return Err(PipeError::Io(io::Error::new(
                    io::ErrorKind::Interrupted,
                    "Worker pipe read was cancelled by desktop shutdown",
                )));
            }
            if started.elapsed() >= timeout {
                return Err(PipeError::Io(io::Error::new(
                    io::ErrorKind::TimedOut,
                    "timed out while reading a Worker protocol frame",
                )));
            }

            let mut available = 0_u32;
            if unsafe { PeekNamedPipe(raw, null_mut(), 0, null_mut(), &mut available, null_mut()) }
                == 0
            {
                return Err(PipeError::Io(io::Error::last_os_error()));
            }

            if available > 0 {
                let remaining = output.len() - offset;
                let chunk_length = remaining.min(available as usize);
                let read = std::io::Read::read(
                    &mut self.file,
                    &mut output[offset..offset + chunk_length],
                )?;
                if read == 0 {
                    return Err(PipeError::Io(io::Error::new(
                        io::ErrorKind::UnexpectedEof,
                        "Worker pipe closed before the complete frame was received",
                    )));
                }
                offset += read;
                continue;
            }

            std::thread::sleep(Duration::from_millis(10));
        }

        Ok(())
    }
}

/// Server endpoint. The security descriptor grants access only to SYSTEM and
/// the current user's SID; no NULL/default pipe ACL is used.
pub struct PipeServer {
    handle: Option<OwnedHandle>,
    pipe_name: String,
}

impl PipeServer {
    pub fn pipe_name(&self) -> &str {
        &self.pipe_name
    }

    /// Synchronous accept. The caller must run this on a dedicated Core
    /// worker thread, never on the Tauri UI thread.
    pub fn accept(
        self,
        expected_worker_pid: u32,
        timeout: Duration,
    ) -> Result<PipeConnection, PipeError> {
        self.accept_with_cancel(expected_worker_pid, timeout, || false)
    }

    /// Accepts the expected Worker while allowing shutdown to abort the
    /// connection wait without consuming the full startup timeout.
    pub fn accept_with_cancel<F>(
        mut self,
        expected_worker_pid: u32,
        timeout: Duration,
        mut is_cancelled: F,
    ) -> Result<PipeConnection, PipeError>
    where
        F: FnMut() -> bool,
    {
        if expected_worker_pid == 0 {
            return Err(PipeError::InvalidToken);
        }

        let handle = self.handle.as_ref().ok_or(PipeError::InvalidToken)?;
        let raw = handle.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE;

        let deadline = std::time::Instant::now() + timeout;
        loop {
            if is_cancelled() {
                return Err(PipeError::Io(io::Error::new(
                    io::ErrorKind::Interrupted,
                    "Worker pipe accept was cancelled by desktop shutdown",
                )));
            }

            let connected = unsafe { ConnectNamedPipe(raw, null_mut()) };
            if connected != 0 {
                break;
            }
            let error = unsafe { GetLastError() };
            if error == ERROR_PIPE_CONNECTED {
                break;
            }
            if error != ERROR_PIPE_LISTENING {
                return Err(PipeError::Io(io::Error::from_raw_os_error(error as i32)));
            }
            if std::time::Instant::now() >= deadline {
                return Err(PipeError::Io(io::Error::new(
                    io::ErrorKind::TimedOut,
                    "Worker did not connect before the pipe deadline",
                )));
            }
            std::thread::sleep(Duration::from_millis(10));
        }

        // Restore blocking byte-mode I/O after the nonblocking accept loop.
        let mut mode = PIPE_READMODE_BYTE | PIPE_WAIT;
        if unsafe { SetNamedPipeHandleState(raw, &mut mode, null(), null()) } == 0 {
            return Err(PipeError::Io(io::Error::last_os_error()));
        }

        let mut actual_pid = 0_u32;
        if unsafe { GetNamedPipeClientProcessId(raw, &mut actual_pid) } == 0 {
            return Err(PipeError::Io(io::Error::last_os_error()));
        }
        if actual_pid != expected_worker_pid {
            return Err(PipeError::ProcessIdMismatch {
                expected: expected_worker_pid,
                actual: actual_pid,
            });
        }

        let owned = self.handle.take().ok_or(PipeError::InvalidToken)?;
        let file = unsafe { File::from_raw_handle(owned.into_raw_handle()) };
        Ok(PipeConnection {
            file,
            peer_kind: PipePeerKind::Client,
        })
    }
}

/// Creates a unique pipe name and a fresh 256-bit nonce using the Windows
/// system-preferred cryptographic RNG.
pub fn create_instance() -> Result<(PipeServer, String, [u8; 32]), PipeError> {
    let session_id = random_hex(16)?;
    let nonce = random_bytes_32()?;
    let pipe_name = format!("{PIPE_NAME_PREFIX}{session_id}");
    let server = create_server(&pipe_name)?;
    Ok((server, session_id, nonce))
}

fn create_server(pipe_name: &str) -> Result<PipeServer, PipeError> {
    validate_pipe_name(pipe_name)?;

    let sid = current_user_sid()?;
    let sddl = format!("D:P(A;;GA;;;SY)(A;;GRGW;;;{sid})");
    let wide_sddl = to_wide(&sddl);

    let mut security_descriptor = null_mut();
    let mut descriptor_size = 0_u32;
    if unsafe {
        ConvertStringSecurityDescriptorToSecurityDescriptorW(
            wide_sddl.as_ptr(),
            SDDL_REVISION_1,
            &mut security_descriptor,
            &mut descriptor_size,
        )
    } == 0
    {
        return Err(PipeError::InvalidSecurityDescriptor);
    }

    let mut attributes = SECURITY_ATTRIBUTES {
        nLength: mem::size_of::<SECURITY_ATTRIBUTES>() as u32,
        lpSecurityDescriptor: security_descriptor,
        bInheritHandle: 0,
    };
    let wide_name = to_wide(pipe_name);
    let raw = unsafe {
        CreateNamedPipeW(
            wide_name.as_ptr(),
            PIPE_ACCESS_DUPLEX | FILE_FLAG_FIRST_PIPE_INSTANCE,
            PIPE_TYPE_BYTE | PIPE_READMODE_BYTE | PIPE_NOWAIT | PIPE_REJECT_REMOTE_CLIENTS,
            1,
            PIPE_BUFFER_SIZE,
            PIPE_BUFFER_SIZE,
            0,
            &mut attributes,
        )
    };

    // CreateNamedPipe copies the security descriptor into the pipe object.
    unsafe {
        LocalFree(security_descriptor as _);
    }

    if raw == INVALID_HANDLE_VALUE {
        return Err(PipeError::Io(io::Error::last_os_error()));
    }

    let handle = unsafe { OwnedHandle::from_raw_handle(raw as RawHandle) };
    Ok(PipeServer {
        handle: Some(handle),
        pipe_name: pipe_name.to_owned(),
    })
}

/// Worker-side connector. It verifies the actual server PID before allowing
/// message exchange.
pub fn connect_worker(
    pipe_name: &str,
    expected_core_pid: u32,
    timeout: Duration,
) -> Result<PipeConnection, PipeError> {
    validate_pipe_name(pipe_name)?;
    if expected_core_pid == 0 {
        return Err(PipeError::InvalidToken);
    }

    let wide_name = to_wide(pipe_name);
    let timeout_ms = timeout.as_millis().min(u32::MAX as u128) as u32;
    if unsafe { WaitNamedPipeW(wide_name.as_ptr(), timeout_ms) } == 0 {
        let error = unsafe { GetLastError() };
        return Err(PipeError::Io(io::Error::from_raw_os_error(error as i32)));
    }

    let raw = unsafe {
        CreateFileW(
            wide_name.as_ptr(),
            0x8000_0000 | 0x4000_0000, // GENERIC_READ | GENERIC_WRITE
            0,
            null(),
            OPEN_EXISTING,
            FILE_ATTRIBUTE_NORMAL,
            null_mut(),
        )
    };
    if raw == INVALID_HANDLE_VALUE {
        return Err(PipeError::Io(io::Error::last_os_error()));
    }

    let owned = unsafe { OwnedHandle::from_raw_handle(raw as RawHandle) };
    let mut actual_pid = 0_u32;
    if unsafe {
        GetNamedPipeServerProcessId(
            owned.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE,
            &mut actual_pid,
        )
    } == 0
    {
        return Err(PipeError::Io(io::Error::last_os_error()));
    }
    if actual_pid != expected_core_pid {
        return Err(PipeError::ProcessIdMismatch {
            expected: expected_core_pid,
            actual: actual_pid,
        });
    }

    let file = unsafe { File::from_raw_handle(owned.into_raw_handle()) };
    Ok(PipeConnection {
        file,
        peer_kind: PipePeerKind::Server,
    })
}

pub fn current_process_id() -> u32 {
    unsafe { GetCurrentProcessId() }
}

fn current_user_sid() -> Result<String, PipeError> {
    let mut token = null_mut();
    if unsafe { OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) } == 0 {
        return Err(PipeError::InvalidToken);
    }

    let token = unsafe { OwnedHandle::from_raw_handle(token as RawHandle) };
    let mut required = 0_u32;
    unsafe {
        GetTokenInformation(
            token.as_raw_handle() as _,
            TokenUser,
            null_mut(),
            0,
            &mut required,
        );
    }
    if required == 0 {
        return Err(PipeError::InvalidToken);
    }

    // usize storage preserves the alignment requirement of TOKEN_USER.
    let words = (required as usize).div_ceil(mem::size_of::<usize>());
    let mut storage = vec![0_usize; words];
    if unsafe {
        GetTokenInformation(
            token.as_raw_handle() as _,
            TokenUser,
            storage.as_mut_ptr() as *mut _,
            required,
            &mut required,
        )
    } == 0
    {
        return Err(PipeError::InvalidToken);
    }

    let token_user = unsafe { &*(storage.as_ptr() as *const TOKEN_USER) };
    let mut sid_string = null_mut();
    if unsafe { ConvertSidToStringSidW(token_user.User.Sid, &mut sid_string) } == 0 {
        return Err(PipeError::InvalidSid);
    }

    let mut length = 0_usize;
    unsafe {
        while *sid_string.add(length) != 0 {
            length += 1;
        }
    }
    let sid = String::from_utf16_lossy(unsafe { std::slice::from_raw_parts(sid_string, length) });
    unsafe {
        LocalFree(sid_string as _);
    }
    Ok(sid)
}

fn random_bytes_32() -> Result<[u8; 32], PipeError> {
    let mut output = [0_u8; 32];
    let status = unsafe {
        BCryptGenRandom(
            null_mut(),
            output.as_mut_ptr(),
            output.len() as u32,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    };
    if status != 0 {
        return Err(PipeError::RandomGenerationFailed(status));
    }
    Ok(output)
}

fn random_hex(byte_count: usize) -> Result<String, PipeError> {
    if byte_count == 0 || byte_count > 32 {
        return Err(PipeError::InvalidPipeName);
    }
    let mut bytes = vec![0_u8; byte_count];
    let status = unsafe {
        BCryptGenRandom(
            null_mut(),
            bytes.as_mut_ptr(),
            bytes.len() as u32,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    };
    if status != 0 {
        return Err(PipeError::RandomGenerationFailed(status));
    }

    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut output = String::with_capacity(byte_count * 2);
    for byte in bytes {
        output.push(HEX[(byte >> 4) as usize] as char);
        output.push(HEX[(byte & 0x0f) as usize] as char);
    }
    Ok(output)
}

fn validate_pipe_name(pipe_name: &str) -> Result<(), PipeError> {
    let Some(token) = pipe_name.strip_prefix(PIPE_NAME_PREFIX) else {
        return Err(PipeError::InvalidPipeName);
    };
    if token.is_empty()
        || token.len() > MAX_PIPE_NAME_TOKEN_LENGTH
        || !token
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
    {
        return Err(PipeError::InvalidPipeName);
    }
    Ok(())
}

fn to_wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

#[cfg(test)]
mod tests {
    use super::{
        connect_worker, create_instance, current_process_id, validate_pipe_name, MessageEnvelope,
    };
    use serde_json::json;
    use std::{thread, time::Duration};

    #[test]
    fn rejects_pipe_names_outside_the_avp_namespace() {
        assert!(validate_pipe_name(r"\\.\pipe\AVP_AI_OFFICE_0123456789abcdef").is_ok());
        assert!(validate_pipe_name(r"\\.\pipe\OTHER_0123456789abcdef").is_err());
        assert!(validate_pipe_name(r"\\.\pipe\AVP_AI_OFFICE_../../bad").is_err());
    }

    #[test]
    fn accept_wait_can_be_cancelled_before_worker_connects() {
        let (server, _pipe_name, _nonce) = create_instance().unwrap();
        let error = server
            .accept_with_cancel(
                current_process_id() + 1,
                Duration::from_secs(10),
                || true,
            )
            .unwrap_err();

        assert!(matches!(
            error,
            super::PipeError::Io(ref source)
                if source.kind() == std::io::ErrorKind::Interrupted
        ));
    }

    #[test]
    fn frame_read_can_be_cancelled_when_peer_is_silent() {
        let (server, pipe_name, _nonce) = create_instance().unwrap();
        let worker_pipe_name = pipe_name.clone();
        let expected_pid = current_process_id();

        let worker = thread::spawn(move || {
            connect_worker(
                &worker_pipe_name,
                expected_pid,
                Duration::from_secs(5),
            )
            .unwrap()
        });

        let mut core = server.accept(expected_pid, Duration::from_secs(5)).unwrap();
        let error = core
            .read_message_timeout_with_cancel(Duration::from_secs(10), || true)
            .unwrap_err();

        assert!(matches!(
            error,
            super::PipeError::Io(ref source)
                if source.kind() == std::io::ErrorKind::Interrupted
        ));
        worker.join().unwrap();
    }

    #[test]
    fn read_message_timeout_returns_when_peer_stays_silent() {
        let (server, pipe_name, _nonce) = create_instance().unwrap();
        let worker_name = pipe_name.clone();
        let expected_pid = current_process_id();

        let worker = thread::spawn(move || {
            let connection =
                connect_worker(&worker_name, expected_pid, Duration::from_secs(5)).unwrap();
            thread::sleep(Duration::from_millis(300));
            drop(connection);
        });

        let mut core = server.accept(expected_pid, Duration::from_secs(5)).unwrap();
        let error = core
            .read_message_timeout(Duration::from_millis(40))
            .unwrap_err();

        assert!(matches!(
            error,
            super::PipeError::Io(ref source) if source.kind() == std::io::ErrorKind::TimedOut
        ));
        worker.join().unwrap();
    }

    #[test]
    fn accept_can_be_cancelled_before_worker_connects() {
        let (server, _pipe_name, _nonce) = create_instance().unwrap();
        let error = match server.accept_with_cancel(
            current_process_id(),
            Duration::from_secs(5),
            || true,
        ) {
            Ok(_) => panic!("cancelled accept unexpectedly returned a connection"),
            Err(error) => error,
        };

        assert!(matches!(
            error,
            super::PipeError::Io(ref source)
                if source.kind() == std::io::ErrorKind::Interrupted
        ));
    }

    #[test]
    fn pending_frame_read_can_be_cancelled_by_shutdown() {
        let (server, pipe_name, _nonce) = create_instance().unwrap();
        let worker_name = pipe_name.clone();
        let expected_pid = current_process_id();

        let worker = thread::spawn(move || {
            connect_worker(&worker_name, expected_pid, Duration::from_secs(5)).unwrap()
        });

        let mut core = server.accept(expected_pid, Duration::from_secs(5)).unwrap();
        let error = core
            .read_message_timeout_with_cancel(Duration::from_secs(5), || true)
            .unwrap_err();

        assert!(matches!(
            error,
            super::PipeError::Io(ref source)
                if source.kind() == std::io::ErrorKind::Interrupted
        ));
        drop(core);
        drop(worker.join().unwrap());
    }

    #[test]
    fn restricted_named_pipe_accepts_only_the_expected_local_process() {
        let (server, pipe_name, _nonce) = create_instance().unwrap();
        let worker_name = pipe_name.clone();
        let expected_pid = current_process_id();

        let worker = thread::spawn(move || {
            connect_worker(&worker_name, expected_pid, Duration::from_secs(5)).unwrap()
        });

        let core = server.accept(expected_pid, Duration::from_secs(5)).unwrap();
        let client = worker.join().unwrap();

        assert_eq!(
            core.verify_peer_process_id(expected_pid).unwrap(),
            expected_pid
        );
        assert_eq!(
            client.verify_peer_process_id(expected_pid).unwrap(),
            expected_pid
        );

        assert!(matches!(
            core.verify_peer_process_id(expected_pid + 1),
            Err(super::PipeError::ProcessIdMismatch {
                expected,
                actual
            }) if expected == expected_pid + 1 && actual == expected_pid
        ));
        assert!(matches!(
            client.verify_peer_process_id(expected_pid + 1),
            Err(super::PipeError::ProcessIdMismatch {
                expected,
                actual
            }) if expected == expected_pid + 1 && actual == expected_pid
        ));
    }

    #[test]
    fn timeout_reader_drains_frames_larger_than_the_pipe_buffer() {
        const PAYLOAD_LENGTH: usize = 128 * 1024;

        let (server, pipe_name, _nonce) = create_instance().unwrap();
        let worker_name = pipe_name.clone();
        let expected_pid = current_process_id();

        let worker = thread::spawn(move || {
            let mut client =
                connect_worker(&worker_name, expected_pid, Duration::from_secs(5)).unwrap();
            let message = MessageEnvelope {
                protocol_version: crate::protocol::message::PROTOCOL_VERSION,
                message_id: "large-frame-test".to_owned(),
                session_id: "session-01".to_owned(),
                sequence: 1,
                kind: "PING".to_owned(),
                payload: json!({
                    "ping_sequence": 1,
                    "padding": "x".repeat(PAYLOAD_LENGTH)
                }),
            };
            client.write_message(&message).unwrap();
        });

        let mut core = server.accept(expected_pid, Duration::from_secs(5)).unwrap();
        let received = core.read_message_timeout(Duration::from_secs(10)).unwrap();
        worker.join().unwrap();

        assert_eq!(
            received.payload["padding"].as_str().unwrap().len(),
            PAYLOAD_LENGTH
        );
    }
}
