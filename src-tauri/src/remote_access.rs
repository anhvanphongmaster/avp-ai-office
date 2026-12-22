#[cfg(not(windows))]
use std::fs::File;
#[cfg(not(windows))]
use std::io::Read;
use std::time::{Duration, Instant};

const PAIRING_CODE_TTL: Duration = Duration::from_secs(90);
const PAIR_REQUEST_TTL: Duration = Duration::from_secs(120);
const SESSION_TTL: Duration = Duration::from_secs(8 * 60 * 60);
const MAX_PAIR_ATTEMPTS: u8 = 5;
const MAX_SESSIONS: usize = 5;

#[derive(Default)]
struct PairingState {
    code: Option<PairingCode>,
    failed_attempts: u8,
    pending: Option<PendingPair>,
    sessions: Vec<RemoteSession>,
}

struct PairingCode {
    value: String,
    expires_at: Instant,
}

struct PendingPair {
    request_id: String,
    client_name: String,
    expires_at: Instant,
    approved_token: Option<String>,
}

struct RemoteSession {
    token: String,
    client_name: String,
    pair_request_id: String,
    expires_at: Instant,
}

#[derive(Clone, Default)]
pub struct RemoteAccessManager {
    state: std::sync::Arc<std::sync::Mutex<PairingState>>,
}

