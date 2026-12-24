//! OpenAI API-key connection for the Windows desktop Core.
//! The secret is stored in the current Windows user's Credential Manager.
//! It is never returned to the webview or written to the repository.

use serde::Serialize;
use serde_json::Value;
use std::time::Duration;

use crate::tasks::domain::{AgentPlan, RequiredCapability, MAX_PLAN_TASKS};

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

/// Uses OpenAI Structured Outputs to make CEO planning a validated, auditable
/// operation. The planner returns assignments only; Core validates and persists
/// them, and no subtask is dispatched until the Owner approves the plan.
pub fn plan_owner_request(description: &str) -> Result<AgentPlan, String> {
    const RESPONSES_ENDPOINT: &str = "https://api.openai.com/v1/responses";
    const MODEL: &str = "gpt-6.3-astra";
    const PLANNING_TIMEOUT: Duration = Duration::from_secs(90);

    let request = description.trim();
    if request.is_empty() || request.chars().count() > 80_000 {
        return Err("Yêu cầu lập kế hoạch trống hoặc vượt quá 80000 ký tự.".to_owned());
    }
    let api_key = credential_store::read_api_key()?.ok_or_else(|| {
        "Chưa cấu hình OpenAI API Key trên PC2. CEO AI Planner không thể lập kế hoạch.".to_owned()
    })?;

    let schema = serde_json::json!({
        "type": "object",
        "properties": {
            "title": { "type": "string" },
            "summary": { "type": "string" },
            "tasks": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "title": { "type": "string" },
                        "description": { "type": "string" },
                        "agentId": {
                            "type": "string",
                            "enum": ["research-data", "research", "content", "media", "customer", "technology", "social"]
                        },
                        "reason": { "type": "string" },
                        "requiredCapability": {
                            "type": "string",
                            "enum": ["text_only", "local_files", "code_workspace", "windows_gui"]
                        }
                    },
                    "required": ["title", "description", "agentId", "reason", "requiredCapability"],
                    "additionalProperties": false
                }
            }
        },
        "required": ["title", "summary", "tasks"],
        "additionalProperties": false
    });
    let instructions = [
        "You are the CEO / AI Director of AVP AI OFFICE.",
        "Analyze the Owner request and create a concise execution plan with between 1 and 5 work items.",
        "Assign each item to exactly one specialist Agent using only the allowed agentId enum.",
        "Use research for Quality Assurance / IPQC / defects / SOP; research-data for analysis and research; content for Excel education and written learning content; media for video/image/audio production; customer for client and project coordination; technology for software, code and automation; social for marketing and social channels.",
        "Split work only when distinct specialist contributions are genuinely useful. Keep a simple request as one work item.",
        "Order items in a sensible execution sequence. Each description must be independently actionable and state expected deliverables.",
        "Set required_capability to text_only only when the Agent can complete the item using reasoning and text generation without accessing local files, a repository, another application, or the Windows desktop.",
        "Use local_files when reading or writing local files is necessary; code_workspace when inspecting or editing a local code repository; windows_gui when operating a Windows application or its visible interface is required. Code workspace tasks must be assigned to agent_id technology.",
        "Never claim that a capability exists just because it is requested. The Core will keep unsupported capability tasks queued until the corresponding adapter is available.",
        "Do not call tools, do not claim to have executed work, and do not create tasks yourself. Return only the JSON object required by the schema."
    ].join(" ");
    let body = serde_json::json!({
        "model": MODEL,
        "instructions": instructions,
        "input": format!("Owner request:\n{request}"),
        "text": {
            "format": {
                "type": "json_schema",
                "name": "avp_ceo_agent_plan",
                "strict": true,
                "schema": schema
            }
        },
        "max_output_tokens": 2600,
        "store": false
    });
    let body = serde_json::to_string(&body)
        .map_err(|error| format!("Không tạo được CEO planning request: {error}"))?;

    let config = ureq::Agent::config_builder()
        .timeout_global(Some(PLANNING_TIMEOUT))
        .build();
    let agent: ureq::Agent = config.into();
    let mut response = agent
        .post(RESPONSES_ENDPOINT)
        .header("Authorization", format!("Bearer {api_key}"))
        .header("Content-Type", "application/json")
        .send(body)
        .map_err(map_http_error)?;
    let response_body = response
        .body_mut()
        .read_to_string()
        .map_err(|error| format!("Không đọc được CEO planning response: {error}"))?;
    let payload: Value = serde_json::from_str(&response_body)
        .map_err(|_| "OpenAI trả về CEO planning response không đúng JSON.".to_owned())?;

    if payload.get("status").and_then(Value::as_str) == Some("incomplete") {
        let reason = payload
            .get("incomplete_details")
            .and_then(|value| value.get("reason"))
            .and_then(Value::as_str)
            .unwrap_or("unknown");
        return Err(format!(
            "CEO AI Planner trả kết quả chưa hoàn chỉnh ({reason}); chưa tạo task nào."
        ));
    }

    let plan_text = extract_response_text(&payload)?;
    let plan: AgentPlan = serde_json::from_str(&plan_text)
        .map_err(|_| "CEO AI Planner trả về JSON không đúng cấu trúc AgentPlan.".to_owned())?;

    if plan.title.trim().is_empty()
        || plan.title.chars().count() > 160
        || plan.summary.trim().is_empty()
        || plan.summary.chars().count() > 4_000
        || plan.tasks.is_empty()
        || plan.tasks.len() > MAX_PLAN_TASKS
    {
        return Err(
            "CEO AI Planner trả về kế hoạch không hợp lệ: cần tiêu đề, tóm tắt và từ 1 đến 5 task."
                .to_owned(),
        );
    }

    const ALLOWED_AGENTS: [&str; 7] = [
        "research-data",
        "research",
        "content",
        "media",
        "customer",
        "technology",
        "social",
    ];
    for (index, item) in plan.tasks.iter().enumerate() {
        if item.title.trim().is_empty()
            || item.title.chars().count() > 160
            || item.description.trim().is_empty()
            || item.description.chars().count() > 6_000
            || item.reason.trim().is_empty()
            || item.reason.chars().count() > 1_000
            || !ALLOWED_AGENTS.contains(&item.agent_id.as_str())
        {
            return Err(format!(
                "CEO AI Planner trả về task số {} không hợp lệ.",
                index + 1
            ));
        }
        match item.required_capability {
            RequiredCapability::TextOnly
            | RequiredCapability::LocalFiles
            | RequiredCapability::WindowsGui => {}
            RequiredCapability::CodeWorkspace if item.agent_id == "technology" => {}
            RequiredCapability::CodeWorkspace => {
                return Err(format!(
                    "CEO AI Planner phải giao Code Workspace cho Web & Technology (task {}).",
                    index + 1
                ));
            }
        }
    }

    Ok(plan)
}

