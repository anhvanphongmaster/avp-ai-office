#![cfg(windows)]

use std::ffi::c_void;
use std::fs::File;
use std::io;
use std::os::windows::io::{AsRawHandle, FromRawHandle};
use std::os::windows::ffi::OsStringExt;
use std::path::PathBuf;
use std::ptr::{null, null_mut};

use windows_sys::Win32::Foundation::{
    CloseHandle, GetLastError, LocalFree, ERROR_PIPE_CONNECTED, HANDLE, HLOCAL,
    INVALID_HANDLE_VALUE,
};
use windows_sys::Win32::Security::Authorization::{
    ConvertStringSecurityDescriptorToSecurityDescriptorW, SDDL_REVISION_1,
};
use windows_sys::Win32::Security::{
    GetTokenInformation, SECURITY_ATTRIBUTES, TOKEN_QUERY, TOKEN_USER, TokenUser,
};
use windows_sys::Win32::Security::Cryptography::{
    BCryptGenRandom, BCRYPT_USE_SYSTEM_PREFERRED_RNG,
};
use windows_sys::Win32::Storage::FileSystem::{
    FILE_FLAG_FIRST_PIPE_INSTANCE, PIPE_ACCESS_DUPLEX,
};
use windows_sys::Win32::System::Pipes::{
    ConnectNamedPipe, GetNamedPipeClientProcessId, PIPE_READMODE_BYTE, PIPE_REJECT_REMOTE_CLIENTS,
    PIPE_TYPE_BYTE, PIPE_WAIT,
};
use windows_sys::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};

const PIPE_BUFFER_SIZE: u32 = 64 * 1024;
const PIPE_PREFIX: &str = r"\\.\pipe\avp-ai-office-";

struct OwnedHandle(HANDLE);

impl Drop for OwnedHandle {
    fn drop(&mut self) {
        if !self.0.is_null() && self.0 != INVALID_HANDLE_VALUE {
            unsafe {
                CloseHandle(self.0);
            }
        }
    }
}

struct LocalAllocation(*mut c_void);

impl Drop for LocalAllocation {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe {
                LocalFree(self.0 as HLOCAL);
            }
        }
    }
}

/// A single-instance, local-only pipe endpoint protected by a user-specific DACL.
///
/// The caller must invoke connect on a blocking worker thread. This type does
/// not start a Worker process and does not mark any Worker as Ready by itself.
pub struct SecureNamedPipeServer {
    pipe_name: String,
    file: File,
}

impl SecureNamedPipeServer {
    pub fn create() -> io::Result<Self> {
        let pipe_name = create_pipe_name()?;
        let sid = current_user_sid()?;
        let sddl = format!("D:P(A;;GA;;;{sid})(A;;GA;;;SY)");
        let sddl_wide = encode_wide_terminated(&sddl);

        let mut security_descriptor = null_mut();
        let converted = unsafe {
            ConvertStringSecurityDescriptorToSecurityDescriptorW(
                sddl_wide.as_ptr(),
                SDDL_REVISION_1,
                &mut security_descriptor,
                null_mut(),
            )
        };
        if converted == 0 || security_descriptor.is_null() {
            return Err(last_os_error("convert the pipe security descriptor"));
        }
        let security_descriptor = LocalAllocation(security_descriptor);

        let mut attributes = SECURITY_ATTRIBUTES {
            nLength: std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,
            lpSecurityDescriptor: security_descriptor.0,
            bInheritHandle: 0,
        };

        let name_wide = encode_wide_terminated(&pipe_name);
        let handle = unsafe {
            windows_sys::Win32::System::Pipes::CreateNamedPipeW(
                name_wide.as_ptr(),
                PIPE_ACCESS_DUPLEX | FILE_FLAG_FIRST_PIPE_INSTANCE,
                PIPE_TYPE_BYTE | PIPE_READMODE_BYTE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS,
                1,
                PIPE_BUFFER_SIZE,
                PIPE_BUFFER_SIZE,
                0,
                &mut attributes,
            )
        };

        if handle == INVALID_HANDLE_VALUE || handle.is_null() {
            return Err(last_os_error("create the secured named pipe"));
        }

        // SAFETY: CreateNamedPipeW returned a valid, exclusively owned handle.
        let file = unsafe { File::from_raw_handle(handle as _) };
        Ok(Self { pipe_name, file })
    }

    pub fn pipe_name(&self) -> &str {
        &self.pipe_name
    }

    /// Waits for one client. ERROR_PIPE_CONNECTED is valid if the client wins
    /// the race and connects before ConnectNamedPipe is called.
    pub fn connect(&self) -> io::Result<()> {
        let connected = unsafe { ConnectNamedPipe(self.raw_handle(), null_mut()) };
        if connected != 0 {
            return Ok(());
        }

        let error = unsafe { GetLastError() };
        if error == ERROR_PIPE_CONNECTED {
            return Ok(());
        }
        Err(io::Error::from_raw_os_error(error as i32))
    }

    /// Returns the PID reported by Windows for the connected pipe client.
    /// Never substitute a PID supplied by the client's JSON message.
    pub fn client_process_id(&self) -> io::Result<u32> {
        let mut process_id = 0_u32;
        let result = unsafe {
            GetNamedPipeClientProcessId(self.raw_handle(), &mut process_id)
        };
        if result == 0 || process_id == 0 {
            return Err(last_os_error("read the named-pipe client process ID"));
        }
        Ok(process_id)
    }