impl RemoteAccessManager {
    pub fn create_pairing_code(&self) -> Result<String, String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let mut random = [0_u8; 4];
        secure_random(&mut random)?;
        let number = u32::from_le_bytes(random) % 1_000_000;
        state.code = Some(PairingCode {
            value: format!("{number:06}"),
            expires_at: Instant::now() + PAIRING_CODE_TTL,
        });
        state.failed_attempts = 0;
        state.pending = None;
        Ok(state
            .code
            .as_ref()
            .expect("pairing code was set")
            .value
            .clone())
    }

    pub fn request_pair(&self, code: &str, client_name: &str) -> Result<String, String> {
        let code = code.trim();
        let client_name = client_name.trim();
        if !valid_pairing_code(code) {
            return Err("Mã ghép đôi phải gồm đúng 6 chữ số.".into());
        }
        if client_name.is_empty()
            || client_name.len() > 64
            || client_name.chars().any(char::is_control)
        {
            return Err("Tên thiết bị không hợp lệ.".into());
        }
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let now = Instant::now();
        if state
            .pending
            .as_ref()
            .is_some_and(|pending| pending.expires_at > now)
        {
            return Err("Đang có một yêu cầu ghép đôi chờ Desktop xác nhận.".into());
        }
        let Some(pairing) = state.code.as_ref() else {
            return Err("Không có mã ghép đôi đang hoạt động.".into());
        };
        if pairing.expires_at <= now {
            state.code = None;
            state.failed_attempts = 0;
            return Err("Mã ghép đôi đã hết hạn.".into());
        }
        if !constant_time_equal(pairing.value.as_bytes(), code.as_bytes()) {
            state.failed_attempts = state.failed_attempts.saturating_add(1);
            if state.failed_attempts >= MAX_PAIR_ATTEMPTS {
                state.code = None;
                state.failed_attempts = 0;
            }
            return Err("Mã ghép đôi không chính xác.".into());
        }
        if state
            .sessions
            .iter()
            .filter(|session| session.expires_at > now)
            .count()
            >= MAX_SESSIONS
        {
            return Err("Đã đạt giới hạn số thiết bị được ghép đôi.".into());
        }
        let mut request_random = [0_u8; 16];
        secure_random(&mut request_random)?;
        let request_id = format!("pair-{}", hex_encode(&request_random));
        state.code = None;
        state.failed_attempts = 0;
        state.pending = Some(PendingPair {
            request_id: request_id.clone(),
            client_name: client_name.to_string(),
            expires_at: now + PAIR_REQUEST_TTL,
            approved_token: None,
        });
        Ok(request_id)
    }

    pub fn pending_pair(&self) -> Result<Option<(String, String)>, String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let now = Instant::now();
        if state
            .pending
            .as_ref()
            .is_some_and(|pending| pending.expires_at <= now)
        {
            state.pending = None;
        }
        Ok(state
            .pending
            .as_ref()
            .map(|pending| (pending.request_id.clone(), pending.client_name.clone())))
    }

    pub fn approve_pair(&self, request_id: &str) -> Result<(), String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let now = Instant::now();
        state.sessions.retain(|session| session.expires_at > now);
        if state.sessions.len() >= MAX_SESSIONS {
            return Err("Đã đạt giới hạn số thiết bị được ghép đôi.".into());
        }
        let pending = state
            .pending
            .as_mut()
            .ok_or("Không có yêu cầu ghép đôi đang chờ.")?;
        if pending.request_id != request_id || pending.expires_at <= now {
            return Err("Yêu cầu ghép đôi không còn hợp lệ.".into());
        }
        if pending.approved_token.is_some() {
            return Err("Yêu cầu ghép đôi đã được phê duyệt.".into());
        }
        let mut token_bytes = [0_u8; 32];
        secure_random(&mut token_bytes)?;
        let token = hex_encode(&token_bytes);
        pending.approved_token = Some(token);
        Ok(())
    }

    pub fn deny_pair(&self, request_id: &str) -> Result<(), String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let now = Instant::now();
        let valid = state
            .pending
            .as_ref()
            .is_some_and(|pending| pending.request_id == request_id && pending.expires_at > now);
        if !valid {
            state.pending = None;
            return Err("Yêu cầu ghép đôi không còn hợp lệ.".into());
        }
        let approved_token = state
            .pending
            .as_ref()
            .and_then(|pending| pending.approved_token.clone());
        if let Some(token) = approved_token {
            state
                .sessions
                .retain(|session| !constant_time_equal(session.token.as_bytes(), token.as_bytes()));
        }
        state.pending = None;
        Ok(())
    }

    pub fn poll_pair(&self, request_id: &str) -> Result<PairPoll, String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let now = Instant::now();
        let valid = state
            .pending
            .as_ref()
            .is_some_and(|pending| pending.request_id == request_id && pending.expires_at > now);
        if !valid {
            state.pending = None;
            return Err("Yêu cầu ghép đôi đã hết hạn hoặc bị từ chối.".into());
        }
        if let Some(token) = state
            .pending
            .as_ref()
            .and_then(|pending| pending.approved_token.clone())
        {
            return Ok(PairPoll::Approved {
                session_token: token,
                expires_in_seconds: SESSION_TTL.as_secs(),
            });
        }
        Ok(PairPoll::Pending)
    }

    pub fn acknowledge_pair(&self, request_id: &str, token: &str) -> Result<(), String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let now = Instant::now();
        state.sessions.retain(|session| session.expires_at > now);
        if let Some(existing) = state
            .sessions
            .iter()
            .find(|session| session.pair_request_id == request_id)
        {
            return if constant_time_equal(existing.token.as_bytes(), token.as_bytes()) {
                Ok(())
            } else {
                Err("Token xác nhận ghép đôi không hợp lệ.".into())
            };
        }
        let valid = state
            .pending
            .as_ref()
            .is_some_and(|pending| pending.request_id == request_id && pending.expires_at > now);
        if !valid {
            state.pending = None;
            return Err("Yêu cầu ghép đôi đã hết hạn hoặc bị từ chối.".into());
        }
        let Some((approved_token, client_name)) = state.pending.as_ref().and_then(|pending| {
            pending
                .approved_token
                .as_ref()
                .map(|token| (token.clone(), pending.client_name.clone()))
        }) else {
            return Err("Desktop chưa phê duyệt yêu cầu ghép đôi.".into());
        };
        if !constant_time_equal(approved_token.as_bytes(), token.as_bytes()) {
            return Err("Token xác nhận ghép đôi không hợp lệ.".into());
        }
        if state.sessions.len() >= MAX_SESSIONS {
            state.pending = None;
            return Err("Đã đạt giới hạn số thiết bị được ghép đôi.".into());
        }
        state.sessions.push(RemoteSession {
            token: approved_token,
            client_name,
            pair_request_id: request_id.to_string(),
            expires_at: now + SESSION_TTL,
        });
        state.pending = None;
        Ok(())
    }

    pub fn validate_session(&self, token: &str) -> Result<String, String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let now = Instant::now();
        state.sessions.retain(|session| session.expires_at > now);
        state
            .sessions
            .iter()
            .find(|session| constant_time_equal(session.token.as_bytes(), token.as_bytes()))
            .map(|session| session.client_name.clone())
            .ok_or_else(|| "Phiên điều khiển không hợp lệ, hết hạn hoặc đã bị thu hồi.".into())
    }

    pub fn revoke_session(&self, token: &str) -> Result<(), String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        let before = state.sessions.len();
        state
            .sessions
            .retain(|session| !constant_time_equal(session.token.as_bytes(), token.as_bytes()));
        if state.sessions.len() == before {
            return Err("Không tìm thấy phiên cần thu hồi.".into());
        }
        Ok(())
    }

    pub fn revoke_all(&self) -> Result<(), String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Remote access lock bị lỗi.")?;
        state.code = None;
        state.failed_attempts = 0;
        state.pending = None;
        state.sessions.clear();
        Ok(())
    }
}

