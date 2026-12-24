export type RouteDecision = { agentId: string; role: string; reason: string };

const ROUTES: Array<{ agentId: string; role: string; keywords: string[] }> = [
  { agentId: "research", role: "Quality Assurance", keywords: ["ipqc","quality","quality assurance","qc","qa","chất lượng","chat luong","lỗi","loi","defect","nonconform","audit","inspection","tiêu chuẩn","tieu chuan","sop","checklist"] },
  { agentId: "research-data", role: "Research & Data", keywords: ["nghiên cứu","nghien cuu","research","dữ liệu","du lieu","data","phân tích","phan tich","thống kê","thong ke","khảo sát","khao sat","fact-check","fact check","nguồn tin","source","benchmark","đo lường","do luong","kpi","metrics"] },
  { agentId: "technology", role: "Web & Technology", keywords: ["website","web","code","coding","github","app","ứng dụng","ung dung","bug","fix","deploy","api","database","sql","lập trình","lap trinh","tự động hóa","tu dong hoa","automation","windows","pc2","server","backend","frontend","runtime","worker","workstation","router","task router","task service","tạo task","tao task","phân công task","phan cong task","quản lý task","quan ly task","phân công agent","phan cong agent"] },
  { agentId: "content", role: "Content & Education", keywords: ["excel","power query","đào tạo","dao tao","giáo trình","giao trinh","bài học","bai hoc","lesson","tutorial","hướng dẫn","huong dan","nội dung","noi dung","viết bài","viet bai","script","kịch bản","kich ban","curriculum","course"] },
  { agentId: "media", role: "Media Production", keywords: ["dựng video","dung video","video edit","edit video","thumbnail","hình ảnh","hinh anh","ảnh","thiết kế","thiet ke","render","voice","audio","âm thanh","am thanh","animation","media","video production"] },
  { agentId: "customer", role: "Client & Projects", keywords: ["khách hàng","khach hang","client","customer","dự án","du an","project","hỗ trợ","ho tro","support","proposal","báo giá","bao gia","hợp đồng","hop dong","deliverable"] },
  { agentId: "social", role: "Social & Communications", keywords: ["tiktok","facebook","youtube","social","truyền thông","truyen thong","marketing","đăng bài","dang bai","bài đăng","bai dang","campaign","caption","community","cộng đồng","cong dong"] },
  { agentId: "executive", role: "Executive & Planning", keywords: ["kế hoạch","ke hoach","chiến lược","chien luoc","planning","strategy","roadmap","điều phối","dieu phoi","phân bổ","phan bo","mục tiêu","muc tieu","business plan"] },
];

export function routeOwnerTask(description: string): RouteDecision {
  const text = description.toLocaleLowerCase();
  let best: { agentId: string; role: string; score: number; matches: string[] } | undefined;
  for (const route of ROUTES) {
    const matches = route.keywords.filter((keyword) => text.includes(keyword));
    if (!matches.length) continue;
    const score = matches.reduce((sum, keyword) => sum + (keyword.includes(" ") ? 3 : 1), 0);
    if (!best || score > best.score) best = { ...route, score, matches };
  }
  if (!best) {
    return {
      agentId: "executive",
      role: "Executive & Planning",
      reason: "Không có tín hiệu chuyên môn đủ rõ; chuyển Executive & Planning để phân loại.",
    };
  }
  return {
    agentId: best.agentId,
    role: best.role,
    reason: `Rule-based match → ${best.role}; từ khóa: ${best.matches.slice(0, 3).join(", ")}.`,
  };
}
