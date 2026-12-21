import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import OfficeScene, { departments, type AreaId, type RoomId } from "./office/OfficeScene";
import ReportsWorkspace from "./ReportsWorkspace";

const agents = [
  { id: "ceo", name: "BOSS", role: "Điều phối & phân công", icon: "♛", color: "gold" },
  { id: "research", name: "RESEARCH", role: "Nghiên cứu & thu thập", icon: "⌕", color: "blue" },
  { id: "content", name: "PLANNER", role: "Lên kế hoạch & kịch bản", icon: "▦", color: "purple" },
  { id: "media", name: "STUDIO", role: "Dựng & sản xuất nội dung", icon: "▣", color: "violet" },
  { id: "technology", name: "QC", role: "Kiểm tra chất lượng", icon: "⬡", color: "green" },
  { id: "social", name: "CHANNEL", role: "Xuất bản & phân phối", icon: "◉", color: "mint" },
] as const;

export default function App() {
  const [selected, setSelected] = useState<AreaId>(null);
  const [dispatch, setDispatch] = useState<{ from: RoomId; to: AreaId; key: number } | null>(null);
  const [codexThread, setCodexThread] = useState<string | null>(null);
  const [codexBusy, setCodexBusy] = useState(false);
  const [codexError, setCodexError] = useState("");
  const [lastCodexEvent, setLastCodexEvent] = useState("");
  const [page, setPage] = useState<"office" | "reports" | "knowledge">("office");
  const [testPrompt, setTestPrompt] = useState("Tóm tắt mục tiêu và các phòng ban AVP AI Office từ ngữ cảnh hiện tại. Chỉ trả lời trong app, không sửa file.");
  const [search, setSearch] = useState("");
  const [noticeOpen, setNoticeOpen] = useState(false);

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void invoke<string | null>("codex_status").then((id) => setCodexThread(id));
    void listen<Record<string, unknown>>("codex://event", (event) => {
      const p = event.payload;
      if (p.id === 2) {
        if (p.error) setCodexError(\`Codex từ chối lượt: \${JSON.stringify(p.error)}\`);
        else setLastCodexEvent("Codex đã xác nhận nhận lượt làm việc.");
      } else if (p.method === "item/agentMessage/delta") {
        const params = p.params as Record<string, unknown> | undefined;
        setLastCodexEvent(String(params?.delta ?? "Codex đang trả lời…"));
      } else if (p.method === "item/completed") {
        const params = p.params as Record<string, unknown> | undefined;
        const item = params?.item as Record<string, unknown> | undefined;
        if (item?.type === "agentMessage" && typeof item.text === "string") setLastCodexEvent(\`Codex: \${item.text}\`);
      } else if (p.method === "turn/completed") {
        const params = p.params as Record<string, unknown> | undefined;
        const turn = params?.turn as Record<string, unknown> | undefined;
        const items = Array.isArray(turn?.items) ? turn.items as Record<string, unknown>[] : [];
        const answer = items.find((item) => item.type === "agentMessage" && typeof item.text === "string");
        setLastCodexEvent(answer ? \`Codex: \${answer.text}\` : \`Codex kết thúc lượt: \${String(turn?.status ?? "xong")}\`);
      }
    }).then((stop) => { unlisten = stop; });
    return () => unlisten?.();
  }, []);

  useEffect(() => {
    if (!isTauri()) return;
    const timer = window.setInterval(() => {
      void invoke<string | null>("codex_poll").then((message) => {
        if (message) setLastCodexEvent(\`Codex: \${message}\`);
      }).catch(() => undefined);
    }, 800);
    return () => window.clearInterval(timer);
  }, []);

  const connectCodex = async () => {
    setCodexBusy(true); setCodexError("");
    try {
      if (!isTauri()) throw new Error("Hãy mở bản desktop Tauri để kết nối Codex.");
      setCodexThread(await invoke<string>("codex_connect"));
    } catch (error) { setCodexError(String(error)); }
    finally { setCodexBusy(false); }
  };
  const sendTestPrompt = async () => {
    setCodexError(""); setLastCodexEvent("Đang chờ Codex xác nhận lượt làm việc…");
    try { await invoke("codex_send_prompt", { prompt: testPrompt }); }
    catch (error) { setCodexError(String(error)); }
  };

  const selectedRoom = departments.find((room) => room.id === selected);
  const title = selectedRoom?.title ?? (selected === "ceo" ? "CEO · AI Director" : selected === "lounge" ? "Sảnh giải trí" : "Văn phòng AVP");
  const subtitle = selectedRoom?.locked ? "Phòng dự trữ · chưa nhận công việc" : selectedRoom ? \`Phòng \${selectedRoom.title} · mô hình robot minh họa\` : selected === "lounge" ? "Không gian chung · Bi-a · Boxing" : "Trung tâm giao việc và kết nối các phòng ban";

  return (
    <main className="office-app galaxy-app">
      {page === "office" && <OfficeScene selected={selected} onSelect={setSelected} onBackground={() => setSelected(null)} dispatch={dispatch} onDispatchComplete={() => setDispatch(null)} />}

      <aside className="sidebar">
        <div className="sidebar-brand"><span className="brand-icon">AVP</span><div><small>ANH VĂN PHÒNG</small><strong>AI OFFICE <em>v2.0</em></strong></div></div>
        <div className="side-scroll">
          <div className="side-main">
            <button className={page === "office" ? "side-link active" : "side-link"} onClick={() => { setPage("office"); setSelected(null); }}><span>⌂</span>Trang chủ</button>
            <button className="side-link" onClick={() => { setPage("office"); setSelected(null); }}><span>◇</span>Văn phòng 3D</button>
            <button className={page === "reports" ? "side-link active" : "side-link"} onClick={() => setPage("reports")}><span>▥</span>Báo cáo</button>
            <button className={page === "knowledge" ? "side-link active" : "side-link"} onClick={() => setPage("knowledge")}><span>▣</span>Kho tri thức</button>
          </div>
          <div className="side-group"><label>KHU VỰC LÀM VIỆC</label>
            {agents.map((agent) => <button className="side-link compact" key={agent.id} onClick={() => { setPage("office"); setSelected(agent.id === "ceo" ? "ceo" : agent.id as RoomId); }}><span className={\`mini-agent \${agent.color}\`}>{agent.icon}</span>{agent.name} <small>{agent.id === "ceo" ? "(Điều phối)" : agent.id === "research" ? "(Nghiên cứu)" : agent.id === "content" ? "(Kế hoạch)" : agent.id === "media" ? "(Sản xuất)" : agent.id === "technology" ? "(Kiểm tra)" : "(Xuất bản)"}</small></button>)}
          </div>
          <div className="side-group utility-group"><label>TIỆN ÍCH</label>
            <button className="side-link compact"><span>▦</span>Lịch & Công việc</button>
            <button className="side-link compact" onClick={() => setPage("knowledge")}><span>▤</span>Tài liệu chung</button>
            <button className="side-link compact"><span>⚙</span>Cài đặt</button>
          </div>
        </div>
        <div className="sidebar-bottom"><span className="orbit-dot" /> AVP WORKSPACE <small>SECURE ENVIRONMENT</small></div>
      </aside>

      <header className="topbar">
        <div className="mobile-brand"><span className="brand-icon">AVP</span><strong>AI OFFICE</strong></div>
        <div className="welcome-copy"><h1>Chào mừng trở lại, Tuấn <span>👋</span></h1><p>Văn phòng AI hỗ trợ nghiên cứu – lên kế hoạch – sản xuất – kiểm soát – xuất bản nội dung.</p></div>
        <div className="top-tools">
          <label className="global-search"><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm kiếm agent, tài liệu, dự án..." /><kbd>Ctrl + K</kbd></label>
          <button className="icon-button notification-button" aria-label="Thông báo" onClick={() => setNoticeOpen(!noticeOpen)}>♧<i /></button>
          <button className="avatar-button" aria-label="Tài khoản">D</button>
          {noticeOpen && <div className="notification-popover"><b>Thông báo</b><p>Chưa có thông báo mới.</p></div>}
        </div>
      </header>

      {page === "office" ? <>
        <section className="scene-area">
          <div className="scene-heading"><span className="scene-live"><i /> LIVE OFFICE</span><span>TOÀN CẢNH VĂN PHÒNG</span></div>
          <div className="scene-hint">Chọn một phòng ban trên mô hình để xem chi tiết</div>
        </section>
        <aside className="right-rail">
          <section className="glass-card ceo-card">
            <div className="card-kicker"><span>♛</span> CEO DESK</div>
            <h2>Văn phòng AVP</h2><p>Toàn cảnh · 6 agent sẵn sàng · Boss điều phối</p>
            <button className="primary-action" onClick={() => setSelected("ceo")}>Mở bàn CEO <span>→</span></button>
          </section>
          <section className="glass-card progress-card">
            <h3><span>✥</span> Tiến độ hôm nay</h3>
            <div className="progress-content"><div className="progress-ring"><div><strong>68%</strong></div></div><ul><li>Nghiên cứu (2/3)<b className="done">✓</b></li><li>Sản xuất (3/4)<b>−</b></li><li>Kiểm tra QC (1/2)<b>−</b></li><li>Xuất bản (2/2)<b className="done">✓</b></li></ul></div>
          </section>
          <section className="glass-card activity-card">
            <h3><span>▧</span> Hoạt động gần đây <button onClick={() => setPage("reports")}>Xem tất cả</button></h3>
            <div className="activity-row"><i className="activity-icon success">✓</i><span>Hoàn thành: Kịch bản video #128</span><small>5 phút trước</small></div>
            <div className="activity-row"><i className="activity-icon play">▶</i><span>Đang dựng: Video AVP - Tập 09</span><small>12 phút trước</small></div>
            <div className="activity-row"><i className="activity-icon doc">▤</i><span>Cập nhật: Kế hoạch tuần</span><small>25 phút trước</small></div>
          </section>
        </aside>
        <section className="metric-row">
          <article><i className="metric-icon mint">♙</i><div><strong>6</strong><span>Agent hoạt động</span></div></article>
          <article><i className="metric-icon green">▱</i><div><strong>12</strong><span>Nhiệm vụ hôm nay</span></div></article>
          <article><i className="metric-icon check">✓</i><div><strong>8</strong><span>Đã hoàn thành</span></div></article>
          <article><i className="metric-icon amber">◷</i><div><strong>4</strong><span>Đang xử lý</span></div></article>
          <article><i className="metric-icon violet">▥</i><div><strong>68%</strong><span>Hiệu suất</span></div></article>
        </section>
        <section className="agents-section">
          <div className="agents-heading"><h2><span>♧</span> Agent của tôi</h2><button onClick={() => setSelected("ceo")}>Quản lý agent <b>→</b></button></div>
          <div className="agent-grid">{agents.map((agent) => <button className="agent-card" key={agent.id} onClick={() => setSelected(agent.id === "ceo" ? "ceo" : agent.id as RoomId)}><i className={\`agent-icon \${agent.color}\`}>{agent.icon}</i><span><strong>{agent.name}</strong><small>{agent.role}</small><em><i />{codexThread ? "Connected" : "Online · Demo"}</em></span></button>)}</div>
        </section>
      </> : <div className="workspace-shell"><ReportsWorkspace page={page} /></div>}

      {selected && page === "office" && <div className="modal-scrim" onClick={() => setSelected(null)}><section className="detail-modal glass-card" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)}>×</button><div className="card-kicker">AVP · {selected === "ceo" ? "TRUNG TÂM ĐIỀU PHỐI" : selected === "lounge" ? "KHU VỰC CHUNG" : "PHÒNG BAN"}</div><h2>{title}</h2><p>{subtitle}</p>{selectedRoom && !selectedRoom.locked && <><div className="agent-state"><i />Robot AI minh họa · Chưa kết nối agent thực thi</div><div className="dispatch-actions"><button onClick={() => setDispatch({ from: selectedRoom.id, to: "ceo", key: Date.now() })}>Đi tới CEO</button><button onClick={() => setDispatch({ from: selectedRoom.id, to: "lounge", key: Date.now() })}>Đi tới sảnh</button>{departments.filter((r) => !r.locked && r.id !== selectedRoom.id).map((r) => <button key={r.id} onClick={() => setDispatch({ from: selectedRoom.id, to: r.id, key: Date.now() })}>Bàn giao: {r.title}</button>)}</div></>}{selected === "lounge" && <p>Không gian chung · Bi-a · Boxing</p>}{selected === "ceo" && <p>Trung tâm điều phối. Các chuyển động hiện tại là mô phỏng; Codex local chỉ hoạt động khi chạy bản desktop Tauri.</p>}</section></div>}

      {codexError && <div className="connection-error">{codexError}</div>}
      {page === "office" && codexThread && <div className="connection-event"><input aria-label="Prompt Codex" value={testPrompt} onChange={(event) => setTestPrompt(event.target.value)} /><button onClick={sendTestPrompt}>Gửi thử</button><small>{lastCodexEvent || "Thread đã mở · chưa gửi lượt làm việc"}</small></div>}
    </main>
  );
}