pub enum PairPoll {
    Pending,
    Approved {
        session_token: String,
        expires_in_seconds: u64,
    },
}

fn valid_pairing_code(value: &str) -> bool {
    value.len() == 6 && value.bytes().all(|byte| byte.is_ascii_digit())
}

fn constant_time_equal(left: &[u8], right: &[u8]) -> bool {
    let mut difference = left.len() ^ right.len();
    let max_len = left.len().max(right.len());
    for index in 0..max_len {
        difference |= usize::from(*left.get(index).unwrap_or(&0) ^ *right.get(index).unwrap_or(&0));
    }
    difference == 0
}

fn hex_encode(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut output = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        output.push(HEX[(byte >> 4) as usize] as char);
        output.push(HEX[(byte & 0x0f) as usize] as char);
    }
    output
}

#[cfg(windows)]
fn secure_random(output: &mut [u8]) -> Result<(), String> {
    #[link(name = "bcrypt")]
    extern "system" {
        fn BCryptGenRandom(
            algorithm: *mut std::ffi::c_void,
            buffer: *mut u8,
            length: u32,
            flags: u32,
        ) -> i32;
    }
    const BCRYPT_USE_SYSTEM_PREFERRED_RNG: u32 = 0x00000002;
    let status = unsafe {
        BCryptGenRandom(
            std::ptr::null_mut(),
            output.as_mut_ptr(),
            output.len() as u32,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    };
    if status == 0 {
        Ok(())
    } else {
        Err(format!(
            "Windows CNG không tạo được số ngẫu nhiên an toàn: NTSTATUS {status:#x}."
        ))
    }
}

#[cfg(not(windows))]
fn secure_random(output: &mut [u8]) -> Result<(), String> {
    File::open("/dev/urandom")
        .and_then(|mut source| source.read_exact(output))
        .map_err(|error| format!("Không đọc được nguồn ngẫu nhiên hệ thống: {error}"))
}

#[cfg(test)]
mod tests {
    use super::{PairPoll, RemoteAccessManager};

    #[test]
    fn pairing_requires_local_approval_and_acknowledges_token_idempotently() {
        let manager = RemoteAccessManager::default();
        let code = manager.create_pairing_code().unwrap();
        let request_id = manager.request_pair(&code, "iPhone Safari").unwrap();
        assert!(manager.validate_session("not-a-token").is_err());
        assert!(matches!(
            manager.poll_pair(&request_id).unwrap(),
            PairPoll::Pending
        ));
        assert_eq!(
            manager.pending_pair().unwrap(),
            Some((request_id.clone(), "iPhone Safari".into()))
        );
        manager.approve_pair(&request_id).unwrap();
        assert!(manager.approve_pair(&request_id).is_err());
        assert!(manager.state.lock().unwrap().sessions.is_empty());
        let token = match manager.poll_pair(&request_id).unwrap() {
            PairPoll::Approved {
                session_token,
                expires_in_seconds,
            } => {
                assert_eq!(expires_in_seconds, 8 * 60 * 60);
                session_token
            }
            PairPoll::Pending => panic!("approval must release a token"),
        };
        assert!(manager.state.lock().unwrap().sessions.is_empty());
        let retry_token = match manager.poll_pair(&request_id).unwrap() {
            PairPoll::Approved { session_token, .. } => session_token,
            PairPoll::Pending => panic!("approved token must be retryable until acknowledged"),
        };
        assert_eq!(token, retry_token);
        manager.acknowledge_pair(&request_id, &token).unwrap();
        manager.acknowledge_pair(&request_id, &token).unwrap();
        assert_eq!(manager.state.lock().unwrap().sessions.len(), 1);
        assert_eq!(manager.validate_session(&token).unwrap(), "iPhone Safari");
        assert!(manager.poll_pair(&request_id).is_err());
        assert!(manager.pending_pair().unwrap().is_none());
        assert!(manager.approve_pair(&request_id).is_err());
    }

    #[test]
    fn pairing_code_is_single_use_and_failed_attempts_are_limited() {
        let manager = RemoteAccessManager::default();
        let code = manager.create_pairing_code().unwrap();
        let wrong_code = if code == "000000" { "000001" } else { "000000" };
        for _ in 0..5 {
            assert!(manager.request_pair(wrong_code, "iPhone").is_err());
        }
        assert!(manager.request_pair(&code, "iPhone").is_err());
        let next = manager.create_pairing_code().unwrap();
        let request_id = manager.request_pair(&next, "iPhone").unwrap();
        assert!(manager.request_pair(&next, "second device").is_err());
        manager.deny_pair(&request_id).unwrap();
        assert!(manager.pending_pair().unwrap().is_none());
    }

    #[test]
    fn denying_an_approved_but_unclaimed_pair_does_not_create_a_session() {
        let manager = RemoteAccessManager::default();
        let code = manager.create_pairing_code().unwrap();
        let request_id = manager.request_pair(&code, "iPhone").unwrap();
        manager.approve_pair(&request_id).unwrap();
        assert!(manager.state.lock().unwrap().sessions.is_empty());
        manager.deny_pair(&request_id).unwrap();
        assert!(manager.state.lock().unwrap().sessions.is_empty());
        assert!(manager.poll_pair(&request_id).is_err());
    }

    #[test]
    fn acknowledgement_rejects_wrong_token_without_creating_session() {
        let manager = RemoteAccessManager::default();
        let code = manager.create_pairing_code().unwrap();
        let request_id = manager.request_pair(&code, "iPhone").unwrap();
        manager.approve_pair(&request_id).unwrap();
        assert!(manager
            .acknowledge_pair(&request_id, "not-the-token")
            .is_err());
        assert!(manager.state.lock().unwrap().sessions.is_empty());
    }

    #[test]
    fn revocation_invalidates_a_previously_issued_session() {
        let manager = RemoteAccessManager::default();
        let code = manager.create_pairing_code().unwrap();
        let request_id = manager.request_pair(&code, "iPhone").unwrap();
        manager.approve_pair(&request_id).unwrap();
        let token = match manager.poll_pair(&request_id).unwrap() {
            PairPoll::Approved { session_token, .. } => session_token,
            PairPoll::Pending => panic!("approval expected"),
        };
        manager.acknowledge_pair(&request_id, &token).unwrap();
        manager.revoke_session(&token).unwrap();
        assert!(manager.validate_session(&token).is_err());
    }

    #[test]
    fn global_revoke_invalidates_all_sessions_and_pending_pairing() {
        let manager = RemoteAccessManager::default();
        let code = manager.create_pairing_code().unwrap();
        let request_id = manager.request_pair(&code, "iPhone").unwrap();
        manager.approve_pair(&request_id).unwrap();
        let token = match manager.poll_pair(&request_id).unwrap() {
            PairPoll::Approved { session_token, .. } => session_token,
            PairPoll::Pending => panic!("approval expected"),
        };
        manager.acknowledge_pair(&request_id, &token).unwrap();
        manager.revoke_all().unwrap();
        assert!(manager.validate_session(&token).is_err());
        assert!(manager.pending_pair().unwrap().is_none());
    }
}
