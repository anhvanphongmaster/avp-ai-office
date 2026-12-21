import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import OfficeScene, { departments, type AreaId, type RoomId } from "./office/OfficeScene";
import ReportsWorkspace from "./ReportsWorkspace";

export default function App() {
  const [selected, setSelected] = useState<AreaId>(null);
  const [dispatches, setDispatches] = useState<{ from: RoomId; to: AreaId; key: number }[]>([]);
  const [codexThread, setCodexThread] = useState<string | null>(null);
  const [codexBusy, setCodexBusy] = useState(false);
  const [codexError, setCodexError] = useState("");
  const [lastCodexEvent, setLastCodexEvent] = useState("");
  const [page, setPage] = useState<"office" | "reports" | "knowledge">("office");
  const [compact, setCompact] = useState(false);
  const [testPrompt, setTestPrompt] = useState("Tóm tắt mục tiêu và các phòng ban AVP AI Office từ ngữ cảnh hiện tại. Chỉ trả lời trong app, không sửa file.");
  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void invoke<string | null>("codex_status").then((id) => setCodexThread(id));
    void listen<Record<string, unknown>>("codex://event", (event) => {
      const p = event.payload;
      if (p.id === 2) {
        if (p.error) setCodexError(`Codex từ chối lượt: ${JSON.stringify(p.error)}`);
        else setLastCodexEvent("Codex đã xác nhận nhận lượt làm việc.");
      } else if (p.method === "item/agentMessage/delta") {
        const params = p.params as Record<string, unknown> | undefined;
        setLastCodexEvent(String(params?.delta ?? "Codex đang trả lời…"));
      } else if (p.method === "item/completed") {
        const params = p.params as Record<string, unknown> | undefined;
        const item = params?.item as Record<string, unknown> | undefined;
        if (item?.type === "agentMessage" && typeof item.text === "string") setLastCodexEvent(`Codex: ${item.text}`);
      } else if (p.method === "turn/completed") {
        const params = p.params as Record<string, unknown> | undefined;
        const turn = params?.turn as Record<string, unknown> | undefined;
        const items = Array.isArray(turn?.items) ? turn.items as Record<string, unknown>[] : [];
        const answer = items.find((item) => item.type === "agentMessage" && typeof item.text === "string");
        setLastCodexEvent(answer ? `Codex: ${answer.text}` : `Codex kết thúc lượt: ${String(turn?.status ?? "xong")}`);
      }
    }).then((stop) => { unlisten = stop; });
    return () => unlisten?.();
  }, []);
  useEffect(() => {
    if (!isTauri()) return;
    const timer = window.setInterval(() => {
      void invoke<string | null>("codex_poll").then((message) => {
        if (message) setLastCodexEvent(`Codex: ${message}`);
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
  const subtitle = selectedRoom?.locked
    ? "Phòng dự trữ · chưa nhận công việc"
    : selectedRoom
          ? `Phòng ${selectedRoom.title} · mô hình robot minh họa`
      : selected === "lounge"
        ? "Không gian chung · Bi-a · Boxing"
        : selected === "ceo"
          ? "Trung tâm giao việc và kết nối các phòng ban"
          : "Toàn cảnh · 6 agent sẵn sàng · Boss điều phối";

  return (
    <main className={`office-app ${compact ? "compact-mode" : "expanded-mode"}`}>
      <OfficeScene selected={selected} onSelect={setSelected} onBackground={() => setSelected(null)} dispatches={dispatches} onDispatchComplete={(key) => setDispatches((items) => items.filter((item) => item.key !== key))} compact={compact} />
      <button className={`office-menu-button ${compact ? "menu-open" : ""}`} onClick={() => { setCompact((value) => !value); setSelected(null); setPage("office"); }} aria-pressed={compact} aria-label={compact ? "Đóng menu, trở về văn phòng" : "Mở menu văn phòng"}><span className="menu-button-icon">{compact ? "×" : "☰"}</span><span>{compact ? "ĐÓNG MENU" : "MENU"}</span></button>
      <header className="topbar">
        <div className="brand"><span className="brand-icon">AVP</span><div><small>ANH VĂN PHÒNG</small><strong>AI OFFICE</strong></div></div>
        <nav className="main-nav" aria-label="Khu vực quản trị"><button className={page === "office" ? "nav-active" : ""} onClick={() => setPage("office")}>Văn phòng 3D</button><button className={page === "reports" ? "nav-active" : ""} onClick={() => setPage("reports")}>Báo cáo</button><button className={page === "knowledge" ? "nav-active" : ""} onClick={() => setPage("knowledge")}>Kho tri thức</button></nav>
        <div className="top-actions"><div className="live-state"><i /> {codexThread ? "CODEX · ĐÃ KẾT NỐI" : "LOCAL · CHƯA KẾT NỐI"}</div><button className="connect-button" onClick={connectCodex} disabled={codexBusy}>{codexBusy ? "ĐANG NỐI…" : codexThread ? "CODEX ✓" : "NỐI CODEX"}</button></div>
      </header>
      {page === "office" && <><div className="view-caption"><span className="caption-orbit">◌</span><div><strong>{selected ? "ĐANG XEM KHU VỰC" : "TOÀN CẢNH VĂN PHÒNG"}</strong><small>Kéo để xoay · Lăn chuột để thu phóng</small></div></div>
      <div className="workflow-path"><small>LUỒNG CÔNG VIỆC</small><span className="signal-led" /><b>BOSS</b><i /> <b>RESEARCH</b><i /> <b>PLANNER</b><i /> <b>STUDIO</b><i /> <b>QC</b><i /> <b>CHANNEL</b></div>
      <aside className={`detail-panel ${selected ? "detail-open" : ""}`}>
        <div className="panel-handle" />
        <div className="detail-eyebrow">{selected === "ceo" ? "TRUNG TÂM ĐIỀU PHỐI" : selected === "lounge" ? "KHU VỰC CHUNG" : selectedRoom?.locked ? "PHÒNG DỰ TRỮ" : selectedRoom ? "PHÒNG BAN" : "CEO DESK"}</div>
        <h1>{title}</h1><p className="detail-subtitle">{subtitle}</p>
        {!selected && <button className="open-ceo" onClick={() => setSelected("ceo")}>Mở bàn CEO <span>↗</span></button>}
        {selectedRoom?.locked && <div className="locked-note"><span>🔒</span><div><b>Phòng đang khóa</b><small>Sẽ mở khi có nhu cầu mở rộng.</small></div></div>}
        {selectedRoom && !selectedRoom.locked && <div className="agent-state"><span className="agent-indicator" /><div><b>{dispatches.some((item) => item.from === selectedRoom.id) ? "Đang bàn giao" : "Robot AI minh họa"}</b><small>{dispatches.some((item) => item.from === selectedRoom.id) ? "Đang thực hiện hành trình và sẽ tự quay về phòng" : "Chưa kết nối agent thực thi"}</small></div><span className="state-idle">{dispatches.some((item) => item.from === selectedRoom.id) ? "ĐANG ĐI" : "DEMO"}</span></div>}
        {selectedRoom && !selectedRoom.locked && <div className="ceo-actions"><p>Chạy thử một lượt điều phối mô phỏng:</p><button onClick={() => setDispatches((items) => [...items.filter((item) => item.from !== selectedRoom.id), { from: selectedRoom.id, to: "ceo", key: Date.now() }])}>Về CEO</button><button onClick={() => setDispatches((items) => [...items.filter((item) => item.from !== selectedRoom.id), { from: selectedRoom.id, to: "lounge", key: Date.now() }])}>Đi sảnh giải trí</button>{departments.filter((r) => !r.locked && r.id !== selectedRoom.id).map((r) => <button key={r.id} onClick={() => setDispatches((items) => [...items.filter((item) => item.from !== selectedRoom.id), { from: selectedRoom.id, to: r.id, key: Date.now() }])}>Bàn giao tới {r.title}</button>)}</div>}
        {selected === "ceo" && <div className="ceo-actions"><button>HÀNG ĐỢI <b>DEMO</b></button><button>CHỜ CEO DUYỆT <b>DEMO</b></button><p>Các đường sáng đang mô phỏng luồng bàn giao. Khi kết nối Codex, trạng thái và chuyển động sẽ bám theo sự kiện công việc thật.</p></div>}
        {selected === "lounge" && <div className="lounge-list"><span>🎱 Bàn bi-a</span><span>🥊 Góc boxing</span><p>Robot rảnh có thể ghé sảnh theo lối hành lang.</p></div>}
        <div className="panel-divider" />
        <div className="panel-foot"><span className="foot-spark">✦</span> AVP AI OFFICE <small>· 3D OFFICE</small></div>
      </aside>
      <footer className="statusbar"><span><i /> 6 AGENT SẴN SÀNG</span><b /> <span>BOSS ĐIỀU PHỐI</span><b /> <span>CODEX LOCAL</span><small>AVP · WORKSPACE</small></footer>
      </>}
      {compact && page === "office" && <section className="compact-dashboard" aria-label="Dashboard quản trị"><div className="compact-dashboard-heading"><span>AVP · OPERATIONS</span><strong>Dashboard văn phòng</strong><small>Không gian quản trị · Agent vẫn hoạt động nền</small></div><article><small>AGENT</small><b>06</b><span>Sẵn sàng</span></article><article><small>ĐIỀU PHỐI</small><b>01</b><span>BOSS trung tâm</span></article><article><small>KHU VỰC</small><b>06</b><span>Phòng ban</span></article><article><small>KẾT NỐI</small><b>{codexThread ? "ON" : "LOCAL"}</b><span>{codexThread ? "Codex đã kết nối" : "Chưa kết nối Codex"}</span></article></section>}
      {page !== "office" && <ReportsWorkspace page={page} />}
      {codexError && <div className="connection-error">{codexError}</div>}
      {page === "office" && codexThread && <div className="connection-event"><input aria-label="Prompt Codex" value={testPrompt} onChange={(event) => setTestPrompt(event.target.value)} /><button onClick={sendTestPrompt}>Gửi thử</button><small>{lastCodexEvent || "Thread đã mở · chưa gửi lượt làm việc"}</small></div>}
    </main>
  );
}
