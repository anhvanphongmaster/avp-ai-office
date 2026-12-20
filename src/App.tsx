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
  ceo: { role: "BOSS · AI CORE", description: "Trung tâm điều phối. Tiếp nhận mục tiêu, chia nhỏ công việc và giao nhiệm vụ đến đúng AI phụ trách.", tasks: ["Tiếp nhận yêu cầu từ Tuấn", "Điều phối sáu bộ phận", "Theo dõi tiến độ và tổng hợp kết quả"], accent: "#54e8cf" },
  lounge: { role: "KHU VỰC SINH HOẠT", description: "Không gian chung của văn phòng AVP.", tasks: ["Không gian nội bộ"], accent: "#d7b575" }
};

export default function App() {
  const [selected, setSelected] = useState<AreaId>(null);
  const [dispatch, setDispatch] = useState<{ from: RoomId; to: AreaId; key: number } | null>(null);
  const [codexThread, setCodexThread] = useState<string | null>(null);
  const [codexBusy, setCodexBusy] = useState(false);
  const [codexError, setCodexError] = useState("");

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
    setCodexBusy(true);
    setCodexError("");
    try { if (isTauri()) setCodexThread(await invoke<string>("codex_connect")); }
    catch (error) { setCodexError(String(error)); }
    finally { setCodexBusy(false); }
  };

  const selectedRoom = departments.find((room) => room.id === selected);
  const selectedTitle = selectedRoom?.title ?? (selected === "ceo" ? "BOSS · AI CORE" : selected === "lounge" ? "Sảnh giải trí" : "");
  const detail = selected ? roomDetails[selected] : null;

  return (
    <main className="office-app office-only">
      <OfficeScene selected={selected} onSelect={setSelected} onBackground={() => setSelected(null)} dispatch={dispatch} onDispatchComplete={() => setDispatch(null)} />
      <header className="office-minimal-header">
        <button className="office-brand" onClick={() => { setSelected(null); setDispatch(null); }} aria-label="Trở về toàn cảnh văn phòng">
          <span className="brand-icon">AVP</span>
          <span className="brand-copy"><small>ANH VĂN PHÒNG</small><strong>AI OFFICE</strong></span>
        </button>
        <div className="office-live"><span className="live-dot" /><span>{selected ? selectedTitle : "6 AI AGENTS · 1 BOSS"}</span><i /><small>{codexThread ? "CODEX CONNECTED" : "3D WORKSPACE"}</small></div>
        {isTauri() && <button className="office-connect" onClick={connectCodex} disabled={codexBusy}>{codexBusy ? "ĐANG KẾT NỐI…" : codexThread ? "CODEX ✓" : "KẾT NỐI CODEX"}</button>}
      </header>
      <div className="office-hint">CHỌN MỘT KHU VỰC AI ĐỂ MỞ KHÔNG GIAN LÀM VIỆC <span>·</span> KÉO ĐỂ XOAY <span>·</span> CUỘN ĐỂ THU PHÓNG</div>
      {selected && detail && (
        <div className="office-overlay-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className="office-agent-panel" role="dialog" aria-modal="true" aria-labelledby="agent-panel-title" style={{ "--panel-accent": detail.accent } as React.CSSProperties}>
            <div className="agent-panel-topline"><span><i /> AVP AI OFFICE · WORKSPACE</span><button onClick={() => setSelected(null)} aria-label="Đóng cửa sổ">×</button></div>
            <div className="agent-panel-icon">{selected === "ceo" ? "✦" : selected === "research" ? "⌕" : selected === "content" ? "▤" : selected === "media" ? "▣" : selected === "technology" ? "⬡" : selected === "social" ? "◉" : "⌂"}</div>
            <div className="agent-panel-role">{detail.role}</div>
            <h2 id="agent-panel-title">{selectedTitle}</h2>
            <p>{detail.description}</p>
            <div className="agent-panel-divider" />
            <div className="agent-panel-section-title">PHẠM VI PHỤ TRÁCH</div>
            <ul>{detail.tasks.map((task) => <li key={task}><span>✓</span>{task}</li>)}</ul>
            <div className="agent-panel-footer"><span><i /> KHU VỰC ĐÃ SẴN SÀNG</span><button onClick={() => setSelected(null)}>QUAY LẠI VĂN PHÒNG <b>↗</b></button></div>
          </section>
        </div>
      )}
      {codexError && <div className="connection-error">{codexError}</div>}
    </main>
  );
}
