/**
 * Presentation-only role permission profiles for the Agent detail UI.
 * These strings are not authorization checks. A future trusted runtime must
 * enforce permissions independently and treat this browser data as untrusted.
 */
import type { AgentDefinition } from "./agentCatalog";

export type AgentPermissionProfile = {
  allowed: string[];
  approval: string[];
  denied: string[];
};

const sharedApproval = [
  "Xóa dữ liệu hoặc tài liệu gốc",
  "Gửi thông tin ra bên ngoài tổ chức",
  "Thay đổi cấu hình bảo mật hoặc quyền truy cập",
  "Chi tiêu, mua dịch vụ hoặc phát sinh cam kết",
];

const sharedDenied = [
  "Tự nâng quyền hoặc cấp quyền cho chính mình",
  "Sửa Root Policy / chính sách phân quyền gốc",
];

const profiles: Record<string, AgentPermissionProfile> = {
  executive: {
    allowed: ["Đọc trạng thái và báo cáo của các Agent", "Lập kế hoạch, phân rã và điều phối nhiệm vụ", "Đề xuất phân công và thứ tự ưu tiên", "Đọc tài liệu vận hành được cấp"],
    approval: [...sharedApproval, "Phê duyệt thay đổi ảnh hưởng nhiều bộ phận"],
    denied: sharedDenied,
  },
  ceo: {
    allowed: ["Tiếp nhận yêu cầu từ Owner", "Phân công nhiệm vụ theo vai trò và chính sách", "Đọc trạng thái, báo cáo và nhật ký được phép", "Yêu cầu Agent khác hỗ trợ", "Đề xuất cấp quyền và chuyển Owner duyệt"],
    approval: [...sharedApproval, "Kích hoạt thao tác hệ thống có tác động lớn", "Thay đổi cấu hình runtime hoặc môi trường thực thi"],
    denied: ["Tự nâng quyền hoặc cấp quyền cho chính mình", "Sửa Root Policy / chính sách phân quyền gốc", "Tự phê duyệt yêu cầu quyền của chính mình"],
  },
  "research-data": {
    allowed: ["Tìm kiếm và đọc nguồn dữ liệu được cấp", "Phân tích, đối chiếu và kiểm chứng thông tin", "Tạo báo cáo và trích dẫn nguồn", "Đề xuất kết luận có bằng chứng"],
    approval: [...sharedApproval, "Truy cập nguồn dữ liệu hạn chế hoặc dữ liệu cá nhân"],
    denied: sharedDenied,
  },
  research: {
    allowed: ["Đọc checklist, tiêu chuẩn và dữ liệu chất lượng được cấp", "Phân tích lỗi, xu hướng và nguyên nhân", "Tạo báo cáo kiểm tra và hành động khắc phục", "Đề xuất cập nhật SOP"],
    approval: [...sharedApproval, "Sửa hoặc phát hành SOP/tiêu chuẩn chính thức", "Truy cập hồ sơ nhân sự hoặc dữ liệu hạn chế"],
    denied: sharedDenied,
  },
  content: {
    allowed: ["Đọc tài liệu đào tạo và nguồn nội dung được cấp", "Soạn bài học, kịch bản và tài liệu hướng dẫn", "Tạo bản nháp và đề xuất chỉnh sửa", "Lưu sản phẩm vào khu vực làm việc được cấp"],
    approval: [...sharedApproval, "Xuất bản nội dung ra kênh công khai", "Sử dụng tài sản thương hiệu hoặc tư liệu có bản quyền chưa được duyệt"],
    denied: sharedDenied,
  },
  media: {
    allowed: ["Đọc brief và tài nguyên media được cấp", "Tạo/chỉnh sửa bản nháp hình ảnh, video và âm thanh", "Xuất file vào thư mục dự án được cấp", "Đề xuất lịch sản xuất"],
    approval: [...sharedApproval, "Đăng tải hoặc phát hành sản phẩm media", "Mua asset, nhạc, font hoặc dịch vụ"],
    denied: sharedDenied,
  },
  customer: {
    allowed: ["Đọc thông tin dự án/khách hàng được phân quyền", "Soạn phản hồi và cập nhật tiến độ nội bộ", "Tạo ticket và đề xuất phương án xử lý", "Theo dõi SLA và đầu việc được giao"],
    approval: [...sharedApproval, "Gửi email/tin nhắn chính thức cho khách hàng", "Truy cập hoặc xuất dữ liệu khách hàng nhạy cảm"],
    denied: sharedDenied,
  },
  technology: {
    allowed: ["Đọc mã nguồn và tài liệu kỹ thuật được cấp", "Phân tích lỗi, chạy kiểm thử trong sandbox", "Tạo nhánh và đề xuất thay đổi mã nguồn", "Đọc log kỹ thuật không chứa bí mật"],
    approval: [...sharedApproval, "Deploy production hoặc thay đổi hạ tầng", "Truy cập secrets, token, khóa hoặc dữ liệu production", "Thay đổi schema hoặc xóa dữ liệu"],
    denied: sharedDenied,
  },
  social: {
    allowed: ["Đọc kế hoạch truyền thông và dữ liệu kênh được cấp", "Soạn bài đăng, lịch nội dung và phản hồi nháp", "Phân tích chỉ số truyền thông được cấp", "Đề xuất tối ưu chiến dịch"],
    approval: [...sharedApproval, "Đăng bài, trả lời công khai hoặc chạy quảng cáo", "Truy cập tài khoản mạng xã hội và thông tin xác thực"],
    denied: sharedDenied,
  },
};

export function getAgentPermissionProfile(agent: AgentDefinition): AgentPermissionProfile {
  return profiles[agent.id] ?? { allowed: ["Đọc tài liệu được cấp và thực hiện nhiệm vụ trong phạm vi vai trò"], approval: sharedApproval, denied: sharedDenied };
}
