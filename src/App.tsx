import { useCallback, useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import OfficeScene, { type AreaId } from "./office/OfficeScene";
import { AGENT_DEFINITIONS, departments } from "./agents/agentCatalog";
import ReportsWorkspace from "./ReportsWorkspace";
import AgentPreview from "./agents/AgentPreview";
import { getAgentPermissionProfile } from "./agents/agentPermissions";

const COCKPIT_AGENTS = AGENT_DEFINITIONS
  .filter((agent) => agent.kind === "cockpit")
  .sort((a, b) => (a.computerStation ?? 99) - (b.computerStation ?? 99));

type AiViewStage = "off" | "revealing" | "settling" | "entering" | "active" | "despawning";

function AiMobileControls() {
  const movePointer = useRef<number | null>(null);
  const lookPointer = useRef<number | null>(null);
  const moveOrigin = useRef({ x: 0, y: 0 });
  const lookLast = useRef({ x: 0, y: 0 });
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const emit = (detail: { kind: "move" | "look"; x: number; y: number }) => {
    window.dispatchEvent(new CustomEvent("avp:fp-control", { detail }));
  };
  const startMove = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    movePointer.current = event.pointerId;
    const rect = event.currentTarget.getBoundingClientRect();
    moveOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateMove(event.clientX, event.clientY);
  };
  const updateMove = (clientX: number, clientY: number) => {
    const dx = clientX - moveOrigin.current.x;
    const dy = clientY - moveOrigin.current.y;
    const distance = Math.hypot(dx, dy);
    const scale = distance > 42 ? 42 / distance : 1;
    const x = dx * scale;
    const y = dy * scale;
    setStick({ x, y });
    emit({ kind: "move", x: x / 42, y: -y / 42 });
  };
  const moveMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (movePointer.current !== event.pointerId) return;
    event.preventDefault();
    updateMove(event.clientX, event.clientY);
  };
  const endMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (movePointer.current !== event.pointerId) return;
    movePointer.current = null;
    setStick({ x: 0, y: 0 });
    emit({ kind: "move", x: 0, y: 0 });
  };
  const startLook = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    lookPointer.current = event.pointerId;
    lookLast.current = { x: event.clientX, y: event.clientY };
  };
  const moveLook = (event: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointer.current !== event.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - lookLast.current.x;
    const dy = event.clientY - lookLast.current.y;
    lookLast.current = { x: event.clientX, y: event.clientY };
    emit({ kind: "look", x: dx, y: dy });
  };
  const endLook = (event: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointer.current === event.pointerId) lookPointer.current = null;
  };
  return <>
    <div className="ai-mobile-joystick" aria-label="Điều khiển di chuyển"
      onPointerDown={startMove} onPointerMove={moveMove} onPointerUp={endMove} onPointerCancel={endMove}>
      <span className="ai-mobile-stick" style={{ transform: `translate(calc(-50% + ${stick.x}px), calc(-50% + ${stick.y}px))` }}/>
    </div>
    <div className="ai-mobile-look" aria-label="Điều khiển hướng nhìn"
      onPointerDown={startLook} onPointerMove={moveLook} onPointerUp={endLook} onPointerCancel={endLook}>
      <span/>
    </div>
  </>;
}

type RenderFps = 30 | 60 | 90 | 120;
const FPS_OPTIONS: RenderFps[] = [30, 60, 90, 120];


type FpsSample = { fps: number; average: number; frameTime: number; drawCalls: number; triangles: number; target: number };
function LiveFpsMonitor() {
  const [sample, setSample] = useState<FpsSample>({ fps: 0, average: 0, frameTime: 0, drawCalls: 0, triangles: 0, target: 60 });
  const [expanded, setExpanded] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const hideTimer = useRef<number | null>(null);
  const fadeTimer = useRef<number | null>(null);

  const reveal = () => {
    setExpanded(true);
    setDimmed(false);
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
    if (!hovered) {
      hideTimer.current = window.setTimeout(() => setExpanded(false), 3000);
      fadeTimer.current = window.setTimeout(() => setDimmed(true), 3000);
    }
  };

  useEffect(() => {
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<FpsSample>).detail;
      if (detail) setSample(detail);
    };
    window.addEventListener("avp:fps-sample", receive);
    fadeTimer.current = window.setTimeout(() => setDimmed(true), 3000);
    return () => {
      window.removeEventListener("avp:fps-sample", receive);
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
      if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
    };
  }, []);

  const onEnter = () => {
    setHovered(true);
    setExpanded(true);
    setDimmed(false);
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
  };
  const onLeave = () => {
    setHovered(false);
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
    hideTimer.current = window.setTimeout(() => setExpanded(false), 3000);
    fadeTimer.current = window.setTimeout(() => setDimmed(true), 3000);
  };

  return <div className={`live-fps-monitor ${expanded ? "expanded" : ""} ${dimmed ? "dimmed" : ""}`}
    onMouseEnter={onEnter} onMouseLeave={onLeave} onFocus={onEnter} onBlur={onLeave}>
    <button type="button" className="live-fps-trigger" onClick={reveal} aria-label="Hiển thị thông số hiệu năng">
      <span className={`live-fps-dot ${sample.fps > 0 && sample.fps < sample.target * 0.8 ? "warning" : ""}`} />
      <strong>{sample.fps > 0 ? Math.round(sample.fps) : "—"}</strong><small>FPS</small>
    </button>
    {expanded && <div className="live-fps-details" aria-live="polite">
      <div className="live-fps-heading"><b>HIỆU NĂNG THỰC TẾ</b><span>LIVE</span></div>
      <div className="live-fps-metrics">
        <div><strong>{sample.average ? Math.round(sample.average) : "—"}</strong><small>FPS TB</small></div>
        <div><strong>{sample.frameTime ? sample.frameTime.toFixed(1) : "—"}<i>ms</i></strong><small>FRAME TIME</small></div>
        <div><strong>{sample.target}</strong><small>FPS MỤC TIÊU</small></div>
        <div><strong>{sample.drawCalls}</strong><small>DRAW CALLS</small></div>
        <div><strong>{sample.triangles.toLocaleString("en-US")}</strong><small>TRIANGLES</small></div>
      </div>
    </div>}
  </div>;
}

