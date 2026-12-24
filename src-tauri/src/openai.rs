//! OpenAI API-key connection for the Windows desktop Core.
//! The secret is stored in the current Windows user's Credential Manager.
//! It is never returned to the webview or written to the repository.

use serde::Serialize;
use serde_json::Value;
use std::time::Duration;

const MODELS_ENDPOINT: &str = "https://api.openai.com/v1/models";
const REQUEST_TIMEOUT: Duration = Duration::from_secs(20);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionStatus {
    pub configured: bool,
    pub masked_key: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionTest {
    pub connected: bool,
    pub model_count: usize,
    pub sample_models: Vec<String>,
    pub checked_at_unix_ms: u128,
}

pub fn connection_status() -> Result<ConnectionStatus, String> {
    let key = credential_store::read_api_key()?;
    Ok(ConnectionStatus {
        configured: key.is_some(),
        masked_key: key.as_deref().map(mask_key),
    })
}

pub fn has_saved_api_key() -> bool {
    credential_store::read_api_key()
        .map(|value| value.is_some())
        .unwrap_or(false)
}

pub fn save_api_key(api_key: String) -> Result<(), String> {
    let trimmed = api_key.trim();
    if trimmed.len() < 20
        || trimmed.len() > 2_500
        || !trimmed.is_ascii()
        || trimmed
            .bytes()
            .any(|byte| byte.is_ascii_whitespace() || byte.is_ascii_control())
    {
        return Err("API Key không hợp lệ về định dạng. Hãy dán nguyên khóa, không có khoảng trắng hoặc xuống dòng.".to_owned());
    }

    credential_store::write_api_key(trimmed)
}

pub fn delete_api_key() -> Result<(), String> {
    credential_store::delete_api_key()
}

pub fn test_connection() -> Result<ConnectionTest, String> {
    let api_key = credential_store::read_api_key()?
        .ok_or_else(|| "Chưa lưu OpenAI API Key. Hãy nhập và lưu khóa trước.".to_owned())?;

    let config = ureq::Agent::config_builder()
        .timeout_global(Some(REQUEST_TIMEOUT))
        .build();
    let agent: ureq::Agent = config.into();

    let mut response = agent
        .get(MODELS_ENDPOINT)
        .header("Authorization", format!("Bearer {api_key}"))
        .call()
        .map_err(map_http_error)?;

    let body = response
        .body_mut()
        .read_to_string()
        .map_err(|error| format!("Đã kết nối nhưng không đọc được phản hồi OpenAI: {error}"))?;

    let payload: Value = serde_json::from_str(&body)
        .map_err(|_| "OpenAI trả về dữ liệu không đúng JSON từ /v1/models.".to_owned())?;

    let data = payload
        .get("data")
        .and_then(Value::as_array)
        .ok_or_else(|| {
            "API Key được chấp nhận nhưng phản hồi /v1/models thiếu danh sách data.".to_owned()
        })?;

    let mut models: Vec<String> = data
        .iter()
        .filter_map(|model| model.get("id").and_then(Value::as_str))
        .map(str::to_owned)
        .collect();
    models.sort();
    models.dedup();

    if models.is_empty() {
        return Err(
            "API Key đã xác thực, nhưng Project hiện không trả về model nào khả dụng.".to_owned(),
        );
    }

    let sample_models = models.iter().take(12).cloned().collect();
    let checked_at_unix_ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();

    Ok(ConnectionTest {
        connected: true,
        model_count: models.len(),
        sample_models,
        checked_at_unix_ms,
    })
}

fn mask_key(api_key: &str) -> String {
    let suffix = api_key
        .chars()
        .rev()
        .take(4)
        .collect::<String>()
        .chars()
        .rev()
        .collect::<String>();
    format!("••••••••{suffix}")
}

fn map_http_error(error: ureq::Error) -> String {
    match error {
        ureq::Error::StatusCode(401) => {
            "OpenAI từ chối API Key (HTTP 401). Kiểm tra khóa đã dán và Project/Organization.".to_owned()
        }
        ureq::Error::StatusCode(403) => {
            "OpenAI từ chối quyền truy cập (HTTP 403). Kiểm tra quyền Project hoặc chính sách tổ chức.".to_owned()
        }
        ureq::Error::StatusCode(429) => {
            "OpenAI trả HTTP 429. Kiểm tra hạn mức, billing hoặc giới hạn request của Project.".to_owned()
        }
        ureq::Error::StatusCode(code) => {
            format!("OpenAI API trả HTTP {code}. Kiểm tra cấu hình Project và trạng thái dịch vụ.")
        }
        other => format!("Không gọi được OpenAI API: {other}"),
    }
}

#[cfg(windows)]
mod credential_store {
    use std::{ffi::c_void, ptr};
    use windows_sys::Win32::{
        Foundation::FILETIME,
        Security::Credentials::{
            CredDeleteW, CredFree, CredReadW, CredWriteW, CREDENTIALW, CRED_PERSIST_LOCAL_MACHINE,
            CRED_TYPE_GENERIC,
        },
    };

    const TARGET: &str = "AVP_AI_OFFICE\\OpenAI_API_KEY";
    const USERNAME: &str = "AVP AI OFFICE";

    fn wide(value: &str) -> Vec<u16> {
        value.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn write_api_key(api_key: &str) -> Result<(), String> {
        let target = wide(TARGET);
        let username = wide(USERNAME);
        let mut blob = api_key.as_bytes().to_vec();

        let credential = CREDENTIALW {
            Flags: 0,
            Type: CRED_TYPE_GENERIC,
            TargetName: target.as_ptr() as *mut u16,
            Comment: ptr::null_mut(),
            LastWritten: FILETIME::default(),
            CredentialBlobSize: u32::try_from(blob.len())
                .map_err(|_| "API Key vượt quá giới hạn lưu trữ của Windows.".to_owned())?,
            CredentialBlob: blob.as_mut_ptr(),
            Persist: CRED_PERSIST_LOCAL_MACHINE,
            AttributeCount: 0,
            Attributes: ptr::null_mut(),
            TargetAlias: ptr::null_mut(),
            UserName: username.as_ptr() as *mut u16,
        };

        // SAFETY: all pointers in CREDENTIALW remain valid for this call.
        let ok = unsafe { CredWriteW(&credential, 0) };
        blob.fill(0);
        if ok == 0 {
            return Err(format!(
                "Không lưu được API Key vào Windows Credential Manager: {}",
                std::io::Error::last_os_error()
            ));
        }
        Ok(())
    }

    pub fn read_api_key() -> Result<Option<String>, String> {
        let target = wide(TARGET);
        let mut raw: *mut CREDENTIALW = ptr::null_mut();

        // SAFETY: target is NUL-terminated and raw receives the allocated result.
        let ok = unsafe { CredReadW(target.as_ptr(), CRED_TYPE_GENERIC, 0, &mut raw) };
        if ok == 0 {
            let error = std::io::Error::last_os_error();
            if error.raw_os_error() == Some(1168) {
                return Ok(None);
            }
            return Err(format!(
                "Không đọc được Windows Credential Manager: {error}"
            ));
        }

        if raw.is_null() {
            return Err("Windows Credential Manager trả về credential rỗng.".to_owned());
        }

        // Copy the credential blob before freeing the Win32 allocation.
        let decoded = unsafe {
            let credential = &*raw;
            if credential.CredentialBlob.is_null() || credential.CredentialBlobSize == 0 {
                Err("OpenAI API Key trong Windows Credential Manager đang rỗng.".to_owned())
            } else {
                let bytes = std::slice::from_raw_parts(
                    credential.CredentialBlob,
                    credential.CredentialBlobSize as usize,
                );
                String::from_utf8(bytes.to_vec()).map_err(|_| {
                    "OpenAI API Key trong Credential Manager không phải UTF-8.".to_owned()
                })
            }
        };

        // SAFETY: raw is the allocation returned by CredReadW.
        unsafe { CredFree(raw as *const c_void) };
        decoded.map(Some)
    }

    pub fn delete_api_key() -> Result<(), String> {
        let target = wide(TARGET);
        // SAFETY: target is a valid NUL-terminated UTF-16 credential target.
        let ok = unsafe { CredDeleteW(target.as_ptr(), CRED_TYPE_GENERIC, 0) };
        if ok == 0 {
            let error = std::io::Error::last_os_error();
            if error.raw_os_error() == Some(1168) {
                return Ok(());
            }
            return Err(format!(
                "Không xóa được API Key khỏi Windows Credential Manager: {error}"
            ));
        }
        Ok(())
    }
}

#[cfg(not(windows))]
mod credential_store {
    pub fn write_api_key(_api_key: &str) -> Result<(), String> {
        Err("OpenAI API Key hiện chỉ được lưu trong Windows Credential Manager của ứng dụng Desktop PC2.".to_owned())
    }

    pub fn read_api_key() -> Result<Option<String>, String> {
        Err("OpenAI API Key hiện chỉ được quản lý trong ứng dụng Windows Desktop PC2.".to_owned())
    }

    pub fn delete_api_key() -> Result<(), String> {
        Err("Xóa OpenAI API Key chỉ được hỗ trợ trong ứng dụng Windows Desktop PC2.".to_owned())
    }
}