/// Executes one text-only Agent turn through the Responses API.
/// No tools are enabled here: this adapter cannot publish, send messages, or change files.
pub fn execute_task(
    agent_id: &str,
    task_description: &str,
    previous_output: Option<&str>,
) -> Result<String, String> {
    const RESPONSES_ENDPOINT: &str = "https://api.openai.com/v1/responses";
    const MODEL: &str = "gpt-6.3-astra";
    const EXECUTION_TIMEOUT: Duration = Duration::from_secs(120);

    if task_description.trim().is_empty() || task_description.chars().count() > 20_000 {
        return Err("Nội dung Task không hợp lệ hoặc vượt quá 20000 ký tự.".to_owned());
    }
    let role = match agent_id {
        "executive" => "Executive & Planning",
        "research-data" => "Research & Data",
        "research" => "Quality Assurance",
        "content" => "Content & Education",
        "media" => "Media Production",
        "customer" => "Client & Projects",
        "technology" => "Web & Technology",
        "social" => "Social & Communications",
        _ => return Err("Agent ID không được phép sử dụng OpenAI Runtime.".to_owned()),
    };
    let api_key = credential_store::read_api_key()?
        .ok_or_else(|| "Chưa cấu hình OpenAI API Key trên PC2.".to_owned())?;

    let instructions = format!(
        "You are the {role} Agent in AVP AI OFFICE. Work only within this Agent's role.          Produce a useful, structured result for the Owner. Be precise, state assumptions,          distinguish verified facts from proposals, and list any missing inputs.          You do not have tools in this execution mode. Do not claim to have edited files,          accessed external systems, sent messages, or completed actions outside this response.          Sensitive actions must be proposed for Owner approval, never claimed as executed."
    );
    let input = match previous_output.filter(|output| !output.trim().is_empty()) {
        Some(previous) => format!(
            "Task ID: AVP Agent Work\nTask: {task_description}\n\nPrevious Agent output to revise and improve:\n{previous}\n\nOwner requested a revision. Address the previous output gaps and provide the improved result."
        ),
        None => format!("Task ID: AVP Agent Work\nTask: {task_description}"),
    };
    let body = serde_json::json!({
        "model": MODEL,
        "instructions": instructions,
        "input": input,
        "store": false
    });
    let body = serde_json::to_string(&body)
        .map_err(|error| format!("Không tạo được request OpenAI: {error}"))?;

    let config = ureq::Agent::config_builder()
        .timeout_global(Some(EXECUTION_TIMEOUT))
        .build();
    let agent: ureq::Agent = config.into();
    let mut response = agent
        .post(RESPONSES_ENDPOINT)
        .header("Authorization", format!("Bearer {api_key}"))
        .header("Content-Type", "application/json")
        .send(body)
        .map_err(map_http_error)?;
    let response_body = response
        .body_mut()
        .read_to_string()
        .map_err(|error| format!("Không đọc được kết quả Responses API: {error}"))?;
    let payload: Value = serde_json::from_str(&response_body)
        .map_err(|_| "OpenAI trả về kết quả không đúng JSON.".to_owned())?;
    extract_response_text(&payload)
}

