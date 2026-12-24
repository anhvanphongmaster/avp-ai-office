//! Deterministic first-pass routing for Owner-created tasks.
//! This is a transparent rules engine, not an LLM or autonomous Agent runtime.

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RouteDecision {
    pub agent_id: &'static str,
    pub reason: String,
}

const ROUTES: [(&str, &str, &[&str]); 8] = [
    (
        "research",
        "Quality Assurance",
        &[
            "ipqc",
            "quality",
            "quality assurance",
            "qc",
            "qa",
            "chất lượng",
            "chat luong",
            "lỗi",
            "loi",
            "defect",
            "nonconform",
            "audit",
            "inspection",
            "tiêu chuẩn",
            "tieu chuan",
            "sop",
            "checklist",
        ],
    ),
    (
        "research-data",
        "Research & Data",
        &[
            "nghiên cứu",
            "nghien cuu",
            "research",
            "dữ liệu",
            "du lieu",
            "data",
            "phân tích",
            "phan tich",
            "thống kê",
            "thong ke",
            "khảo sát",
            "khao sat",
            "fact-check",
            "fact check",
            "nguồn tin",
            "source",
            "benchmark",
            "đo lường",
            "do luong",
            "kpi",
            "metrics",
        ],
    ),
    (
        "technology",
        "Web & Technology",
        &[
            "website",
            "web",
            "code",
            "coding",
            "github",
            "app",
            "ứng dụng",
            "ung dung",
            "bug",
            "fix",
            "deploy",
            "api",
            "database",
            "sql",
            "lập trình",
            "lap trinh",
            "tự động hóa",
            "tu dong hoa",
            "automation",
            "windows",
            "pc2",
            "server",
            "backend",
            "frontend",
            "runtime",
            "worker",
            "workstation",
            "router",
            "task router",
            "task service",
            "tạo task",
            "tao task",
            "phân công task",
            "phan cong task",
            "quản lý task",
            "quan ly task",
            "phân công agent",
            "phan cong agent",
        ],
    ),
    (
        "content",
        "Content & Education",
        &[
            "excel",
            "power query",
            "đào tạo",
            "dao tao",
            "giáo trình",
            "giao trinh",
            "bài học",
            "bai hoc",
            "lesson",
            "tutorial",
            "hướng dẫn",
            "huong dan",
            "nội dung",
            "noi dung",
            "viết bài",
            "viet bai",
            "script",
            "kịch bản",
            "kich ban",
            "curriculum",
            "course",
        ],
    ),
    (
        "media",
        "Media Production",
        &[
            "dựng video",
            "dung video",
            "video edit",
            "edit video",
            "thumbnail",
            "hình ảnh",
            "hinh anh",
            "ảnh",
            "thiết kế",
            "thiet ke",
            "render",
            "voice",
            "audio",
            "âm thanh",
            "am thanh",
            "animation",
            "media",
            "video production",
        ],
    ),
    (
        "customer",
        "Client & Projects",
        &[
            "khách hàng",
            "khach hang",
            "client",
            "customer",
            "dự án",
            "du an",
            "project",
            "hỗ trợ",
            "ho tro",
            "support",
            "proposal",
            "báo giá",
            "bao gia",
            "hợp đồng",
            "hop dong",
            "deliverable",
        ],
    ),
    (
        "social",
        "Social & Communications",
        &[
            "tiktok",
            "facebook",
            "youtube",
            "social",
            "truyền thông",
            "truyen thong",
            "marketing",
            "đăng bài",
            "dang bai",
            "bài đăng",
            "bai dang",
            "campaign",
            "caption",
            "community",
            "cộng đồng",
            "cong dong",
        ],
    ),
    (
        "executive",
        "Executive & Planning",
        &[
            "kế hoạch",
            "ke hoach",
            "chiến lược",
            "chien luoc",
            "planning",
            "strategy",
            "roadmap",
            "điều phối",
            "dieu phoi",
            "phân bổ",
            "phan bo",
            "mục tiêu",
            "muc tieu",
            "business plan",
        ],
    ),
];

/// Routes an Owner task to one specialist Agent. If no domain signal is present,
/// Executive & Planning receives it for triage instead of guessing a specialist.
pub fn route_owner_task(description: &str) -> RouteDecision {
    let text = description.to_lowercase();
    let mut best: Option<(&str, &str, usize, Vec<&str>)> = None;

    for (agent_id, role, keywords) in ROUTES {
        let matches: Vec<&str> = keywords
            .iter()
            .copied()
            .filter(|keyword| text.contains(keyword))
            .collect();
        if matches.is_empty() {
            continue;
        }
        let score = matches
            .iter()
            .map(|keyword| if keyword.contains(' ') { 3 } else { 1 })
            .sum();
        if best
            .as_ref()
            .map(|candidate| score > candidate.2)
            .unwrap_or(true)
        {
            best = Some((agent_id, role, score, matches));
        }
    }

    match best {
        Some((agent_id, role, _, matches)) => {
            let evidence = matches.into_iter().take(3).collect::<Vec<_>>().join(", ");
            RouteDecision {
                agent_id,
                reason: format!("Rule-based match → {role}; từ khóa: {evidence}."),
            }
        }
        None => RouteDecision {
            agent_id: "executive",
            reason: "Không có tín hiệu chuyên môn đủ rõ; chuyển Executive & Planning để phân loại."
                .to_owned(),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::route_owner_task;

    #[test]
    fn routes_quality_tasks_to_quality_assurance() {
        let route = route_owner_task("Kiểm tra quy trình IPQC và lỗi chất lượng");
        assert_eq!(route.agent_id, "research");
        assert!(route.reason.contains("Quality Assurance"));
    }

    #[test]
    fn routes_excel_training_to_content_education() {
        let route = route_owner_task("Xây dựng bài học Excel và Power Query");
        assert_eq!(route.agent_id, "content");
    }

    #[test]
    fn routes_software_tasks_to_web_technology() {
        let route = route_owner_task("Fix bug API và deploy website");
        assert_eq!(route.agent_id, "technology");
    }

    #[test]
    fn generic_task_workflow_is_not_misrouted_to_quality_assurance() {
        let route = route_owner_task("Kiểm tra quy trình tạo và phân công task");
        assert_eq!(route.agent_id, "technology");
        assert!(route.reason.contains("Web & Technology"));
    }

    #[test]
    fn generic_inspection_without_a_domain_signal_goes_to_executive() {
        let route = route_owner_task("Kiểm tra quy trình mới");
        assert_eq!(route.agent_id, "executive");
    }

    #[test]
    fn ambiguous_tasks_go_to_executive_for_triage() {
        let route = route_owner_task("Xử lý công việc mới");
        assert_eq!(route.agent_id, "executive");
        assert!(route.reason.contains("Không có tín hiệu"));
    }
}
