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
  const [computer, setComputer] = useState<number | null>(null);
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
      <OfficeScene selected={selected} onSelect={setSelected} onBackground={() => setSelected(null)} dispatches={dispatches} onDispatchComplete={(keys) => setDispatches((items) => items.filter((item) => !keys.includes(item.key)))} compact={compact} onComputerSelect={setComputer} computerFocus={computer} />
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
        {selectedRoom && !selectedRoom.locked && <div className="ceo-actions"><p>Chạy thử một lượt điều phối mô phỏng:</p><button onClick={() => setDispatches((items) => [...items, { from: selectedRoom.id, to: "ceo", key: Date.now() }])}>Về CEO</button><button onClick={() => setDispatches((items) => [...items, { from: selectedRoom.id, to: "lounge", key: Date.now() }])}>Đi sảnh giải trí</button>{departments.filter((r) => !r.locked && r.id !== selectedRoom.id).map((r) => <button key={r.id} onClick={() => setDispatches((items) => [...items, { from: selectedRoom.id, to: r.id, key: Date.now() }])}>Bàn giao tới {r.title}</button>)}</div>}
        {selected === "ceo" && <div className="ceo-actions"><button>HÀNG ĐỢI <b>DEMO</b></button><button>CHỜ CEO DUYỆT <b>DEMO</b></button><p>Các đường sáng đang mô phỏng luồng bàn giao. Khi kết nối Codex, trạng thái và chuyển động sẽ bám theo sự kiện công việc thật.</p></div>}
        {selected === "lounge" && <div className="lounge-list"><span>🎱 Bàn bi-a</span><span>🥊 Góc boxing</span><p>Robot rảnh có thể ghé sảnh theo lối hành lang.</p></div>}
        <div className="panel-divider" />
        <div className="panel-foot"><span className="foot-spark">✦</span> AVP AI OFFICE <small>· 3D OFFICE</small></div>
      </aside>
      <footer className="statusbar"><span><i /> 6 AGENT SẴN SÀNG</span><b /> <span>BOSS ĐIỀU PHỐI</span><b /> <span>CODEX LOCAL</span><small>AVP · WORKSPACE</small></footer>
      </>}
      {compact && page === "office" && <section className="compact-dashboard" aria-label="Dashboard quản trị"><div className="compact-dashboard-heading"><span>AVP · OPERATIONS</span><strong>Dashboard văn phòng</strong><small>Không gian quản trị · Agent vẫn hoạt động nền</small></div><article><small>AGENT</small><b>06</b><span>Sẵn sàng</span></article><article><small>ĐIỀU PHỐI</small><b>01</b><span>BOSS trung tâm</span></article><article><small>KHU VỰC</small><b>06</b><span>Phòng ban</span></article><article><small>KẾT NỐI</small><b>{codexThread ? "ON" : "LOCAL"}</b><span>{codexThread ? "Codex đã kết nối" : "Chưa kết nối Codex"}</span></article></section>}
      {page !== "office" && <ReportsWorkspace page={page} />}
      {computer !== null && <section className="cockpit-workstation monitor-immersive" role="dialog" aria-modal="true" aria-label={`Máy điều hành ${computer+1}`}>
        <header className="cockpit-workstation-head">
          <div><span className="cockpit-eyebrow">AVP AI OFFICE · COCKPIT TERMINAL 0{computer+1}</span><h1>{["Operations Control","Business & Content","Quality Control"][computer]}</h1><p>{["Điều phối nhiệm vụ, agent, lỗi và phê duyệt","Báo cáo hoạt động, khách hàng và kế hoạch nội dung","Kiểm tra đầu vào, đối chiếu kết quả và nghiệm thu đầu ra"][computer]}</p></div>
          <div className="cockpit-head-actions"><span className="cockpit-demo"><i/> SIMULATION DATA</span><button onClick={()=>setComputer(null)} aria-label="Quay lại buồng lái">↩</button></div>
        </header>
        <nav className="cockpit-terminal-tabs">{["01 · OPERATIONS","02 · BUSINESS","03 · QUALITY"].map((name,index)=><button key={name} className={computer===index?"active":""} onClick={()=>setComputer(index)}>{name}</button>)}</nav>
        {computer===0 && <div className="cockpit-terminal-body">
          <div className="cockpit-kpis">{[["NHIỆM VỤ","12","Tổng được giao"],["ĐANG CHẠY","03","Agent thực hiện"],["ĐANG LÀM","04","Trong tiến trình"],["CHƯA LÀM","05","Trong hàng đợi"],["CHỜ DUYỆT","02","Cần CEO xác nhận"]].map(([a,b,c])=><article key={a}><small>{a}</small><strong>{b}</strong><span>{c}</span></article>)}</div>
          <div className="cockpit-ops-grid">
            <section className="cockpit-pane"><div className="cockpit-pane-title"><div><small>LIVE AGENT MONITOR</small><h2>Agent đang làm việc</h2></div><span className="cockpit-live">● DEMO LIVE</span></div>
              {[["Research & Intelligence","Đang kiểm tra nguồn dữ liệu","research","Tìm kiếm · Đối chiếu 12 nguồn"],["Planner & Content","Đang lập dàn ý video Excel","content","Phân tích chủ đề · Tạo outline"],["Production Studio","Đang dựng bản nháp video","media","Render preview · 00:42"],["Client Desk","Đang phân loại phản hồi khách hàng","customer","Phân loại inbox · 4 hội thoại"],["Quality Control","Đang kiểm tra đầu ra","technology","Validate nội dung · 8 tiêu chí"],["Channel Operator","Đang chuẩn bị lịch đăng","social","Lập lịch · Chờ duyệt"]].map((a,i)=><article className="cockpit-agent-row" key={a[2]}><i className={i<3?"busy":""}/><div><b>{a[0]}</b><span>{a[1]}</span><small>{a[3]}</small></div><em>{i<3?"ĐANG CHẠY":"ĐANG CHỜ"}</em></article>)}
            </section>
            <section className="cockpit-pane"><div className="cockpit-pane-title"><div><small>COMMAND TRACE</small><h2>Lệnh và hoạt động</h2></div></div>
              {[["13:42:08","Content Agent","Phân tích chủ đề Power Query nâng cao"],["13:41:32","Research Agent","Đối chiếu nguồn và kiểm tra độ tin cậy"],["13:40:51","QC Agent","Kiểm tra lỗi định dạng và logic"],["13:39:16","Media Agent","Tạo bản xem trước video"],["13:38:04","CEO Director","Phân công nhiệm vụ cho các phòng"]].map((a)=><article className="cockpit-command" key={a[0]}><time>{a[0]}</time><div><b>{a[1]}</b><span>{a[2]}</span></div></article>)}
            </section>
          </div>
          <section className="cockpit-pane cockpit-history"><div className="cockpit-pane-title"><div><small>ISSUE & APPROVAL TRACKER</small><h2>Lịch sử lỗi · Làm lại · Báo cáo</h2></div></div><div className="cockpit-table-wrap"><table><thead><tr><th>Thời gian</th><th>Nhiệm vụ</th><th>Sự cố / bước</th><th>Trạng thái</th><th>Phụ trách</th></tr></thead><tbody><tr><td>13:28</td><td>Video Excel 08</td><td>Sai bước kiểm tra dữ liệu đầu vào · làm lại bước 2</td><td><b className="tag-red">ĐANG LÀM LẠI</b></td><td>Content Agent</td></tr><tr><td>13:16</td><td>Báo cáo tuần</td><td>Đã gửi báo cáo lần 2 lên CEO</td><td><b className="tag-amber">CHỜ DUYỆT</b></td><td>Research Agent</td></tr><tr><td>12:54</td><td>Phản hồi khách hàng</td><td>Thiếu thông tin xác nhận</td><td><b className="tag-blue">ĐÃ BÁO CÁO</b></td><td>Client Desk</td></tr></tbody></table></div></section>
        </div>}
        {computer===1 && <div className="cockpit-terminal-body"><div className="cockpit-kpis">{[["CÔNG VIỆC","18","Trong kỳ"],["EMAIL PHẢN HỒI","07","Dữ liệu demo"],["TIN NHẮN ZALO","12","Dữ liệu demo"],["VIDEO CHỜ ĐĂNG","02","Kế hoạch nội dung"]].map(([a,b,c])=><article key={a}><small>{a}</small><strong>{b}</strong><span>{c}</span></article>)}</div><div className="cockpit-ops-grid"><section className="cockpit-pane"><div className="cockpit-pane-title"><div><small>CUSTOMER RELATIONS</small><h2>Phản hồi khách hàng</h2></div></div>{[["EMAIL","Khách hỏi về khóa học Excel","Đã soạn phản hồi · chờ duyệt"],["ZALO","Tin nhắn hỏi lịch học","Đã phân loại · cần phản hồi"],["EMAIL","Yêu cầu hỗ trợ file thực hành","Đã phản hồi · chờ xác nhận"],["ZALO","Khách hỏi video Power Query","Chuyển Content Agent"]].map(a=><article className="cockpit-command" key={a[1]}><b className="cockpit-channel">{a[0]}</b><div><b>{a[1]}</b><span>{a[2]}</span></div></article>)}</section><section className="cockpit-pane"><div className="cockpit-pane-title"><div><small>EDITORIAL PIPELINE</small><h2>Video Excel tiếp theo</h2></div></div><article className="cockpit-video-card"><span>VIDEO 09 · DỰ KIẾN</span><h3>Power Query: Tự động làm sạch dữ liệu lỗi</h3><p>Kênh: TikTok Anh Văn Phòng · YouTube</p><p>Nội dung: nhận diện lỗi, chuẩn hóa kiểu dữ liệu, xử lý ô trống và kiểm tra kết quả.</p><b className="tag-amber">CHỜ DUYỆT KỊCH BẢN</b></article><article className="cockpit-video-card"><span>VIDEO 10 · BACKLOG</span><h3>Gộp nhiều file Excel tự động</h3><p>Kênh dự kiến: YouTube · TikTok cắt ngắn</p><b className="tag-blue">ĐANG LÊN Ý TƯỞNG</b></article></section></div></div>}
        {computer===2 && <div className="cockpit-terminal-body"><div className="cockpit-kpis">{[["ĐẦU VÀO","06","Bộ dữ liệu"],["ĐÃ KIỂM TRA","04","Qua QC"],["CẦN SỬA","01","Trả về agent"],["ĐẦU RA ĐẠT","03","Chờ nghiệm thu"]].map(([a,b,c])=><article key={a}><small>{a}</small><strong>{b}</strong><span>{c}</span></article>)}</div><div className="cockpit-ops-grid"><section className="cockpit-pane"><div className="cockpit-pane-title"><div><small>INPUT VALIDATION</small><h2>Kiểm tra đầu vào</h2></div></div>{[["Yêu cầu video Excel","Đủ mục tiêu · thiếu thời lượng","ĐANG KIỂM TRA"],["Dữ liệu KPI tuần","Đủ cột · kiểu dữ liệu hợp lệ","ĐẠT"],["Phản hồi khách hàng","Thiếu mã hội thoại","CẦN BỔ SUNG"],["Nguồn nghiên cứu","Đã đối chiếu nguồn","ĐẠT"]].map(a=><article className="cockpit-agent-row" key={a[0]}><i/><div><b>{a[0]}</b><span>{a[1]}</span></div><em>{a[2]}</em></article>)}</section><section className="cockpit-pane"><div className="cockpit-pane-title"><div><small>AGENT OUTPUT REVIEW</small><h2>Kết quả từ các AI</h2></div></div>{[["Research Agent","Báo cáo nguồn và trích dẫn","Đạt"],["Content Agent","Kịch bản video bản nháp","Chờ duyệt"],["Media Agent","Video preview 00:42","Cần sửa"],["Social Agent","Lịch đăng dự kiến","Chờ duyệt"]].map(a=><article className="cockpit-command" key={a[0]}><div><b>{a[0]}</b><span>{a[1]}</span></div><em>{a[2]}</em></article>)}</section></div><section className="cockpit-pane cockpit-history"><div className="cockpit-pane-title"><div><small>FINAL OUTPUT GATE</small><h2>Đối chiếu yêu cầu và kết quả đầu ra</h2></div></div><div className="cockpit-table-wrap"><table><thead><tr><th>Tiêu chí</th><th>Yêu cầu</th><th>Kết quả</th><th>Đánh giá</th></tr></thead><tbody><tr><td>Đúng nội dung</td><td>Đủ 5 ý chính</td><td>5/5 ý</td><td><b className="tag-green">ĐẠT</b></td></tr><tr><td>Độ chính xác</td><td>Có nguồn đối chiếu</td><td>4 nguồn demo</td><td><b className="tag-green">ĐẠT</b></td></tr><tr><td>Định dạng bàn giao</td><td>Video + mô tả</td><td>Thiếu mô tả</td><td><b className="tag-red">CHƯA ĐẠT</b></td></tr></tbody></table></div></section></div>}
        <footer className="cockpit-terminal-foot">DỮ LIỆU MÔ PHỎNG ĐỂ KIỂM THỬ · CHƯA PHẢI TRẠNG THÁI TÁC VỤ THỰC TẾ</footer>
      </section>}
      {codexError && <div className="connection-error">{codexError}</div>}
      {page === "office" && codexThread && <div className="connection-event"><input aria-label="Prompt Codex" value={testPrompt} onChange={(event) => setTestPrompt(event.target.value)} /><button onClick={sendTestPrompt}>Gửi thử</button><small>{lastCodexEvent || "Thread đã mở · chưa gửi lượt làm việc"}</small></div>}
    </main>
  );
}