fn extract_response_text(payload: &Value) -> Result<String, String> {
    if let Some(text) = payload.get("output_text").and_then(Value::as_str) {
        let trimmed = text.trim();
        if !trimmed.is_empty() {
            return Ok(trimmed.chars().take(100_000).collect());
        }
    }

    let output = payload
        .get("output")
        .and_then(Value::as_array)
        .ok_or_else(|| "Responses API không trả về output.".to_owned())?;
    let mut chunks = Vec::new();
    for item in output {
        if item.get("type").and_then(Value::as_str) != Some("message") {
            continue;
        }
        let Some(content) = item.get("content").and_then(Value::as_array) else {
            continue;
        };
        for part in content {
            if part.get("type").and_then(Value::as_str) == Some("output_text") {
                if let Some(text) = part.get("text").and_then(Value::as_str) {
                    if !text.trim().is_empty() {
                        chunks.push(text.trim());
                    }
                }
            }
        }
    }
    let joined = chunks.join("\n\n");
    if joined.is_empty() {
        return Err("Responses API hoàn tất nhưng không có nội dung văn bản cho Owner.".to_owned());
    }
    Ok(joined.chars().take(100_000).collect())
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

#[cfg(test)]
mod response_text_tests {
    use super::extract_response_text;
    use serde_json::json;

    #[test]
    fn reads_convenience_output_text() {
        let payload = json!({ "output_text": "  Agent result  " });
        assert_eq!(extract_response_text(&payload).unwrap(), "Agent result");
    }

    #[test]
    fn reads_text_from_ordered_response_output_items() {
        let payload = json!({
            "output": [
                { "type": "reasoning", "summary": [] },
                {
                    "type": "message",
                    "content": [
                        { "type": "output_text", "text": "First section" },
                        { "type": "refusal", "refusal": "not relevant" },
                        { "type": "output_text", "text": "Second section" }
                    ]
                }
            ]
        });
        assert_eq!(
            extract_response_text(&payload).unwrap(),
            "First section\n\nSecond section"
        );
    }

    #[test]
    fn rejects_response_without_text_output() {
        let payload = json!({ "output": [] });
        assert!(extract_response_text(&payload).is_err());
    }
}


#[cfg(test)]
mod planner_schema_tests {
    use crate::tasks::domain::{AgentPlan, RequiredCapability};

    #[test]
    fn structured_plan_uses_camel_case_agent_and_capability_fields() {
        let raw = r#"{
            "title": "Thiết kế module",
            "summary": "Tạo kế hoạch code workspace.",
            "tasks": [{
                "title": "Sửa Rust Core",
                "description": "Kiểm tra và sửa module task.",
                "agentId": "technology",
                "reason": "Cần thay đổi code repository.",
                "requiredCapability": "code_workspace"
            }]
        }"#;
        let plan: AgentPlan = serde_json::from_str(raw).unwrap();
        assert_eq!(plan.tasks[0].agent_id, "technology");
        assert_eq!(
            plan.tasks[0].required_capability,
            RequiredCapability::CodeWorkspace
        );

        let serialized = serde_json::to_value(&plan).unwrap();
        let item = &serialized["tasks"][0];
        assert_eq!(item["agentId"], "technology");
        assert_eq!(item["requiredCapability"], "code_workspace");
        assert!(item.get("agent_id").is_none());
    }
}