    pub fn into_file(self) -> File {
        self.file
    }

    fn raw_handle(&self) -> HANDLE {
        self.file.as_raw_handle() as HANDLE
    }
}

pub fn generate_worker_session_material() -> io::Result<(String, [u8; 32])> {
    let session_id = random_hex(16)?;
    let mut nonce = [0_u8; 32];
    let status = unsafe {
        BCryptGenRandom(
            null_mut(),
            nonce.as_mut_ptr(),
            nonce.len() as u32,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    };
    if status != 0 {
        return Err(io::Error::other(format!(
            "Windows RNG failed with NTSTATUS 0x{:08X}",
            status as u32
        )));
    }
    Ok((session_id, nonce))
}

fn create_pipe_name() -> io::Result<String> {
    Ok(format!("{PIPE_PREFIX}{}", random_hex(16)?))
}

fn random_hex(length: usize) -> io::Result<String> {
    let mut bytes = vec![0_u8; length];
    let status = unsafe {
        BCryptGenRandom(
            null_mut(),
            bytes.as_mut_ptr(),
            bytes.len() as u32,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    };
    if status != 0 {
        return Err(io::Error::other(format!(
            "Windows RNG failed with NTSTATUS 0x{:08X}",
            status as u32
        )));
    }
    Ok(encode_hex(&bytes))
}

fn encode_hex(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut output = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        output.push(HEX[(byte >> 4) as usize] as char);
        output.push(HEX[(byte & 0x0f) as usize] as char);
    }
    output
}

fn encode_wide_terminated(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

fn current_user_sid() -> io::Result<String> {
    let mut token = null_mut();
    let opened = unsafe { OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) };
    if opened == 0 || token.is_null() {
        return Err(last_os_error("open the current process token"));
    }
    let token = OwnedHandle(token);

    let mut required = 0_u32;
    unsafe {
        GetTokenInformation(
            token.0,
            TokenUser,
            null_mut(),
            0,
            &mut required,
        );
    }
    if required == 0 {
        return Err(last_os_error("size the current-user token information"));
    }

    // u64 backing storage guarantees alignment for TOKEN_USER.
    let word_count = (required as usize).div_ceil(std::mem::size_of::<u64>());
    let mut storage = vec![0_u64; word_count];
    let queried = unsafe {
        GetTokenInformation(
            token.0,
            TokenUser,
            storage.as_mut_ptr().cast::<c_void>(),
            (storage.len() * std::mem::size_of::<u64>()) as u32,
            &mut required,
        )
    };
    if queried == 0 {
        return Err(last_os_error("read the current-user token information"));
    }

    let user = unsafe { &*(storage.as_ptr().cast::<TOKEN_USER>()) };
    let mut sid_wide = null_mut();
    let converted = unsafe {
        windows_sys::Win32::Security::Authorization::ConvertSidToStringSidW(
            user.User.Sid,
            &mut sid_wide,
        )
    };
    if converted == 0 || sid_wide.is_null() {
        return Err(last_os_error("convert the current-user SID"));
    }
    let sid_allocation = LocalAllocation(sid_wide.cast::<c_void>());

    let mut length = 0_usize;
    unsafe {
        while *sid_wide.add(length) != 0 {
            length += 1;
        }
    }
    let sid = std::ffi::OsString::from_wide(unsafe {
        std::slice::from_raw_parts(sid_wide, length)
    })
    .into_string()
    .map_err(|_| io::Error::other("current-user SID contains invalid UTF-16"))?;

    drop(sid_allocation);
    Ok(sid)
}

fn last_os_error(stage: &'static str) -> io::Error {
    let code = unsafe { GetLastError() };
    io::Error::new(
        io::ErrorKind::Other,
        format!("{stage} failed with Win32 error {code}"),
    )
}

#[cfg(test)]
mod tests {
    use super::{generate_worker_session_material, SecureNamedPipeServer};
    use std::fs::OpenOptions;
    use std::thread;

    #[test]
    fn creates_a_unique_random_worker_endpoint_and_session_material() {
        let first = SecureNamedPipeServer::create().unwrap();
        let second = SecureNamedPipeServer::create().unwrap();
        assert_ne!(first.pipe_name(), second.pipe_name());

        let (session_a, nonce_a) = generate_worker_session_material().unwrap();
        let (session_b, nonce_b) = generate_worker_session_material().unwrap();
        assert_ne!(session_a, session_b);
        assert_ne!(nonce_a, nonce_b);
        assert_eq!(session_a.len(), 32);
    }

    #[test]
    fn accepts_a_local_client_and_reads_its_os_process_id() {
        let server = SecureNamedPipeServer::create().unwrap();
        let endpoint = server.pipe_name().to_owned();

        let client = thread::spawn(move || {
            OpenOptions::new()
                .read(true)
                .write(true)
                .open(endpoint)
                .unwrap()
        });

        server.connect().unwrap();
        let _client_file = client.join().unwrap();
        let client_pid = server.client_process_id().unwrap();

        assert_eq!(client_pid, std::process::id());
    }
}
