import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import OfficeScene, { departments, type AreaId, type RoomId } from "./office/OfficeScene";

const roomDetails: Record<string, { role: string; description: string; tasks: string[]; accent: string }> = {
  research: { role: "RESEARCH · NGHIÊN CỨU", description: "Phân tích thông tin, tìm nguồn, kiểm chứng dữ liệu và tổng hợp insight phục vụ quyết định.", tasks: ["Tìm kiếm và nghiên cứu", "Phân tích đối thủ và xu hướng", "Tổng hợp tài liệu"], accent: "#72d9c0" },
  content: { role: "PLANNER · KẾ HOẠCH & NỘI DUNG", description: "Lập kế hoạch công việc, xây dựng chiến lược nội dung và quản lý lịch sản xuất.", tasks: ["Lập kế hoạch tuần", "Xây dựng content calendar", "Phân bổ nhiệm vụ"], accent: "#62d9bc" },
  media: { role: "STUDIO · SẢN XUẤT", description: "Phát triển kịch bản, biên tập và tổ chức quy trình sản xuất nội dung.", tasks: ["Viết kịch bản", "Chuẩn bị tư liệu sản xuất", "Kiểm tra bản dựng"], accent: "#82a8ff" },
  customer: { role: "CLIENT DESK · TIẾP NHẬN", description: "Tiếp nhận yêu cầu, phân loại đầu việc và duy trì thông tin trao đổi.", tasks: ["Tiếp nhận yêu cầu", "Phân loại công việc", "Theo dõi phản hồi"], accent: "#c4a0f0" },
  technology: { role: "QC · KIỂM SOÁT CHẤT LƯỢNG", description: "Rà soát đầu ra, đối chiếu tiêu chuẩn và phát hiện lỗi trước khi bàn giao.", tasks: ["Kiểm tra chất lượng", "Đối chiếu checklist", "Ghi nhận và xử lý lỗi"], accent: "#9a9db6" },
  social: { role: "CHANNEL · XUẤT BẢN", description: "Quản lý kênh, chuẩn bị nội dung đăng tải và theo dõi hiệu quả phân phối.", tasks: ["Chuẩn bị lịch đăng", "Đăng và phân phối nội dung", "Theo dõi hiệu suất"], accent: "#f0b76f" },
  ceo: { role: "BOSS · AI CORE", description: "Trung tâm điều phối. Tiếp nhận mục tiêu, chia nhỏ công việc và giao nhiệm vụ đến đúng AI phụ trách.", tasks: ["Tiếp nhận yêu cầu", "Điều phối sáu bộ phận", "Theo dõi tiến độ và tổng hợp kết quả"], accent: "#54e8cf" },
  lounge: { role: "KHU VỰC SINH HOẠT", description: "Không gian chung của văn phòng AVP.", tasks: ["Không gian nội bộ"], accent: "#d7b575" }
};
const agents = [
  { id: "ceo" as const, name: "BOSS", desc: "Điều phối & phân công", icon: "♛", color: "gold" },
  { id: "research" as const, name: "RESEARCH", desc: "Nghiên cứu & thu thập", icon: "⌕", color: "blue" },
  { id: "content" as const, name: "PLANNER", desc: "Lên kế hoạch & kịch bản", icon: "▦", color: "purple" },
  { id: "media" as const, name: "STUDIO", desc: "Dựng & sản xuất nội dung", icon: "▣", color: "violet" },
  { id: "technology" as const, name: "QC", desc: "Kiểm tra chất lượng", icon: "⬡", color: "green" },
  { id: "social" as const, name: "CHANNEL", desc: "Xuất bản & phân phối", icon: "◉", color: "mint" }
];

