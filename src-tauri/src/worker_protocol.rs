use serde_json::Value;

pub const MAX_PROMPT_BYTES: usize = 16 * 1024;
pub const MAX_ID_BYTES: usize = 128;
pub const MAX_WORKSPACE_BYTES: usize = 64;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AssignmentEnvelope {
    pub assignment_id: String,
    pub task_id: String,
    pub idempotency_key: String,
    pub workspace_id: String,
    pub operation: String,
    pub prompt: String,
    pub expires_at_unix: u64,
    pub correlation_id: String,
}

fn bounded_identifier(value: &Value, field: &str, max: usize) -> Result<String, String> {
    let text = value.as_str().ok_or_else(|| format!("{field} phải là chuỗi"))?;
    if text.is_empty() || text.len() > max {
        return Err(format!("{field} không hợp lệ"));
    }
    if !text.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {
        return Err(format!("{field} chỉ được chứa chữ, số, '-' và '_'"));
    }
    Ok(text.to_string())
}

/// Validate a narrow, typed worker assignment. This does not execute it or expose
/// a network endpoint; the future bridge must authenticate before calling it.
pub fn validate_assignment(value: &Value, now_unix: u64) -> Result<AssignmentEnvelope, String> {
    let object = value.as_object().ok_or("Assignment phải là JSON object")?;
    if object.len() != 8 {
        return Err("Assignment có trường thiếu hoặc thừa".into());
    }
    let assignment_id = bounded_identifier(value.get("assignmentId").ok_or("Thiếu assignmentId")?, "assignmentId", MAX_ID_BYTES)?;
    let task_id = bounded_identifier(value.get("taskId").ok_or("Thiếu taskId")?, "taskId", MAX_ID_BYTES)?;
    let idempotency_key = bounded_identifier(value.get("idempotencyKey").ok_or("Thiếu idempotencyKey")?, "idempotencyKey", MAX_ID_BYTES)?;
    let workspace_id = bounded_identifier(value.get("workspaceId").ok_or("Thiếu workspaceId")?, "workspaceId", MAX_WORKSPACE_BYTES)?;
    let correlation_id = bounded_identifier(value.get("correlationId").ok_or("Thiếu correlationId")?, "correlationId", MAX_ID_BYTES)?;

    let operation = value.get("operation").and_then(Value::as_str)
        .ok_or("operation phải là chuỗi")?;
    if operation != "codex.task.execute" {
        return Err("Operation không được worker hỗ trợ".into());
    }
    let prompt = value.get("prompt").and_then(Value::as_str)
        .ok_or("prompt phải là chuỗi")?;
    if prompt.trim().is_empty() || prompt.len() > MAX_PROMPT_BYTES {
        return Err("Prompt trống hoặc vượt quá giới hạn 16 KiB".into());
    }
    let expires_at_unix = value.get("expiresAtUnix").and_then(Value::as_u64)
        .ok_or("expiresAtUnix phải là số nguyên dương")?;
    if expires_at_unix <= now_unix || expires_at_unix > now_unix.saturating_add(15 * 60) {
        return Err("Assignment đã hết hạn hoặc thời hạn vượt quá 15 phút".into());
    }

    Ok(AssignmentEnvelope {
        assignment_id, task_id, idempotency_key, workspace_id, operation: operation.to_string(),
        prompt: prompt.to_string(), expires_at_unix, correlation_id,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn valid() -> Value {
        json!({
            "assignmentId":"as_001",
            "taskId":"task_001",
            "idempotencyKey":"idem_001",
            "workspaceId":"avp_ai_office",
            "operation":"codex.task.execute",
            "prompt":"Review the selected repository change.",
            "expiresAtUnix":1600,
            "correlationId":"corr_001"
        })
    }

    #[test]
    fn accepts_a_bounded_typed_assignment() {
        let parsed = validate_assignment(&valid(), 1000).unwrap();
        assert_eq!(parsed.workspace_id, "avp_ai_office");
        assert_eq!(parsed.operation, "codex.task.execute");
    }

    #[test]
    fn rejects_unknown_operation() {
        let mut value = valid();
        value["operation"] = json!("shell.execute");
        assert!(validate_assignment(&value, 1000).is_err());
    }

    #[test]
    fn rejects_expired_assignment() {
        let mut value = valid();
        value["expiresAtUnix"] = json!(1000);
        assert!(validate_assignment(&value, 1000).is_err());
    }

    #[test]
    fn rejects_path_like_workspace_identifier() {
        let mut value = valid();
        value["workspaceId"] = json!("../../Users");
        assert!(validate_assignment(&value, 1000).is_err());
    }

    #[test]
    fn rejects_oversized_prompt() {
        let mut value = valid();
        value["prompt"] = json!("x".repeat(MAX_PROMPT_BYTES + 1));
        assert!(validate_assignment(&value, 1000).is_err());
    }

    #[test]
    fn rejects_unknown_or_missing_fields() {
        let mut value = valid();
        value.as_object_mut().unwrap().insert("shell".into(), json!("whoami"));
        assert!(validate_assignment(&value, 1000).is_err());
    }
}