export default function App() {
  useEffect(() => {
    // Keep every 2D interface surface at a fixed browser scale.
    // Exempt the 3D canvas so OrbitControls can continue handling camera gestures.
    const isOver3DCanvas = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("canvas"));
    const blockUiPinch = (event: TouchEvent) => {
      if (event.touches.length > 1 && !isOver3DCanvas(event.target)) event.preventDefault();
    };
    const blockUiGesture = (event: Event) => {
      if (!isOver3DCanvas(event.target)) event.preventDefault();
    };
    const blockUiCtrlWheel = (event: WheelEvent) => {
      if (event.ctrlKey && !isOver3DCanvas(event.target)) event.preventDefault();
    };
    document.addEventListener("touchmove", blockUiPinch, { capture: true, passive: false });
    document.addEventListener("gesturestart", blockUiGesture, { capture: true, passive: false });
    document.addEventListener("gesturechange", blockUiGesture, { capture: true, passive: false });
    document.addEventListener("wheel", blockUiCtrlWheel, { capture: true, passive: false });
    return () => {
      document.removeEventListener("touchmove", blockUiPinch, true);
      document.removeEventListener("gesturestart", blockUiGesture, true);
      document.removeEventListener("gesturechange", blockUiGesture, true);
      document.removeEventListener("wheel", blockUiCtrlWheel, true);
    };
  }, []);

  const [renderFps, setRenderFps] = useState<RenderFps>(() => {
    try {
      const stored = Number(window.localStorage.getItem("avp-render-fps"));
      return FPS_OPTIONS.includes(stored as RenderFps) ? stored as RenderFps : 60;
    } catch {
      return 60;
    }
  });
  useEffect(() => {
    try { window.localStorage.setItem("avp-render-fps", String(renderFps)); } catch { /* Storage may be unavailable in restricted contexts. */ }
  }, [renderFps]);

  const [selected, setSelected] = useState<AreaId>(null);
  useEffect(() => {
    if (!selected) return;
    const dismissOnOutside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".detail-panel") || target.closest(".admin-sidebar-rail") || target.closest(".avp-dialog-backdrop")) return;
      setSelected(null);
    };
    document.addEventListener("pointerdown", dismissOnOutside);
    return () => document.removeEventListener("pointerdown", dismissOnOutside);
  }, [selected]);











  const [page, setPage] = useState<"office" | "reports" | "knowledge">("office");
  const [compact, setCompact] = useState(false);
  const [adminSection, setAdminSection] = useState<"training" | "agents" | "workflow" | "tasks" | "reports" | "knowledge" | "history" | "performance" | null>(null);
  const [selectedAdminAgentId, setSelectedAdminAgentId] = useState<string | null>(null);
  const [expandedLiveAgentId, setExpandedLiveAgentId] = useState<string | null>(null);
  const selectedAdminAgent = AGENT_DEFINITIONS.find(agent => agent.id === selectedAdminAgentId) ?? null;
  const [taskDraft, setTaskDraft] = useState("");
  const [taskPriority, setTaskPriority] = useState<"normal" | "high">("normal");
  const [bossReportPeriod, setBossReportPeriod] = useState<"day" | "week" | "month">("day");

  const [computer, setComputer] = useState<number | null>(null);
  const [computerStage, setComputerStage] = useState<"zooming" | "screen" | "returning" | null>(null);
  const [aiViewStage, setAiViewStage] = useState<AiViewStage>("off");
  useEffect(() => {
    const transitions: Partial<Record<AiViewStage, { next: AiViewStage; delay: number }>> = {
      revealing: { next: "settling", delay: 2200 },
      settling: { next: "entering", delay: 2000 },
      entering: { next: "active", delay: 1350 },
      despawning: { next: "off", delay: 1100 },
    };
    const transition = transitions[aiViewStage];
    if (!transition) return;
    const timer = window.setTimeout(() => setAiViewStage(current => current === aiViewStage ? transition.next : current), transition.delay);
    return () => window.clearTimeout(timer);
  }, [aiViewStage]);
  // Computer panels must not depend exclusively on the 3D camera callback.
  // On touch/mobile devices the camera can reach the workstation while the
  // frame callback is missed; reveal the selected workstation after a bounded
  // transition window so the interaction cannot remain stuck in "zooming".
  useEffect(() => {
    if (computerStage !== "zooming" || computer === null) return;
    const fallback = window.setTimeout(() => {
      setComputerStage((stage) => stage === "zooming" ? "screen" : stage);
    }, 4000);
    return () => window.clearTimeout(fallback);
  }, [computer, computerStage]);


  // Keep the expensive WebGL scene isolated from unrelated UI state updates
  // such as typing into the CEO draft or switching report periods.
  const handleSceneBackground = useCallback(() => setSelected(null), []);
  const handleComputerSelect = useCallback((station: number) => {
    setComputer(station);
    setComputerStage("zooming");
  }, []);
  const handleComputerFocusComplete = useCallback(() => {
    setComputerStage(stage => stage === "zooming" ? "screen" : stage);
  }, []);
  const handleComputerReturnComplete = useCallback(() => {
    setComputer(null);
    setComputerStage(null);
  }, []);

  const selectedRoom = departments.find((room) => room.id === selected);
  const title = selectedRoom?.title ?? (selected === "ceo" ? "CEO · AI Director" : "Văn phòng AVP");
  const subtitle = selectedRoom?.locked
    ? "Phòng dự trữ · chưa nhận công việc"
    : selectedRoom
          ? `Phòng ${selectedRoom.title} · Hồ sơ Agent`
        : selected === "ceo"
          ? "Khu vực giao diện quản lý"
          : "Toàn cảnh · giao diện văn phòng tĩnh";

  return (
    <main className={`office-app ${compact ? "compact-mode" : "expanded-mode"}`}>
      <OfficeScene
        selected={selected}
        onSelect={setSelected}
        fps={renderFps}
        onBackground={handleSceneBackground}
        compact={compact}
        onComputerSelect={handleComputerSelect}
        aiViewStage={aiViewStage}
        computerFocus={computerStage==="zooming"||computerStage==="screen"?computer:null}
        onComputerFocusComplete={handleComputerFocusComplete}
        onComputerReturnComplete={handleComputerReturnComplete}
      />
      <LiveFpsMonitor />
      <button className={`office-menu-button ${compact ? "menu-open" : ""} ${selected ? "detail-active" : ""}`} onClick={() => { if (aiViewStage !== "off") setAiViewStage("despawning"); setCompact((value) => !value); setSelected(null); setPage("office"); }} aria-pressed={compact} aria-label={compact ? "Đóng menu, trở về văn phòng" : "Mở menu văn phòng"}><span className="menu-button-icon">{compact ? "×" : "☰"}</span><span>{compact ? "ĐÓNG MENU" : "MENU"}</span></button>
      {!compact && <button className={`ai-view-toggle ${aiViewStage !== "off" ? "is-active" : ""}`} onClick={() => { if (aiViewStage === "off") { setSelected(null); setComputer(null); setComputerStage(null); setPage("office"); setCompact(false); setAiViewStage("revealing"); } else if (aiViewStage !== "despawning") { setAiViewStage("despawning"); } }} aria-label={aiViewStage === "off" ? "Triệu hồi AI và vào góc nhìn thứ nhất" : "Giải tán AI và trở về góc nhìn văn phòng"} title={aiViewStage === "off" ? "Góc nhìn AI" : "Thoát góc nhìn AI"}><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5.5c-8.2 0-14 5.9-14 14.1v7.1c0 2.1 1.1 4.1 2.9 5.2l3.3 2.1 1.4 6.1h13l1.4-6.1 3.3-2.1c1.8-1.1 2.9-3.1 2.9-5.2v-7.1C38 11.4 32.2 5.5 24 5.5Z" fill="#05080d" stroke="currentColor" strokeWidth="1.8"/><path d="M16 21.5h5m6 0h5M20 29h8M24 2v4" fill="none" stroke="#ff4358" strokeWidth="2.5" strokeLinecap="round"/><path d="m12 16-4 2m28-2 4 2M14 35l-3 3m23-3 3 3" stroke="#ff4358" strokeWidth="1.8" strokeLinecap="round"/></svg></button>}
      {aiViewStage === "active" && <><div className="ai-view-reticle" aria-hidden="true"/><AiMobileControls /></>}
      <header className="topbar">
        <div className="brand"><span className="brand-icon">AVP</span><div><small>ANH VĂN PHÒNG</small><strong>AI OFFICE</strong></div></div>
        
        {isTauri() && <div className="top-actions"><div className="live-state"><i /> WORKSPACE · OFFLINE</div><button className="connect-button" disabled>CHƯA KẾT NỐI</button></div>}
      </header>
      {page === "office" && compact && <aside className="admin-sidebar" aria-label="Quản trị AVP AI Office">
        <nav className="admin-sidebar-rail" aria-label="Danh mục quản trị">
          <div className="admin-sidebar-mark">AVP</div>
          {([
            ["training","✧","Đào tạo Agent","LEARN"],
            ["agents","◉","Danh sách Agent","AGENTS"],
            ["workflow","⇄","Quy trình","FLOW"],
            ["tasks","▤","Nhiệm vụ","TASKS"],
            ["reports","▥","Báo cáo","REPORTS"],
            ["knowledge","▣","Kho tri thức","KNOWLEDGE"],
            ["history","◷","Lịch sử","HISTORY"],
            ["performance","◴","Cài đặt FPS","PERF"]
          ] as const).map(([id,icon,label,tag])=><button key={id} className={adminSection===id?"active":""} onClick={()=>setAdminSection((current)=>current===id?null:id)} aria-label={label} aria-pressed={adminSection===id}><span className="admin-nav-icon">{icon}</span><span className="admin-nav-label">{label}</span><small>{tag}</small></button>)}
        </nav>
        {adminSection && <div className="avp-dialog-backdrop admin-dialog-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setAdminSection(null);}}><section className="avp-dialog admin-dialog admin-sidebar-content">
          <header className="admin-content-header"><div><small>AVP · CONTROL CENTER</small><h2>{{training:"ĐÀO TẠO AGENT",agents:"DANH SÁCH AGENT",workflow:"THIẾT KẾ QUY TRÌNH",tasks:"QUẢN LÝ NHIỆM VỤ",reports:"BÁO CÁO",knowledge:"KHO TRI THỨC",history:"LỊCH SỬ NHIỆM VỤ",performance:"CÀI ĐẶT HIỆU NĂNG"}[adminSection]}</h2></div></header>
          {adminSection==="training" && <div className="admin-content-body"><p className="admin-section-intro">Quản lý năng lực và quy tắc làm việc của từng Agent.</p><article className="admin-feature-card"><b>THƯ VIỆN KỸ NĂNG</b><span>Kiến thức · SOP · Quy trình chuyên môn</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article><article className="admin-feature-card"><b>ĐÁNH GIÁ NĂNG LỰC</b><span>Bài kiểm tra · Kết quả · Lịch sử đào tạo</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article><article className="admin-feature-card"><b>QUY TẮC VÀ PHẠM VI</b><span>Vai trò · Quyền hạn · Tiêu chuẩn đầu ra</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article></div>}
          {adminSection==="agents" && <div className="admin-content-body">{selectedAdminAgent ? <div className="agent-detail-view"><button className="agent-detail-back" onClick={()=>setSelectedAdminAgentId(null)}>← DANH SÁCH AGENT</button><div className="agent-detail-grid"><section className="agent-preview-column"><div className="agent-detail-overline">AGENT MODEL · LIVE PREVIEW</div><AgentPreview color={selectedAdminAgent.color}/><h3>{selectedAdminAgent.role}</h3><p>{selectedAdminAgent.summary}</p><span className="agent-detail-kind">{selectedAdminAgent.kind==="cockpit"?"COCKPIT AGENT":"DEPARTMENT AGENT"}</span></section><section className="agent-permissions-column"><div className="agent-detail-overline">ACCESS CONTROL · ROLE PROFILE</div><h3>PHÂN QUYỀN</h3><p className="agent-permission-intro">Phạm vi quyền được khai báo theo vai trò của Agent. Quyền nhạy cảm luôn phải có Owner phê duyệt.</p><div className="agent-permission-group allowed"><header><i/> ĐƯỢC PHÉP THEO VAI TRÒ</header><ul>{getAgentPermissionProfile(selectedAdminAgent).allowed.map(item=><li key={item}>{item}</li>)}</ul></div><div className="agent-permission-group approval"><header><i/> CẦN OWNER PHÊ DUYỆT</header><ul>{getAgentPermissionProfile(selectedAdminAgent).approval.map(item=><li key={item}>{item}</li>)}</ul></div><div className="agent-permission-group denied"><header><i/> BỊ CẤM</header><ul>{getAgentPermissionProfile(selectedAdminAgent).denied.map(item=><li key={item}>{item}</li>)}</ul></div><div className="agent-policy-note">CHÍNH SÁCH: quyền thường theo vai trò · quyền nhạy cảm cần Owner duyệt · Agent không thể tự nâng quyền hoặc sửa Root Policy. <b>Đây là hồ sơ quyền hiển thị; enforcement runtime chưa kết nối.</b></div></section></div></div> : <><p className="admin-section-intro">Chọn một Agent để xem mô hình 3D xoay 360° và hồ sơ phân quyền riêng.</p><div className="admin-agent-list">{AGENT_DEFINITIONS.map(agent=><button type="button" className="admin-agent-select" key={agent.id} onClick={()=>setSelectedAdminAgentId(agent.id)}><i/><div><b>{agent.role}</b><span>{agent.summary}</span></div><small>{agent.kind==="cockpit"?"COCKPIT":"DEPARTMENT"}</small><strong>›</strong></button>)}</div></>}</div>}
          {adminSection==="workflow" && <div className="admin-content-body"><p className="admin-section-intro">Chưa có workflow vận hành được thiết lập.</p><div className="admin-empty-state"><span>◇</span><b>CHỜ ĐÀO TẠO AGENT</b><small>Khu vực này chỉ là giao diện quản lý. Không có quy trình cũ nào được áp dụng.</small></div></div>}
          {adminSection==="tasks" && <div className="admin-content-body"><p className="admin-section-intro">Khu vực này sẽ hiển thị hàng đợi từ Task Service sau khi kết nối nguồn dữ liệu có thẩm quyền.</p><div className="admin-empty-state"><span>▤</span><b>TASK SERVICE CHƯA KẾT NỐI</b><small>Không có hàng đợi cục bộ hoặc trạng thái nhiệm vụ giả. Bản nháp trong giao diện CEO chưa được gửi đi.</small></div><small className="admin-not-live">NO TASK STORE · NO DISPATCHER · NO EXECUTION</small></div>}
          {adminSection==="reports" && <div className="admin-content-body"><p className="admin-section-intro">Khu vực báo cáo được giữ lại để kết nối nguồn dữ liệu sau này.</p><div className="admin-metric-grid"><article><small>AGENT ĐƯỢC KHAI BÁO</small><b>{AGENT_DEFINITIONS.length}</b></article><article><small>RUNTIME</small><b>—</b></article><article><small>NHIỆM VỤ</small><b>—</b></article><article><small>KẾT QUẢ</small><b>—</b></article></div><small className="admin-not-live">CHƯA KẾT NỐI NGUỒN DỮ LIỆU · KHÔNG CÓ SỐ LIỆU THỰC TẾ</small></div>}
          {adminSection==="knowledge" && <div className="admin-content-body"><p className="admin-section-intro">Khu vực kho tri thức được giữ lại dưới dạng giao diện, chưa đọc hoặc cung cấp dữ liệu cho Agent.</p><div className="admin-empty-state"><span>◇</span><b>CHƯA KẾT NỐI THƯ VIỆN LOCAL</b><small>Chưa có nguồn dữ liệu, quyền truy cập hoặc Agent runtime nào được kết nối.</small></div></div>}
          {adminSection==="history" && <div className="admin-content-body"><p className="admin-section-intro">Lịch sử sẽ hiển thị khi có task service và nguồn sự kiện thực tế.</p><div className="admin-empty-state"><span>◷</span><b>CHƯA CÓ DỮ LIỆU LỊCH SỬ</b><small>Không sử dụng dữ liệu demo hoặc trạng thái hoàn thành giả.</small></div></div>}
          {adminSection==="performance" && <div className="admin-content-body">
            <p className="admin-section-intro">Chọn giới hạn tốc độ khung hình tối đa cho không gian 3D. Thay đổi được lưu tự động trên thiết bị này.</p>
            <div className="fps-setting-grid" role="group" aria-label="Giới hạn FPS">
              {FPS_OPTIONS.map(fps => <button type="button" key={fps} className={renderFps===fps?"fps-setting-option active":"fps-setting-option"} onClick={()=>setRenderFps(fps)} aria-pressed={renderFps===fps}>
                <b>{fps}</b><span>FPS</span>
              </button>)}
            </div>
            <div className="fps-setting-current"><span>ĐANG CHỌN</span><strong>{renderFps} FPS</strong></div>
            <p className="fps-setting-note">Đây là mức giới hạn tối đa, không phải cam kết FPS thực tế. Tốc độ hiển thị còn phụ thuộc màn hình, GPU và độ phức tạp của cảnh 3D. Mức 90 / 120 FPS chỉ có tác dụng khi thiết bị hỗ trợ.</p>
          </div>}<footer className="admin-content-footer">AVP AI OFFICE <span>ADMIN WORKSPACE</span></footer>
        </section></div>}
      </aside>}
      {page === "office" && compact && <aside className="live-operations-panel agent-operations-center" aria-label="Trung tâm giám sát hoạt động Agent">
        <header className="live-operations-header">
          <div><span className="live-operations-kicker">AVP · AGENT OPERATIONS CENTER</span><h2>GIÁM SÁT 9 AGENT</h2><small className="agent-center-subtitle">Công việc · Lỗi · Bàn giao · Làm lại</small></div>
          <span className="live-mode-indicator offline"><i/> RUNTIME OFFLINE</span>
        </header>
        <section className="agent-center-summary">
          <article><strong>{String(AGENT_DEFINITIONS.length).padStart(2,"0")}</strong><small>AGENT ĐÃ KHAI BÁO</small></article>
          <article><strong>—</strong><small>ĐANG THỰC THI</small></article>
          <article><strong>—</strong><small>CÓ LỖI</small></article>
          <article><strong>—</strong><small>CHỜ LÀM LẠI</small></article>
        </section>
        <section className="agent-center-notice">
          <b><i/> CHƯA CÓ NGUỒN TRẠNG THÁI THỰC THI</b>
          <p>Danh mục 9 Agent đã được nạp. Task Service và runtime chưa kết nối nên hệ thống chưa thể xác nhận Agent đang làm gì, lỗi nào phát sinh hoặc kết quả làm lại.</p>
        </section>
        <section className="agent-center-list">
          <div className="terminal-section-label"><i/> COCKPIT · 03 AGENT <span>OWNER / CEO CONTROL</span></div>
          {AGENT_DEFINITIONS.filter(agent=>agent.kind==="cockpit").map(agent=><article className={`agent-monitor-card ${expandedLiveAgentId===agent.id?"expanded":""}`} key={agent.id} style={{"--agent-accent":agent.color} as React.CSSProperties}>
            <button className="agent-monitor-main" onClick={()=>setExpandedLiveAgentId(current=>current===agent.id?null:agent.id)} aria-expanded={expandedLiveAgentId===agent.id}>
              <i className="agent-monitor-dot"/><span className="agent-monitor-name"><b>{agent.role}</b><small>{agent.summary}</small></span><span className="agent-monitor-state">OFFLINE</span><span className="agent-monitor-chevron">{expandedLiveAgentId===agent.id?"−":"+"}</span>
            </button>
            {expandedLiveAgentId===agent.id && <div className="agent-monitor-detail">
              <div><small>CÔNG VIỆC HIỆN TẠI</small><b>Chưa có task được ghi nhận</b></div>
              <div><small>BƯỚC ĐANG THỰC HIỆN</small><b>Chưa có runtime event</b></div>
              <div><small>LỖI GẦN NHẤT</small><b>Chưa có dữ liệu lỗi</b></div>
              <div><small>TRẠNG THÁI BÀN GIAO / LÀM LẠI</small><b>Chưa có task để bàn giao hoặc chạy lại</b></div>
              <div className="agent-monitor-actions"><button disabled title="Cần Task Service và runtime kết nối">TRẢ VỀ CEO</button><button disabled title="Cần task thất bại và runtime kết nối">CHẠY LẠI</button></div>
            </div>}
          </article>)}
          <div className="terminal-section-label department-agent-heading"><i/> DEPARTMENT · 06 AGENT <span>EXECUTION TEAMS</span></div>
          {AGENT_DEFINITIONS.filter(agent=>agent.kind==="department").map(agent=><article className={`agent-monitor-card ${expandedLiveAgentId===agent.id?"expanded":""}`} key={agent.id} style={{"--agent-accent":agent.color} as React.CSSProperties}>
            <button className="agent-monitor-main" onClick={()=>setExpandedLiveAgentId(current=>current===agent.id?null:agent.id)} aria-expanded={expandedLiveAgentId===agent.id}>
              <i className="agent-monitor-dot"/><span className="agent-monitor-name"><b>{agent.role}</b><small>{agent.summary}</small></span><span className="agent-monitor-state">OFFLINE</span><span className="agent-monitor-chevron">{expandedLiveAgentId===agent.id?"−":"+"}</span>
            </button>
            {expandedLiveAgentId===agent.id && <div className="agent-monitor-detail">
              <div><small>CÔNG VIỆC HIỆN TẠI</small><b>Chưa có task được CEO phân công</b></div>
              <div><small>BƯỚC ĐANG THỰC HIỆN</small><b>Chưa có runtime event</b></div>
              <div><small>LỖI GẦN NHẤT</small><b>Chưa có dữ liệu lỗi</b></div>
              <div><small>TRẠNG THÁI BÀN GIAO / LÀM LẠI</small><b>Chưa có task để trả về CEO hoặc chạy lại</b></div>
              <div className="agent-monitor-actions"><button disabled title="Cần Task Service và runtime kết nối">TRẢ VỀ CEO</button><button disabled title="Cần task thất bại và runtime kết nối">CHẠY LẠI</button></div>
            </div>}
          </article>)}
        </section>
        <section className="agent-recovery-guide">
          <div className="terminal-section-label"><i/> QUY TRÌNH XỬ LÝ LỖI</div>
          <p><b>1 · Phát hiện lỗi</b> — ghi nhận Agent, task, bước lỗi và log.</p>
          <p><b>2 · Trả về CEO</b> — CEO xem xét, phân công Agent sửa hoặc chuyển Agent khác theo quyền.</p>
          <p><b>3 · Làm lại</b> — tạo attempt mới, giữ lịch sử attempt cũ và đối chiếu kết quả.</p>
        </section>
        <footer className="live-operations-footer"><span>9 AGENT PROFILES · CATALOG</span><span>NO LIVE TASK DATA</span></footer>
      </aside>}
      {page === "office" && <><div className="view-caption"><span className="caption-orbit">◌</span><div><strong>{selected ? "ĐANG XEM KHU VỰC" : "TOÀN CẢNH VĂN PHÒNG"}</strong><small>Kéo để xoay · Lăn chuột để thu phóng</small></div></div>
      <div className="workflow-path"><small>AVP AI OFFICE</small><span className="signal-led" /><b>WORKSPACE · GIAO DIỆN</b></div>
      {selected && <div className="detail-backdrop" aria-hidden="true" />}
      <aside className={`detail-panel ${selected ? "detail-open" : ""}`} onWheel={e=>{if(e.ctrlKey)e.preventDefault()}}>
        <div className="panel-handle" />
        <div className="detail-eyebrow">{selected === "ceo" ? "GIAO DIỆN CEO" : selectedRoom?.locked ? "PHÒNG DỰ TRỮ" : selectedRoom ? "PHÒNG BAN" : "CEO DESK"}</div>
        <h1>{title}</h1><p className="detail-subtitle">{subtitle}</p>
        {!selected && <button className="open-ceo" onClick={() => setSelected("ceo")}>Mở giao diện CEO <span>↗</span></button>}
        {selectedRoom?.locked && <div className="locked-note"><span>🔒</span><div><b>Phòng đang khóa</b><small>Sẽ mở khi có nhu cầu mở rộng.</small></div></div>}
        {selectedRoom && !selectedRoom.locked && <div className="agent-control">
          <div className="agent-live-status"><span className="agent-live-dot"/><b>AGENT PROFILE · UI ONLY</b><span className="agent-queue-count">OFFLINE</span></div>
          <div className="agent-detail-grid">
            <section><small>ĐƠN VỊ</small><b>{selectedRoom.title}</b><p>Hồ sơ hiển thị của Agent.</p></section>
            <section><small>TRẠNG THÁI</small><b>HỒ SƠ GIAO DIỆN</b><p>Đây là vị trí và vai trò hiển thị của Agent. Chưa có runtime, lịch chạy hoặc trạng thái nhiệm vụ thực tế.</p></section>
          </div>
        </div>}

        {selected === "ceo" && <div className="boss-console">
          <div className="boss-identity"><span className="boss-core-icon">✦</span><div><b>AVP · OWNER WORKSPACE</b><small>BOSS → CEO / AI DIRECTOR</small></div><i>UI ONLY · OFFLINE</i></div>
          <div className="boss-command boss-task-composer"><label>SOẠN YÊU CẦU <span className="boss-capacity-total">BẢN NHÁP · CHƯA GỬI</span></label><textarea value={taskDraft} onChange={event=>setTaskDraft(event.target.value)} placeholder="Mô tả mục tiêu và yêu cầu cần giao trực tiếp cho CEO..."/><div className="task-routing-row"><div className="task-route-target"><span>NGƯỜI NHẬN</span><strong>CEO / AI DIRECTOR</strong><small>CEO tiếp nhận và điều phối 8 Agent còn lại.</small></div><label>MỨC ƯU TIÊN<select value={taskPriority} onChange={event=>setTaskPriority(event.target.value as "normal"|"high")}><option value="normal">Bình thường</option><option value="high">Ưu tiên cao</option></select></label></div><small className="task-runtime-note">Bản nháp chỉ nằm trong bộ nhớ giao diện. Khi Task Service được kết nối, yêu cầu sẽ được gửi tới CEO để phân tích và điều phối 8 Agent còn lại. Hiện chưa lưu bền vững hoặc thực thi.</small><button className="task-start-button" disabled>CEO INTAKE · CHƯA KẾT NỐI TASK SERVICE</button></div>
          <div className="boss-queue-preview"><div className="boss-section-title"><b>HÀNG ĐỢI NHIỆM VỤ</b><span>TASK SERVICE · OFFLINE</span></div><div className="boss-empty">Chưa có Task Service kết nối nên chưa có hàng đợi để hiển thị.</div></div>
          <div className="boss-summary"><div><small>AGENT</small><b>{AGENT_DEFINITIONS.length.toString().padStart(2, "0")}</b><span>Đơn vị được khai báo trong giao diện</span></div><div><small>ĐANG CHẠY</small><b>—</b><span>Chưa có runtime</span></div><div><small>CHỜ DUYỆT</small><b>—</b><span>Chưa có dữ liệu</span></div></div>
          <div className="boss-report"><div className="boss-section-title"><b>BÁO CÁO ĐIỀU HÀNH</b><span>DAY / WEEK / MONTH</span></div><div className="boss-report-tabs"><button className={bossReportPeriod==="day"?"active":""} onClick={()=>setBossReportPeriod("day")}>NGÀY</button><button className={bossReportPeriod==="week"?"active":""} onClick={()=>setBossReportPeriod("week")}>TUẦN</button><button className={bossReportPeriod==="month"?"active":""} onClick={()=>setBossReportPeriod("month")}>THÁNG</button></div><div className="boss-report-grid"><article><small>CÔNG VIỆC</small><b>—</b></article><article><small>HOÀN THÀNH</small><b>—</b></article><article><small>ĐÚNG HẠN</small><b>—</b></article><article><small>CẦN CAN THIỆP</small><b>—</b></article></div><div className="boss-report-note">Báo cáo chưa có dữ liệu vì hệ thống chưa kết nối.</div></div>
          <div className="boss-inbox"><div className="boss-section-title"><b>KẾT QUẢ TRÌNH BOSS</b><span>INBOX</span></div><div className="boss-empty">Chưa có kết quả hoặc báo cáo từ Agent.</div><div className="boss-approval"><span>HÀNG ĐỢI DUYỆT</span><b>—</b><span>CHƯA KẾT NỐI</span></div></div>
        </div>}
        <div className="panel-divider" />
        <div className="panel-foot"><span className="foot-spark">✦</span> AVP AI OFFICE <small>· 3D OFFICE</small></div>
      </aside>
      <footer className="statusbar"><span><i /> {AGENT_DEFINITIONS.length} AGENT ĐƯỢC KHAI BÁO</span><b /> <span>AGENT RUNTIME · CHƯA KẾT NỐI</span><b /> <span>EXTERNAL LLM/CODEX RUNTIME · OFFLINE</span><small>AVP · WORKSPACE</small></footer>
      </>}
      {compact && page === "office" && <section className="compact-dashboard" aria-label="Dashboard quản trị"><div className="compact-dashboard-heading"><span>AVP · WORKSPACE</span><strong>Dashboard văn phòng</strong><small>Chế độ giao diện · chưa kết nối runtime</small></div><article><small>AGENT</small><b>{AGENT_DEFINITIONS.length.toString().padStart(2, "0")}</b><span>Đơn vị được khai báo</span></article><article><small>ĐẦU MỐI</small><b>01</b><span>CEO · giao diện</span></article><article><small>KHU VỰC</small><b>{departments.length.toString().padStart(2,"0")}</b><span>Phòng chuyên môn</span></article><article><small>KẾT NỐI</small><b>—</b><span>Chưa kết nối runtime</span></article></section>}
      {page !== "office" && <div className="avp-dialog-backdrop workspace-dialog-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setPage("office");}}><div className="avp-dialog workspace-dialog"><ReportsWorkspace page={page} /></div></div>}
      {computerStage === "screen" && computer !== null && <div className="avp-dialog-backdrop terminal-dialog-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setComputerStage("returning");}}><section className="terminal-screen" role="dialog" aria-modal="true" aria-label={`Màn hình máy tính ${computer+1}`}>
        <header className="terminal-top"><div className="terminal-brand"><b>AVP</b><span>AI OFFICE <small>COMMAND CENTER</small></span></div><div className="terminal-head-title">{["GIÁM SÁT & ĐIỀU PHỐI","KINH DOANH & NỘI DUNG","KIỂM ĐỊNH ĐẦU VÀO / ĐẦU RA"][computer]}</div><div className="terminal-head-right"><i className={computer===0?"offline":""}/>{computer===0?"DIRECTORY LINKED · RUNTIME OFFLINE":"SYSTEM OFFLINE"}</div></header>
        <nav className="terminal-switch">{["01 · OPERATIONS","02 · BUSINESS","03 · QUALITY"].map((label,i)=><button key={label} className={computer===i?"selected":""} onClick={()=>{setComputer(i);setComputerStage("zooming");}}>{label}</button>)}</nav>
        {computer===0 && <div className="terminal-content">
          <div className="terminal-metrics"><article><small>TASK QUEUE</small><strong>—</strong></article><article><small>COCKPIT AGENTS</small><strong>{String(COCKPIT_AGENTS.length).padStart(2,"0")}</strong></article><article><small>RUNTIME</small><strong className="metric-offline">OFFLINE</strong></article><article><small>EVENTS</small><strong>—</strong></article></div>
          <div className="terminal-columns"><section className="terminal-panel"><h2>HÀNG ĐỢI NHIỆM VỤ</h2><div className="terminal-list"><div className="terminal-task"><span>Task Service chưa kết nối; chưa có hàng đợi nhiệm vụ thực tế.</span><b className="pending">OFFLINE</b><time>—</time></div></div><h2 className="terminal-subhead">LỊCH SỬ HỆ THỐNG</h2><div className="terminal-list compact-list"><div className="terminal-task"><span>Chưa có event source. Nhật ký chỉ xuất hiện khi runtime phát sự kiện thật.</span><b className="review">NO DATA</b></div></div></section><section className="terminal-panel terminal-activity"><h2>HOẠT ĐỘNG HỆ THỐNG</h2><div className="terminal-log"><div><time>—</time><b>[DIRECTORY]</b><span> ▸ Đã nạp {COCKPIT_AGENTS.length} hồ sơ Agent Cockpit từ agentCatalog.</span></div><div><time>—</time><b>[RUNTIME]</b><span> ▸ Chưa kết nối runtime; không có Agent nào được đánh dấu đang chạy.</span></div></div><h2 className="terminal-subhead">3 AGENT TRONG KHOANG LÁI</h2><div className="terminal-cockpit-agents">{COCKPIT_AGENTS.map((agent,index)=><article className="terminal-cockpit-agent" key={agent.id} style={{"--agent-accent":agent.color} as React.CSSProperties}><div className="terminal-agent-station">STATION 0{(agent.computerStation ?? index)+1} · {index===0?"LEFT":index===1?"CENTER":"RIGHT"}</div><strong>{agent.role}</strong><span>{agent.summary}</span><small><i/> DECLARED · UI ONLY</small></article>)}</div></section></div>
        </div>}
        {computer===1 && <div className="terminal-content"><div className="terminal-metrics">{["INBOX","PROJECTS","CONTENT","APPROVAL"].map(label=><article key={label}><small>{label}</small><strong>—</strong></article>)}</div><div className="terminal-columns"><section className="terminal-panel"><h2>PHẢN HỒI & KHÁCH HÀNG</h2><div className="terminal-message"><b>INBOX</b><span>Chưa có dữ liệu hội thoại.<small>Chưa kết nối nguồn khách hàng.</small></span></div></section><section className="terminal-panel"><h2>KẾ HOẠCH NỘI DUNG</h2><article className="terminal-content-card"><small>CONTENT WORKSPACE</small><h3>Chưa có nội dung</h3><p>Khu vực để quản lý nội dung và dự án sau khi kết nối nguồn dữ liệu.</p><b>CHƯA KẾT NỐI</b></article></section></div></div>}
        {computer===2 && <div className="terminal-content"><div className="terminal-metrics">{["INPUT","CHECKS","ISSUES","OUTPUT"].map(label=><article key={label}><small>{label}</small><strong>—</strong></article>)}</div><div className="terminal-columns"><section className="terminal-panel"><h2>KIỂM TRA ĐẦU VÀO</h2><div className="terminal-task"><span>Chưa có dữ liệu đầu vào.</span><b className="pending">NO DATA</b></div></section><section className="terminal-panel"><h2>KIỂM TRA ĐẦU RA</h2><div className="terminal-task"><span>Chưa có kết quả để đối chiếu.</span><b className="pending">NO DATA</b></div></section></div><section className="terminal-panel terminal-final-check"><h2>ĐỐI CHIẾU YÊU CẦU VÀ KẾT QUẢ</h2><div className="terminal-task"><span>Tiêu chí kiểm định sẽ được cấu hình sau.</span><b className="pending">NOT CONFIGURED</b></div></section></div>}
        <footer className="terminal-footer">AVP AI OFFICE · WORKSTATION 0{computer+1} <span>{computer===0?"3 COCKPIT AGENTS · DIRECTORY LINKED · RUNTIME OFFLINE":"UI ONLY · NO DATA SOURCE CONNECTED"}</span></footer>
      </section></div>}
      

    </main>
  );
}