export default function App() {
  const [selected, setSelected] = useState<AreaId>(null);
  const [dispatch, setDispatch] = useState<{ from: RoomId; to: AreaId; key: number } | null>(null);
  const [codexThread, setCodexThread] = useState<string | null>(null);
  const [codexBusy, setCodexBusy] = useState(false);
  const [codexError, setCodexError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void invoke<string | null>("codex_status").then(setCodexThread).catch(() => undefined);
    void listen<Record<string, unknown>>("codex://event", (event) => {
      const payload = event.payload;
      if (payload.id === 2 && payload.error) setCodexError("Codex từ chối kết nối: " + JSON.stringify(payload.error));
    }).then((stop) => { unlisten = stop; });
    return () => unlisten?.();
  }, []);

  const connectCodex = async () => {
    setCodexBusy(true); setCodexError("");
    try { if (isTauri()) setCodexThread(await invoke<string>("codex_connect")); }
    catch (error) { setCodexError(String(error)); }
    finally { setCodexBusy(false); }
  };
  const openArea = (id: AreaId) => { setSelected(id); setDispatch(null); };
  const selectedRoom = departments.find((room) => room.id === selected);
  const selectedTitle = selectedRoom?.title ?? (selected === "ceo" ? "BOSS · AI CORE" : selected === "lounge" ? "Sảnh giải trí" : "");
  const detail = selected ? roomDetails[selected] : null;

  return (
    <main className="office-app avp-dashboard">
      <OfficeScene selected={selected} onSelect={openArea} onBackground={() => openArea(null)} dispatch={dispatch} onDispatchComplete={() => setDispatch(null)} />
      <div className="dashboard-vignette" />
      <header className="dashboard-header">
        <button className="dashboard-brand" onClick={() => openArea(null)} aria-label="Về toàn cảnh">
          <span className="dashboard-logo">AVP</span><span><small>ANH VĂN PHÒNG</small><strong>AI OFFICE <em>v2.0</em></strong></span>
        </button>
        <label className="dashboard-search"><b>⌕</b><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm kiếm agent, tài liệu, dự án..." /><kbd>Ctrl + K</kbd></label>
        <div className="dashboard-user"><button className="notification-button" aria-label="Thông báo">♧<i /></button><span className="user-avatar">D</span></div>
      </header>

      <aside className="dashboard-sidebar">
        <button className="side-active" onClick={() => openArea(null)}><span>⌂</span>Trang chủ</button>
        <button onClick={() => openArea(null)}><span>◇</span>Văn phòng 3D</button>
        <button onClick={() => openArea("ceo")}><span>▥</span>Báo cáo</button>
        <button onClick={() => openArea("research")}><span>▣</span>Kho tri thức</button>
        <div className="side-divider" /><small className="side-heading">KHU VỰC LÀM VIỆC</small>
        {agents.map(agent => <button key={agent.id} className="side-agent" onClick={() => openArea(agent.id)}><span className={`side-icon ${agent.color}`}>{agent.icon}</span>{agent.name}<small>{agent.id === "ceo" ? "(Điều phối)" : agent.id === "research" ? "(Nghiên cứu)" : agent.id === "content" ? "(Kế hoạch)" : agent.id === "media" ? "(Sản xuất)" : agent.id === "technology" ? "(Kiểm tra)" : "(Xuất bản)"}</small></button>)}
        <div className="side-divider" /><small className="side-heading">TIỆN ÍCH</small>
        <button><span>▦</span>Lịch & Công việc</button><button><span>▤</span>Tài liệu chung</button><button><span>⚙</span>Cài đặt</button>
      </aside>

      <section className="dashboard-welcome"><h1>Chào mừng trở lại, Tuấn <span>👋</span></h1><p>Văn phòng AI hỗ trợ nghiên cứu – lên kế hoạch – sản xuất – kiểm soát – xuất bản nội dung.</p></section>
      <div className="dashboard-flow"><small>LUỒNG CÔNG VIỆC</small><b>BOSS</b><i/> <b>RESEARCH</b><i/> <b>PLANNER</b><i/> <b>STUDIO</b><i/> <b>QC</b><i/> <b>CHANNEL</b></div>

      <aside className="dashboard-right">
        <section className="dash-card ceo-card"><div className="dash-kicker"><span>♛</span> CEO DESK</div><h2>Văn phòng AVP</h2><p>Toàn cảnh · 6 agent sẵn sàng · Boss điều phối</p><button onClick={() => openArea("ceo")}>Mở bàn CEO <b>→</b></button></section>
        <section className="dash-card progress-card"><h3>✥ &nbsp;Tiến độ hôm nay</h3><div className="progress-content"><div className="progress-ring"><strong>68%</strong></div><ul><li>Nghiên cứu (2/3)<b>✓</b></li><li>Sản xuất (3/4)<b>–</b></li><li>Kiểm tra QC (1/2)<b>–</b></li><li>Xuất bản (2/2)<b>✓</b></li></ul></div></section>
        <section className="dash-card activity-card"><h3>▧ &nbsp;Hoạt động gần đây <a>Xem tất cả</a></h3><div><i className="activity-check">✓</i><span>Hoàn thành: Kịch bản video #128</span><small>5 phút trước</small></div><div><i className="activity-play">▶</i><span>Đang dựng: Video AVP - Tập 09</span><small>12 phút trước</small></div><div><i className="activity-doc">▤</i><span>Cập nhật: Kế hoạch tuần</span><small>25 phút trước</small></div></section>
      </aside>

      <section className="dashboard-metrics">
        <div><i>♙</i><strong>6</strong><span>Agent hoạt động</span></div><div><i>▱</i><strong>12</strong><span>Nhiệm vụ hôm nay</span></div><div><i>✓</i><strong>8</strong><span>Đã hoàn thành</span></div><div><i>◷</i><strong>4</strong><span>Đang xử lý</span></div><div><i>▥</i><strong>68%</strong><span>Hiệu suất</span></div>
      </section>
      <section className="dashboard-agents"><div className="agents-heading"><h3>▣ &nbsp;Agent của tôi</h3><button onClick={() => openArea("ceo")}>Quản lý agent&nbsp; →</button></div><div className="agent-card-grid">{agents.map(agent => <button className="dashboard-agent-card" key={agent.id} onClick={() => openArea(agent.id)}><i className={agent.color}>{agent.icon}</i><span><b>{agent.name}</b><small>{agent.desc}</small><em><u/>Online</em></span></button>)}</div></section>

      {selected && detail && <div className="office-overlay-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) openArea(null); }}>
        <section className="office-agent-panel" role="dialog" aria-modal="true" aria-labelledby="agent-panel-title" style={{ "--panel-accent": detail.accent } as React.CSSProperties}>
          <div className="agent-panel-topline"><span><i /> AVP AI OFFICE · WORKSPACE</span><button onClick={() => openArea(null)} aria-label="Đóng cửa sổ">×</button></div>
          <div className="agent-panel-icon">{selected === "ceo" ? "✦" : selected === "research" ? "⌕" : selected === "content" ? "▤" : selected === "media" ? "▣" : selected === "technology" ? "⬡" : selected === "social" ? "◉" : "⌂"}</div>
          <div className="agent-panel-role">{detail.role}</div><h2 id="agent-panel-title">{selectedTitle}</h2><p>{detail.description}</p>
          <div className="agent-panel-divider" /><div className="agent-panel-section-title">PHẠM VI PHỤ TRÁCH</div>
          <ul>{detail.tasks.map(task => <li key={task}><span>✓</span>{task}</li>)}</ul>
          <div className="agent-panel-footer"><span><i /> KHU VỰC ĐÃ SẴN SÀNG</span><button onClick={() => openArea(null)}>QUAY LẠI VĂN PHÒNG <b>↗</b></button></div>
        </section>
      </div>}
      {codexError && <div className="connection-error">{codexError}</div>}
      {isTauri() && <button className="desktop-codex-connect" onClick={connectCodex} disabled={codexBusy}>{codexBusy ? "ĐANG KẾT NỐI…" : codexThread ? "CODEX CONNECTED" : "KẾT NỐI CODEX"}</button>}
      <div className="dashboard-foot"><span><i/>6 AGENT SẴN SÀNG</span><b/>BOSS ĐIỀU PHỐI<b/>{codexThread ? "CODEX CONNECTED" : "CODEX LOCAL"}<small>AVP · WORKSPACE</small></div>
    </main>
  );
}
