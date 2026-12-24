import { useEffect, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import OfficeScene, { CLEANING_ZONE_COUNT, departments, type AreaId, type CleaningEvent, type CleaningJob, type NavigationEvent, type RoomId } from "./office/OfficeScene";
import ReportsWorkspace from "./ReportsWorkspace";

type TaskMode = "simulation" | "codex" | "archived";
type AiViewStage = "off" | "revealing" | "settling" | "entering" | "active" | "despawning";
type TaskStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
type BrainRecord = { id:string; taskId:string; taskTitle:string; content:string; kind:"signal"|"checkpoint"; priority:boolean; createdAt:string; checkpoint?:{progress:number;stage:string;nextStep:string;filePaths:string[];notes:string} };
type AgentBrain = Record<RoomId, BrainRecord[]>;
const normalizeStoredTasks = (value: unknown): BossTask[] => {
 if (!Array.isArray(value)) return [];
 return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && typeof (item as Record<string, unknown>).id === "string").map(item => {
  const retired = item.mode === "normal" || item.mode === "local" || !["simulation","codex","archived"].includes(String(item.mode));
  if (!retired && item.mode !== "archived") return item as unknown as BossTask;
  const done = ["completed","failed","cancelled"].includes(String(item.status));
  return {...item,mode:"archived",status:done?item.status as TaskStatus:"cancelled",bossAnalysis:[typeof item.bossAnalysis==="string"?item.bossAnalysis:"",retired?"AVP: execution mode removed; archived as history and cannot be dispatched.":""].filter(Boolean).join("\n\n")} as unknown as BossTask;
 });
};
type BossTask = { id:string; title:string; prompt:string; mode:TaskMode; status:TaskStatus; priority:boolean; createdAt:string; completedAt?:string; progress:number; summary:string; bossAnalysis?:string; selectedAgents?:string[]; workflowPlan?:string };
const taskTitleFromPrompt = (prompt:string) => {
  const clean=prompt.replace(/\s+/g," ").trim();
  const first=(clean.split(/[.!?\n]/)[0] || clean).trim();
  return (first.length>58 ? first.slice(0,55).trimEnd()+"…" : first) || "Nhiệm vụ mới";
};
const taskSummaryFromPrompt = (prompt:string) => {
  const clean=prompt.replace(/\s+/g," ").trim();
  return clean.length>180 ? clean.slice(0,177).trimEnd()+"…" : clean;
};
const localDayKey = (date:string) => { const d=new Date(date); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const extractSection = (text:string, heading:string) => {
  const start=text.toLocaleUpperCase().indexOf(heading.toLocaleUpperCase());
  if(start<0) return "";
  const tail=text.slice(start+heading.length).replace(/^\s*[:：-]?\s*/,"");
  const next=tail.search(/\n\s*[A-ZÀ-ỸĐ][A-ZÀ-ỸĐ /+&_-]{3,}\s*[:：]?\s*\n/);
  return (next<0?tail:tail.slice(0,next)).trim();
};
const agentNames = ["Content & Education","Media Production","Social & Communications","Web & Technology","Client & Projects","Quality Assurance"];
const CLEANING_ORDER:RoomId[]=["research","content","media","customer","technology","social"];
const agentsMentioned = (text:string) => agentNames.filter((name)=>text.toLocaleLowerCase().includes(name.toLocaleLowerCase()));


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

  const [dispatches, setDispatches] = useState<{ from: RoomId; to: RoomId; key: number }[]>([]);
  const [simulationJobs, setSimulationJobs] = useState<{ agent: RoomId; key: number; taskId: string }[]>([]);
  const [cleaningJob,setCleaningJob]=useState<CleaningJob|null>(null);
  const [cleaningOrderIndex,setCleaningOrderIndex]=useState(0);
  const [cleaningHeld,setCleaningHeld]=useState(false);
  const [cleaningHolder,setCleaningHolder]=useState<RoomId|null>(null);
  const [pendingCleaningStart,setPendingCleaningStart]=useState(false);
  const [workstationReadyTaskId, setWorkstationReadyTaskId] = useState<string | null>(null);
  const [broadcastKey, setBroadcastKey] = useState<number | null>(null);
  const [prioritySignalKey, setPrioritySignalKey] = useState<number | null>(null);
  const [agentBrain, setAgentBrain] = useState<AgentBrain>(() => { try { return JSON.parse(window.localStorage.getItem("avp-agent-brain-v1") || "{}") as AgentBrain; } catch { return {} as AgentBrain; } });
  const [codexThread, setCodexThread] = useState<string | null>(null);
  const [codexBusy, setCodexBusy] = useState(false);
  const [codexTurnActive,setCodexTurnActive]=useState(false);
  const [codexError, setCodexError] = useState("");
  const [lastCodexEvent, setLastCodexEvent] = useState("");
  const [page, setPage] = useState<"office" | "reports" | "knowledge">("office");
  const [compact, setCompact] = useState(false);
  const [adminSection, setAdminSection] = useState<"training" | "agents" | "workflow" | "tasks" | "reports" | "knowledge" | "history" | null>(null);
  const [taskMode, setTaskMode] = useState<TaskMode>("simulation");
  const [modePickerOpen, setModePickerOpen] = useState(false);
  const [taskDraft, setTaskDraft] = useState("");
  const [taskError, setTaskError] = useState("");
  const [cancelConfirmTaskId, setCancelConfirmTaskId] = useState<string | null>(null);
  const [codexSendingTaskId, setCodexSendingTaskId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<BossTask[]>(() => {
    try { return normalizeStoredTasks(JSON.parse(window.localStorage.getItem("avp-boss-tasks-v1") || "[]")); } catch { return []; }
  });
  const [simulationEnabled, setSimulationEnabled] = useState(() => tasks.some(task=>task.mode==="simulation"&&(task.status==="queued"||task.status==="running")));
  const [simulationStep] = useState(0);
  const simulationStages = [
    { agent: "CEO", action: "Tiếp nhận yêu cầu và quyết định hướng xử lý", task: "CEO đang phân tích mục tiêu và chuẩn bị điều phối." },
    { agent: "EXECUTIVE & PLANNING", action: "Lập kế hoạch và phân công", task: "Executive & Planning đang chia đầu việc và xác định ưu tiên." },
    { agent: "RESEARCH & DATA", action: "Nghiên cứu và phân tích", task: "Research & Data đang thu thập và kiểm chứng dữ liệu." },
    { agent: "CONTENT & EDUCATION", action: "Biên soạn giáo trình và kiến thức Excel", task: "Content & Education đang xây dựng nội dung đào tạo." },
    { agent: "MEDIA PRODUCTION", action: "Sản xuất voice và video", task: "Media Production đang thu voice, quay màn hình và dựng video." },
    { agent: "QUALITY ASSURANCE", action: "Kiểm tra và nghiệm thu", task: "Quality Assurance đang đối chiếu yêu cầu và kiểm tra đầu ra." }
  ];
  const [simulationLogs, setSimulationLogs] = useState<{time:string;agent:string;action:string}[]>([]);
  useEffect(() => { window.localStorage.setItem("avp-boss-tasks-v1", JSON.stringify(tasks)); }, [tasks]);
  useEffect(() => { window.localStorage.setItem("avp-agent-brain-v1", JSON.stringify(agentBrain)); }, [agentBrain]);
  const activeTasks=tasks.filter((task)=>task.status==="queued"||task.status==="running").sort((x,y)=>Number(y.priority)-Number(x.priority)||x.createdAt.localeCompare(y.createdAt));
  const codexActiveCount=activeTasks.filter(task=>task.mode==="codex").length;
  const startCleaningTurn=(orderIndex:number)=>{
    const index=((orderIndex%CLEANING_ORDER.length)+CLEANING_ORDER.length)%CLEANING_ORDER.length;
    setCleaningJob({cycleKey:Date.now(),agent:CLEANING_ORDER[index],phase:"pickup",zoneIndex:0});
    setPendingCleaningStart(false);
  };
  // Automatically start a cleaning rotation whenever the office is idle.
  // This covers the initial empty office and the transition after all tasks finish.
  useEffect(()=>{
    if(activeTasks.length!==0 || cleaningJob || cleaningHeld || pendingCleaningStart)return;
    startCleaningTurn(cleaningOrderIndex);
  },[activeTasks.length,cleaningJob,cleaningHeld,pendingCleaningStart,cleaningOrderIndex]);
  // Shared FIFO/priority scheduler: at most one simulation stage may execute at once.
  useEffect(()=>{
    if(!simulationEnabled || simulationJobs.length>0)return;
    const head=activeTasks[0];
    if(!head || head.mode!=="simulation" || (head.status!=="queued"&&head.status!=="running"))return;
    const workflow=(head.selectedAgents??[]) as RoomId[];
    const agent=workflow[head.progress];
    if(cleaningHeld && cleaningHolder===agent)return;
    if(!agent){
      setTasks(current=>current.map(task=>task.id===head.id?{...task,status:"completed",completedAt:task.completedAt??new Date().toISOString()}:task));
      return;
    }
    setSimulationJobs([{agent,key:Date.now()+Math.floor(Math.random()*1000),taskId:head.id}]);
  },[simulationEnabled,simulationJobs.length,cleaningHeld,cleaningHolder,activeTasks[0]?.id,activeTasks[0]?.status,activeTasks[0]?.progress]);
  useEffect(() => {
    const head=activeTasks[0];
    if(!head || head.mode!=="codex" || head.status!=="queued" || !codexThread || codexSendingTaskId || codexTurnActive || workstationReadyTaskId!==head.id) return;
    setWorkstationReadyTaskId((current)=>current===head.id?null:current);
    setCodexSendingTaskId(head.id);
    setCodexBusy(true);
    setCodexTurnActive(true);
    setCodexError("");
    const codexPrompt = [
      "BỐI CẢNH VẬN HÀNH AVP AI OFFICE",
      "QUY TRÌNH BOSS / ĐIỀU PHỐI BẮT BUỘC:",
      "1. Trước khi làm, phân tích mục tiêu, đầu vào, đầu ra, ràng buộc, tiêu chí nghiệm thu và các điểm còn thiếu. Nếu thiếu dữ liệu thiết yếu, hỏi lại; không tự bịa giả định.",
      "2. Ba Agent điều hành trong buồng lái: Executive & Planning (lập kế hoạch, phân công, ưu tiên); CEO (chỉ huy, quyết định, giám sát); Research & Data (nghiên cứu, thu thập và phân tích dữ liệu). Sáu Agent chuyên môn: Content & Education (giáo trình, bài học và kiến thức Excel); Media Production (voice, quay màn hình, CapCut); Social & Communications (TikTok, Zalo, Email); Web & Technology (quản trị, kiểm tra, nâng cấp website); Client & Projects (đơn hàng, báo giá, dự án); Quality Assurance (kiểm tra và nghiệm thu). Chỉ chọn Agent cần thiết cho nhiệm vụ.",
      "3. Lập danh sách công việc có thứ tự phụ thuộc, đầu ra cụ thể và tiêu chí bàn giao cho từng Agent. Công việc phụ thuộc phải tuần tự; không giả vờ chạy song song.",
      "4. Boss là đầu mối duy nhất giao việc, nhận bàn giao, xử lý xung đột và tổng hợp. Agent không tự ý nhận lệnh mới khi đang có việc chưa hoàn tất.",
      "5. Quality Assurance kiểm tra đầu ra so với yêu cầu và bằng chứng. Nếu không đạt, chỉ rõ lỗi và giao đúng Agent sửa; tối đa hai vòng sửa trước khi báo CEO quyết định.",
      "6. Phân biệt rõ việc đã thực thi, việc mới lập kế hoạch và việc chỉ là đề xuất. Không tuyên bố Agent độc lập đã chạy nếu thực tế chỉ có một phiên Codex xử lý.",
      "7. Trả kết quả theo cấu trúc: PHÂN TÍCH YÊU CẦU; AGENT ĐƯỢC CHỌN + LÝ DO; AGENT KHÔNG CẦN + LÝ DO; THỨ TỰ CÔNG VIỆC / PHỤ THUỘC; THỰC THI VÀ BẰNG CHỨNG; QUALITY ASSURANCE; KẾT QUẢ BÀN GIAO; VIỆC CÒN CHỜ CHỦ NHÂN.",
      "Bạn đang nhận nhiệm vụ qua Boss. Codex và các Agent cài trên máy là runtime thực thi; chỉ báo cáo công việc đã thực hiện khi có bằng chứng từ runtime. Không tự nhận đã thực hiện thao tác bên ngoài nếu chưa thực hiện và xác minh.",
      "NHIỆM VỤ DO BOSS GIAO:",
      head.prompt
    ].join("\n\n");
    setTasks((current)=>current.map((task)=>task.id===head.id?{...task,status:"running"}:task));
    void invoke("codex_send_prompt",{prompt:codexPrompt}).then(()=>{
      setLastCodexEvent("Codex đã nhận nhiệm vụ: "+head.title);
    }).catch((error)=>{
      setCodexTurnActive(false);
      setTasks((current)=>current.map((task)=>task.id===head.id?{...task,status:"failed"}:task));
      setTaskError(String(error));
    }).finally(()=>{setCodexSendingTaskId(null);setCodexBusy(false);});
  },[activeTasks[0]?.id,activeTasks[0]?.status,codexThread,codexSendingTaskId,codexTurnActive,workstationReadyTaskId]);

  const todayTasks=tasks.filter((task)=>(task.status==="completed"||task.status==="cancelled")&&localDayKey(task.completedAt??task.createdAt)===localDayKey(new Date().toISOString())).sort((x,y)=>(y.completedAt||"").localeCompare(x.completedAt||""));
  const addBossTask = async () => {
    if(taskMode==="codex" && !isTauri()) { setTaskError("Codex chỉ khả dụng trong ứng dụng Desktop."); return; }
    const prompt=taskDraft.trim();
    if(!prompt){setTaskError("Hãy nhập yêu cầu trước khi bắt đầu.");return;}
    if(activeTasks.length>=5){setTaskError("Hàng đợi đã đủ 5 nhiệm vụ.");return;}
    if(taskMode==="codex" && codexActiveCount>=3){setTaskError("Pool Codex đã đủ 3 nhiệm vụ đang chờ/xử lý.");return;}
    const task:BossTask={id:`task-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,title:taskTitleFromPrompt(prompt),prompt,mode:taskMode,status:"queued",priority:false,createdAt:new Date().toISOString(),progress:0,summary:taskSummaryFromPrompt(prompt)};
    if(taskMode!=="simulation") setTasks((current)=>[...current,task]);
    if(taskMode==="simulation"){
      const p=prompt.toLocaleLowerCase();
      const relevant: RoomId[] = [];
      const add=(id:RoomId)=>{if(!relevant.includes(id))relevant.push(id);};
      if(/nghiên cứu|research|tìm hiểu|phân tích|so sánh|thông tin|dữ liệu|nguồn/.test(p)) add("research");
      if(/kế hoạch|chiến lược|quy trình|ý tưởng|nội dung|viết|bài viết|kịch bản/.test(p)) add("content");
      if(/thiết kế|ảnh|hình ảnh|video|dựng|edit|sản xuất|media|thumbnail/.test(p)) add("media");
      if(/khách hàng|phản hồi|email|tin nhắn|chăm sóc|hỗ trợ|tư vấn/.test(p)) add("customer");
      if(/kiểm tra|kiểm soát|chất lượng|lỗi|đối chiếu|đánh giá|rà soát|excel|bảng tính|công thức/.test(p)) add("technology");
      if(/đăng bài|kênh|tiktok|youtube|facebook|phân phối|lịch đăng|truyền thông|marketing/.test(p)) add("social");
      // The shared scheduler starts only one simulation task/stage at a time.
      const allAgents:RoomId[]=["research","content","media","customer","technology","social"];
      const workflow = relevant.length ? [...relevant] : [allAgents[Math.floor(Math.random()*allAgents.length)]];
      if ((relevant.includes("content") || relevant.includes("media")) && !workflow.includes("technology")) workflow.push("technology");
      setTasks(current=>[...current,{...task,status:"queued",selectedAgents:workflow,progress:0}]);
    }
    setWorkstationReadyTaskId(null);
    setPendingCleaningStart(false);
    setCleaningJob(null);
    setBroadcastKey(Date.now());
    const receivedAt = new Date().toISOString();
    setAgentBrain((brain) => Object.fromEntries(departments.map((room) => [room.id, [...(brain[room.id] ?? []), { id:`signal-${task.id}-${room.id}`, taskId:task.id, taskTitle:task.title, content:`BOSS BROADCAST · THÔNG BÁO NHIỆM VỤ; CHỈ AGENT ĐƯỢC PHÂN CÔNG MỚI BẮT ĐẦU XỬ LÝ.\n${task.prompt}`, kind:"signal" as const, priority:false, createdAt:receivedAt }].slice(-100)])) as AgentBrain);
    setTaskDraft("");setTaskError("");setModePickerOpen(false);setSelected(null);
    if(taskMode==="simulation") setSimulationEnabled(true);
    if(taskMode==="codex" && (!isTauri()||!codexThread)) setTaskError("Đã lưu vào hàng đợi. Kết nối Codex trong ứng dụng desktop để Boss gửi lần lượt.");
  };
  const cancelTask = (id:string) => {
    const target=tasks.find(task=>task.id===id);
    if(!target || ["completed","failed","cancelled"].includes(target.status)) return;
    setCancelConfirmTaskId(id);
  };
  const confirmCancelTask = () => {
    const id=cancelConfirmTaskId;
    const target=tasks.find(task=>task.id===id);
    if(!id || !target || ["completed","failed","cancelled"].includes(target.status)){setCancelConfirmTaskId(null);return;}
    setTasks(current=>current.map(task=>task.id===id?{...task,status:"cancelled"}:task));
    setSimulationJobs(current=>current.filter(job=>job.taskId!==id));
    setWorkstationReadyTaskId((current)=>current===id?null:current);
    setBroadcastKey(Date.now());
    const otherActive=tasks.some(task=>task.id!==id&&(task.status==="queued"||task.status==="running"));
    if(!otherActive){
      setPendingCleaningStart(true);
      if(!cleaningHeld && !cleaningJob) startCleaningTurn(cleaningOrderIndex);
    }
    setSimulationLogs(current=>[...current,{time:new Date().toLocaleTimeString("vi-VN",{hour12:false}),agent:"BOSS",action:`Đã huỷ nhiệm vụ “${target.title}”`}].slice(-30));
    setCancelConfirmTaskId(null);
  };
  const prioritizeTask = (id:string) => {
    const target = tasks.find((task) => task.id === id);
    if (!target) return;
    const running = tasks.find((task) => task.status === "running" && task.id !== id);
    const now = new Date().toISOString();
    if (running) {
      const checkpoint = { progress:running.progress, stage:["Tiếp nhận và phân tích","Nghiên cứu đầu vào","Lập kế hoạch","Thực hiện chuyên môn","Kiểm tra chất lượng","Tổng hợp kết quả"][Math.min(5,running.progress)] ?? "Đang xử lý", nextStep:"Tiếp tục từ tiến độ đã lưu sau khi nhiệm vụ ưu tiên hoàn tất.", filePaths:[] as string[], notes:"Chưa nhận được đường dẫn file từ runtime." };
      setAgentBrain((brain) => Object.fromEntries(departments.map((room) => [room.id,[...(brain[room.id]??[]),{id:`checkpoint-${running.id}-${room.id}-${now}`,taskId:running.id,taskTitle:running.title,content:`Tạm dừng có checkpoint. Tiến độ ${running.progress}/6; ${checkpoint.stage}; tiếp theo: ${checkpoint.nextStep}`,kind:"checkpoint" as const,priority:true,createdAt:now,checkpoint}].slice(-100)])) as AgentBrain);
    }
    setTasks((current)=>current.map((task)=>task.id===id?{...task,priority:true,status:task.status==="running"?"running":"queued"}:task));
    setWorkstationReadyTaskId(null);
    setBroadcastKey(Date.now());
    setPrioritySignalKey(Date.now());
    setAgentBrain((brain) => Object.fromEntries(departments.map((room) => [room.id,[...(brain[room.id]??[]),{id:`priority-${id}-${room.id}-${now}`,taskId:id,taskTitle:target.title,content:target.prompt,kind:"signal" as const,priority:true,createdAt:now}].slice(-100)])) as AgentBrain);
  };

  useEffect(() => {
    if (!simulationEnabled) return;
    setSimulationLogs((logs) => logs.length ? logs : [{ time: new Date().toLocaleTimeString("vi-VN", { hour12: false }), agent: "SYSTEM", action: "Bắt đầu luồng giả lập cục bộ" }]);
  }, [simulationEnabled]);
  useEffect(() => {
    if (!simulationEnabled || simulationJobs.length === 0) return;
    const job = simulationJobs[simulationJobs.length - 1];
    const task = tasks.find((item) => item.id === job.taskId);
    const room = departments.find((item) => item.id === job.agent);
    if (!task || !room) return;
    setSimulationLogs((logs) => [...logs, { time: new Date().toLocaleTimeString("vi-VN", { hour12: false }), agent: room.title.toUpperCase(), action: `Nhận nhiệm vụ “${task.title}” · đang xử lý tại phòng ban` }].slice(-30));
  }, [simulationJobs, simulationEnabled]);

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
  const [testPrompt, setTestPrompt] = useState("Tóm tắt mục tiêu và các phòng ban AVP AI Office từ ngữ cảnh hiện tại. Chỉ trả lời trong app, không sửa file.");
  const [bossReportPeriod, setBossReportPeriod] = useState<"day" | "week" | "month">("day");
  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void invoke<string | null>("codex_status").then((id) => setCodexThread(id));
    void listen<Record<string, unknown>>("codex://event", (event) => {
      const p = event.payload;
      if (p.id === 2) {
        if (p.error) {
          setCodexTurnActive(false);
          setCodexError(`Codex từ chối lượt: ${JSON.stringify(p.error)}`);
          setTasks(current=>current.map(task=>task.mode==="codex"&&task.status==="running"?{...task,status:"failed",bossAnalysis:JSON.stringify(p.error)}:task));
        } else setLastCodexEvent("Codex đã xác nhận nhận lượt làm việc.");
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
        const turnStatus = String(turn?.status ?? "completed");
        setLastCodexEvent(answer ? `Codex: ${answer.text}` : `Codex kết thúc lượt: ${turnStatus}`);
        setCodexTurnActive(false);
        setWorkstationReadyTaskId(null);
        setBroadcastKey(Date.now());
        const finalText=typeof answer?.text==="string"?answer.text:"";
        setTasks((current)=>current.map((task)=>{
          if(task.mode!=="codex" || task.status!=="running") return task;
          if(turnStatus==="completed" || turnStatus==="complete") return {...task,status:"completed",completedAt:new Date().toISOString(),progress:6,bossAnalysis:finalText,selectedAgents:agentsMentioned(extractSection(finalText,"AGENT ĐƯỢC CHỌN")),workflowPlan:extractSection(finalText,"THỨ TỰ CÔNG VIỆC / PHỤ THUỘC")};
          return {...task,status:"failed",bossAnalysis:finalText};
        }));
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
    if(codexTurnActive||codexBusy){setCodexError("Codex đang xử lý lượt hiện tại. Không gửi thử đồng thời.");return;}
    setCodexError(""); setLastCodexEvent("Đang chờ Codex xác nhận lượt làm việc…");
    setCodexTurnActive(true);
    try { await invoke("codex_send_prompt", { prompt: testPrompt }); }
    catch (error) { setCodexTurnActive(false);setCodexError(String(error)); }
  };
  const selectedRoom = departments.find((room) => room.id === selected);
  const title = selectedRoom?.title ?? (selected === "ceo" ? "CEO · AI Director" : "Văn phòng AVP");
  const subtitle = selectedRoom?.locked
    ? "Phòng dự trữ · chưa nhận công việc"
    : selectedRoom
          ? `Phòng ${selectedRoom.title} · mô hình robot minh họa`
        : selected === "ceo"
          ? "Trung tâm giao việc và kết nối các phòng ban"
          : "Toàn cảnh · 6 agent sẵn sàng · Boss điều phối";

  return (
    <main className={`office-app ${compact ? "compact-mode" : "expanded-mode"}`}>
      <OfficeScene
        prioritySignalKey={prioritySignalKey}
        cleaningJob={cleaningJob}
        onCleaningEvent={(event:CleaningEvent)=>{
          if(event.type==="picked"){
            setCleaningHeld(true);
            setCleaningHolder(event.agent);
            setCleaningJob(current=>current&&current.cycleKey===event.cycleKey?{...current,phase:"sweeping",zoneIndex:0}:current);
            return;
          }
          if(event.type==="zone-complete"){
            setCleaningJob(current=>{
              if(!current||current.cycleKey!==event.cycleKey)return current;
              const nextZone=(event.zoneIndex??current.zoneIndex)+1;
              return nextZone>=CLEANING_ZONE_COUNT?{...current,phase:"returning"}:{...current,zoneIndex:nextZone};
            });
            return;
          }
          if(event.type==="returned"){
            setCleaningHeld(false);
            setCleaningHolder(null);
            const nextIndex=(cleaningOrderIndex+1)%CLEANING_ORDER.length;
            setCleaningOrderIndex(nextIndex);
            setCleaningJob(null);
            if(activeTasks.length===0) startCleaningTurn(nextIndex);
            return;
          }
          if(event.type==="interrupted-return"){
            setCleaningHeld(false);
            setCleaningHolder(null);
            setCleaningJob(null);
            if(pendingCleaningStart && activeTasks.length===0) startCleaningTurn(cleaningOrderIndex);
          }
        }}
        onNavigationError={(event:NavigationEvent)=>{
          const message=`NAVIGATION ERROR · ${event.agent} · ${event.reason} · from [${event.from.map(v=>v.toFixed(2)).join(", ")}] to [${event.to.map(v=>v.toFixed(2)).join(", ")}]`;
          const blockedJob=simulationJobs.find(job=>job.agent===event.agent);
          if(blockedJob){
            setTasks(current=>current.map(task=>task.id===blockedJob.taskId?{...task,status:"failed",bossAnalysis:message}:task));
            setSimulationJobs(current=>current.filter(job=>job.key!==blockedJob.key));
          }
          setTaskError(message);
          setLastCodexEvent(message);
          setSimulationLogs(logs=>[...logs,{time:new Date().toLocaleTimeString("vi-VN",{hour12:false}),agent:event.agent.toUpperCase(),action:message}].slice(-30));
        }}
        selected={selected}
        onSelect={(id) => {
          setSelected(id);
          const room=departments.find(item=>item.id===id);
          if(room && "speechSynthesis" in window){
            const job=simulationJobs.find(item=>item.agent===room.id);
            const task=job?tasks.find(item=>item.id===job.taskId):undefined;
            const line=task? `Tôi là ${room.title}. Tôi đang xử lý nhiệm vụ ${task.title}. ${task.summary}` : `Tôi là ${room.title}. Hiện tại tôi ${activeTasks.length?"đang chờ Boss phân công":"đang sẵn sàng nhận nhiệm vụ"}.`;
            window.speechSynthesis.cancel();
            const utterance=new SpeechSynthesisUtterance(line);utterance.lang="vi-VN";utterance.rate=.96;
            window.speechSynthesis.speak(utterance);
          }
        }}
        onBackground={() => setSelected(null)}
        dispatches={dispatches}
        onDispatchComplete={(keys) => setDispatches(items=>items.filter(item=>!keys.includes(item.key)))}
        simulationJobs={simulationJobs}
        onCommandReady={(agent)=>{
          setSimulationLogs(logs=>[...logs,{time:new Date().toLocaleTimeString("vi-VN",{hour12:false}),agent:agent.toUpperCase(),action:"Đã về workstation và hoàn tất chu kỳ chờ 3 giây."}].slice(-30));
          const simulationJob=simulationJobs.find(job=>job.agent===agent);
          if(simulationJob)setTasks(current=>current.map(task=>task.id===simulationJob.taskId&&task.status==="queued"?{...task,status:"running"}:task));
          const pending=activeTasks.find(task=>task.status==="queued"&&task.mode==="codex");
          if(pending)setWorkstationReadyTaskId(current=>current??pending.id);
        }}
        onSimulationJobComplete={(key,taskId)=>{
          const finishedJob=simulationJobs.find(job=>job.key===key);
          setSimulationJobs(items=>items.filter(item=>item.key!==key));
          const currentTask=tasks.find(task=>task.id===taskId);
          if(!finishedJob||!currentTask||currentTask.status==="cancelled")return;
          const workflow=(currentTask.selectedAgents??[]) as RoomId[];
          const nextIndex=workflow.indexOf(finishedJob.agent)+1;
          const queuedPriority=tasks.some(task=>task.id!==taskId&&task.priority&&task.status==="queued");
          if(queuedPriority){
            setTasks(items=>items.map(task=>task.id===taskId?{...task,status:"queued",progress:nextIndex}:task));
          }else if(nextIndex<workflow.length){
            const nextAgent=workflow[nextIndex];
            setTasks(items=>items.map(task=>task.id===taskId?{...task,status:"running",progress:nextIndex}:task));
            setSimulationJobs(items=>[...items,{agent:nextAgent,key:Date.now()+Math.floor(Math.random()*1000),taskId}]);
          }else{
            setTasks(items=>items.map(task=>task.id===taskId?{...task,status:"completed",progress:workflow.length,completedAt:new Date().toISOString()}:task));
          }
        }}
        compact={compact}
        onComputerSelect={(station) => {setComputer(station);setComputerStage("zooming");}}
        aiViewStage={aiViewStage}
        computerFocus={computerStage==="zooming"||computerStage==="screen"?computer:null}
        onComputerFocusComplete={()=>setComputerStage(stage=>stage==="zooming"?"screen":stage)}
        onComputerReturnComplete={()=>{setComputer(null);setComputerStage(null);}}
        broadcastKey={broadcastKey}
      />
      <button className={`office-menu-button ${compact ? "menu-open" : ""} ${selected ? "detail-active" : ""}`} onClick={() => { if (aiViewStage !== "off") setAiViewStage("despawning"); setCompact((value) => !value); setSelected(null); setPage("office"); }} aria-pressed={compact} aria-label={compact ? "Đóng menu, trở về văn phòng" : "Mở menu văn phòng"}><span className="menu-button-icon">{compact ? "×" : "☰"}</span><span>{compact ? "ĐÓNG MENU" : "MENU"}</span></button>
      {!compact && <button className={`ai-view-toggle ${aiViewStage !== "off" ? "is-active" : ""}`} onClick={() => { if (aiViewStage === "off") { setSelected(null); setComputer(null); setComputerStage(null); setPage("office"); setCompact(false); setAiViewStage("revealing"); } else if (aiViewStage !== "despawning") { setAiViewStage("despawning"); } }} aria-label={aiViewStage === "off" ? "Triệu hồi AI và vào góc nhìn thứ nhất" : "Giải tán AI và trở về góc nhìn văn phòng"} title={aiViewStage === "off" ? "Góc nhìn AI" : "Thoát góc nhìn AI"}><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5.5c-8.2 0-14 5.9-14 14.1v7.1c0 2.1 1.1 4.1 2.9 5.2l3.3 2.1 1.4 6.1h13l1.4-6.1 3.3-2.1c1.8-1.1 2.9-3.1 2.9-5.2v-7.1C38 11.4 32.2 5.5 24 5.5Z" fill="#05080d" stroke="currentColor" strokeWidth="1.8"/><path d="M16 21.5h5m6 0h5M20 29h8M24 2v4" fill="none" stroke="#ff4358" strokeWidth="2.5" strokeLinecap="round"/><path d="m12 16-4 2m28-2 4 2M14 35l-3 3m23-3 3 3" stroke="#ff4358" strokeWidth="1.8" strokeLinecap="round"/></svg></button>}
      {aiViewStage === "active" && <><div className="ai-view-reticle" aria-hidden="true"/><AiMobileControls /></>}
      <header className="topbar">
        <div className="brand"><span className="brand-icon">AVP</span><div><small>ANH VĂN PHÒNG</small><strong>AI OFFICE</strong></div></div>
        
        {isTauri() && <div className="top-actions"><div className="live-state"><i /> {codexThread ? "CODEX · ĐÃ KẾT NỐI" : "CODEX · CHƯA KẾT NỐI"}</div><button className="connect-button" onClick={connectCodex} disabled={codexBusy}>{codexBusy ? "ĐANG NỐI…" : codexThread ? "CODEX ✓" : "NỐI CODEX"}</button></div>}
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
            ["history","◷","Lịch sử hôm nay","HISTORY"]
          ] as const).map(([id,icon,label,tag])=><button key={id} className={adminSection===id?"active":""} onClick={()=>setAdminSection((current)=>current===id?null:id)} aria-label={label} aria-pressed={adminSection===id}><span className="admin-nav-icon">{icon}</span><span className="admin-nav-label">{label}</span><small>{tag}</small></button>)}
        </nav>
        {adminSection && <div className="avp-dialog-backdrop admin-dialog-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setAdminSection(null);}}><section className="avp-dialog admin-dialog admin-sidebar-content">
          <header className="admin-content-header"><div><small>AVP · CONTROL CENTER</small><h2>{{training:"ĐÀO TẠO AGENT",agents:"DANH SÁCH AGENT",workflow:"ĐIỀU PHỐI QUY TRÌNH",tasks:"QUẢN LÝ NHIỆM VỤ",reports:"BÁO CÁO",knowledge:"KHO TRI THỨC",history:"LỊCH SỬ NHIỆM VỤ HÔM NAY"}[adminSection]}</h2></div></header>
          {adminSection==="training" && <div className="admin-content-body"><p className="admin-section-intro">Quản lý năng lực và quy tắc làm việc của từng Agent.</p><article className="admin-feature-card"><b>THƯ VIỆN KỸ NĂNG</b><span>Kiến thức · SOP · Quy trình chuyên môn</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article><article className="admin-feature-card"><b>ĐÁNH GIÁ NĂNG LỰC</b><span>Bài kiểm tra · Kết quả · Lịch sử đào tạo</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article><article className="admin-feature-card"><b>QUY TẮC VÀ PHẠM VI</b><span>Vai trò · Quyền hạn · Tiêu chuẩn đầu ra</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article></div>}
          {adminSection==="agents" && <div className="admin-content-body"><p className="admin-section-intro">Hồ sơ và phân công chuyên môn của các đơn vị trong văn phòng.</p><div className="admin-agent-list"><article><i/><div><b>Executive & Planning</b><span>Buồng lái · kế hoạch và điều phối</span></div><small>COCKPIT</small></article><article><i className={codexThread?"online":""}/><div><b>CEO / AI Director</b><span>Buồng lái · chỉ huy trung tâm</span></div><small>{codexThread?"CONNECTED":"LOCAL"}</small></article><article><i/><div><b>Research & Data</b><span>Buồng lái · nghiên cứu và phân tích</span></div><small>COCKPIT</small></article>{departments.map(agent=><article key={agent.id}><i className={agent.locked?"locked":""}/><div><b>{agent.title}</b><span>{agent.locked?"Phòng dự trữ":"Agent · Phòng chuyên môn"}</span></div><small>{agent.locked?"LOCKED":"READY"}</small></article>)}</div></div>}
          {adminSection==="workflow" && <div className="admin-content-body"><p className="admin-section-intro">Luồng xử lý mục tiêu dự kiến của AVP AI Office.</p><div className="admin-flow-list">{[["01","BOSS","Tiếp nhận và phân rã yêu cầu"],["02","RESEARCH","Nghiên cứu và xác minh"],["03","PLANNER","Lập kế hoạch và phân công"],["04","SPECIALISTS","Thực hiện tại phòng ban"],["05","QC","Kiểm tra và trả lỗi nếu cần"],["06","BOSS","Tổng hợp và trình kết quả"]].map(([n,name,desc])=><article key={n}><b>{n}</b><div><strong>{name}</strong><span>{desc}</span></div></article>)}</div><small className="admin-not-live">SƠ ĐỒ ĐỊNH HƯỚNG · CHƯA PHẢI WORKFLOW ĐANG CHẠY</small></div>}
          {adminSection==="tasks" && <div className="admin-content-body"><p className="admin-section-intro">Tối đa 5 nhiệm vụ đang chờ hoặc xử lý. Nhiệm vụ ưu tiên được đưa lên đầu hàng đợi.</p>{activeTasks.length===0?<div className="admin-empty-state"><span>▤</span><b>Chưa có nhiệm vụ trong hàng đợi</b><small>Mở bàn Boss để tạo nhiệm vụ mới.</small></div>:<div className="boss-task-list">{activeTasks.map((task,index)=><article className={task.priority?"priority":""} key={task.id}><div className="boss-task-top"><b>{String(index+1).padStart(2,"0")} · {task.title}</b><span>{task.status==="running"?"ĐANG CHẠY":"ĐANG CHỜ"}</span></div><p>{task.summary}</p><small>{task.mode.toUpperCase()} · {new Date(task.createdAt).toLocaleTimeString("vi-VN",{hour12:false})}</small>{task.selectedAgents && task.selectedAgents.length>0 && <small>AGENT ĐƯỢC CHỌN: {task.selectedAgents.join(" · ")}</small>}{task.workflowPlan&&<p>{task.workflowPlan}</p>}{task.bossAnalysis&&<details className="boss-analysis-details"><summary>XEM PHÂN TÍCH VÀ BÀN GIAO CỦA BOSS</summary><pre>{task.bossAnalysis}</pre></details>}<div style={{display:"flex",gap:8,marginTop:8}}>{!task.priority&&<button onClick={()=>prioritizeTask(task.id)}>↑ ƯU TIÊN</button>}<button onClick={()=>cancelTask(task.id)} style={{border:"1px solid rgba(255,105,105,.45)",color:"#ff9b9b",background:"rgba(130,35,42,.16)",borderRadius:8,padding:"6px 10px",fontWeight:800,cursor:"pointer"}}>✕ HUỶ</button></div></article>)}</div>}</div>}
          {adminSection==="reports" && <div className="admin-content-body"><p className="admin-section-intro">Tổng hợp hiệu suất và chất lượng hoạt động của Agent.</p><div className="admin-metric-grid"><article><small>TỔNG AGENT</small><b>{departments.length+3}</b></article><article><small>CODEX</small><b>{codexThread?"ON":"SIM"}</b></article><article><small>NHIỆM VỤ</small><b>—</b></article><article><small>HOÀN THÀNH</small><b>—</b></article></div><small className="admin-not-live">CHƯA CÓ DỮ LIỆU HIỆU SUẤT THỰC TẾ</small></div>}
          {adminSection==="knowledge" && <div className="admin-content-body"><p className="admin-section-intro">Thư viện tri thức cục bộ sẽ được nối với các Agent cài trên máy thông qua Codex runtime.</p><div className="admin-empty-state"><span>◇</span><b>CHƯA KẾT NỐI THƯ VIỆN LOCAL</b><small>Hiện tại văn phòng chỉ chạy mô phỏng giao diện. Việc đọc tài liệu và sử dụng kỹ năng do các Agent local đảm nhiệm khi được kết nối.</small></div></div>}
          {adminSection==="history" && <div className="admin-content-body"><p className="admin-section-intro">Các nhiệm vụ hoàn thành trong ngày hôm nay · {todayTasks.length} nhiệm vụ.</p>{todayTasks.length===0?<div className="admin-empty-state"><span>◷</span><b>Chưa có nhiệm vụ hoàn thành hôm nay</b><small>Kết quả hoàn thành sẽ được lưu tại đây trên thiết bị này.</small></div>:<div className="boss-task-list">{todayTasks.map((task)=><article key={task.id}><div className="boss-task-top"><b>{task.title}</b><span>{task.status==="cancelled"?"ĐÃ HUỶ":"HOÀN THÀNH"}</span></div><p>{task.summary}</p><small>{task.mode.toUpperCase()} · {new Date(task.completedAt??task.createdAt).toLocaleTimeString("vi-VN",{hour12:false})}</small></article>)}</div>}</div>}<footer className="admin-content-footer">AVP AI OFFICE <span>ADMIN WORKSPACE</span></footer>
        </section></div>}
      </aside>}
      {page === "office" && compact && <aside className="live-operations-panel" aria-label="Giám sát hoạt động Agent">
        <header className="live-operations-header">
          <div><span className="live-operations-kicker">AVP · LIVE OPERATIONS</span><h2>GIÁM SÁT HOẠT ĐỘNG</h2></div>
          <span className="live-mode-indicator"><i/> LOCAL</span>
        </header>
        <section className="primary-task">
          <div className="terminal-section-label"><i/> ĐANG THỰC HIỆN · NHIỆM VỤ CHÍNH</div>
          <strong>{activeTasks.find((task)=>task.status==="running")?.title || (simulationEnabled ? `${simulationStages[simulationStep].agent} · ĐANG THỰC HIỆN` : lastCodexEvent ? "CODEX / BOSS ĐANG XỬ LÝ" : "CHƯA CÓ NHIỆM VỤ CHÍNH")}</strong>
          <p>{activeTasks.find((task)=>task.status==="running")?.summary || (simulationEnabled ? simulationStages[simulationStep].task : lastCodexEvent || "Hệ thống đang chờ Chủ nhân giao nhiệm vụ. Khi có nhiệm vụ, nội dung điều phối trọng tâm sẽ hiển thị tại đây.")}</p>
        </section>
        <section className="live-activity-section">
          <div className="terminal-section-label"><i/> HOẠT ĐỘNG TRỰC TIẾP <span>LIVE LOG</span></div>
          <div className="live-code-log" role="log" aria-live="polite">
            <div className="log-line system"><time>--:--:--</time><b>[SYSTEM]</b><span>▸ Đang chờ sự kiện từ Workflow Engine…</span></div>
            {simulationEnabled && simulationLogs.map((item,index)=><div className="log-line" key={`sim-${index}`}><time>{item.time}</time><b>[{item.agent}]</b><span>▸ {item.action}</span></div>)}
            {lastCodexEvent && <div className="log-line"><time>{new Date().toLocaleTimeString("vi-VN",{hour12:false})}</time><b>[CODEX]</b><span>▸ {lastCodexEvent}</span></div>}
            {dispatches.map((item)=><div className="log-line" key={item.key}><time>{new Date().toLocaleTimeString("vi-VN",{hour12:false})}</time><b>[{departments.find(x=>x.id===item.from)?.title ?? item.from}]</b><span>▸ Đang bàn giao tài liệu tới {departments.find(x=>x.id===item.to)?.title ?? item.to}</span></div>)}
          </div>
        </section>
        <section className="live-agent-status">
          <div className="terminal-section-label"><i/> TRẠNG THÁI AGENT <span>{(departments.length+3).toString().padStart(2,"0")} UNITS</span></div>
          <div className="live-agent-list">{departments.map((agent)=> {
            const active=dispatches.some(item=>item.from===agent.id);
            return <div className="live-agent-row" key={agent.id}><i className={active?"busy":""}/><b>{agent.title}</b><span>{active?"ĐANG BÀN GIAO":"CHỜ NHIỆM VỤ"}</span></div>;
          })}</div>
        </section>
        <footer className="live-operations-footer"><span>● {simulationEnabled?"SIMULATION RUNNING":"SIMULATION READY"}</span><span>{simulationEnabled?"DEMO EVENTS":"EVENT STREAM"}</span></footer>
      </aside>}
      {page === "office" && <><div className="view-caption"><span className="caption-orbit">◌</span><div><strong>{selected ? "ĐANG XEM KHU VỰC" : "TOÀN CẢNH VĂN PHÒNG"}</strong><small>Kéo để xoay · Lăn chuột để thu phóng</small></div></div>
      <div className="workflow-path"><small>LUỒNG CÔNG VIỆC</small><span className="signal-led" /><b>BOSS</b><i /> <b>RESEARCH</b><i /> <b>PLANNER</b><i /> <b>STUDIO</b><i /> <b>QC</b><i /> <b>CHANNEL</b></div>
      {selected && <div className="detail-backdrop" aria-hidden="true" />}
      <aside className={`detail-panel ${selected ? "detail-open" : ""}`} onWheel={e=>{if(e.ctrlKey)e.preventDefault()}}>
        <div className="panel-handle" />
        <div className="detail-eyebrow">{selected === "ceo" ? "TRUNG TÂM ĐIỀU PHỐI" : selectedRoom?.locked ? "PHÒNG DỰ TRỮ" : selectedRoom ? "PHÒNG BAN" : "CEO DESK"}</div>
        <h1>{title}</h1><p className="detail-subtitle">{subtitle}</p>
        {!selected && <button className="open-ceo" onClick={() => setSelected("ceo")}>Mở bàn CEO <span>↗</span></button>}
        {selectedRoom?.locked && <div className="locked-note"><span>🔒</span><div><b>Phòng đang khóa</b><small>Sẽ mở khi có nhu cầu mở rộng.</small></div></div>}
        {selectedRoom && !selectedRoom.locked && (() => {
          const activeTask = tasks.find(task => task.status === "running" || task.status === "queued");
          const receivedInfo = agentBrain[selectedRoom.id] ?? [];
          const latestSignal = [...receivedInfo].reverse().find((item) => item.kind === "signal");
          const latestCheckpoint = [...receivedInfo].reverse().find((item) => item.kind === "checkpoint");
          const stageIndex = activeTask?.mode === "simulation" ? Math.max(0, Math.min(5, activeTask.progress)) : -1;
          const stages = [
            { room:"content", name:"Content & Education", action:"Biên soạn giáo trình, bài học và kiến thức Excel", place:"Đang làm việc tại phòng Content & Education", next:"Chuyển nội dung cho Media Production" },
            { room:"media", name:"Media Production", action:"Thu voice, quay màn hình và dựng video bằng CapCut", place:"Đang làm việc tại phòng Media Production", next:"Gửi sản phẩm sang Quality Assurance" },
            { room:"social", name:"Social & Communications", action:"Quản lý TikTok, Zalo, Email và phân phối nội dung", place:"Đang làm việc tại phòng Social & Communications", next:"Bàn giao lịch đăng và phản hồi cho CEO" },
            { room:"technology", name:"Web & Technology", action:"Quản trị, kiểm tra lỗi và nâng cấp website", place:"Đang làm việc tại phòng Web & Technology", next:"Báo cáo thay đổi và bằng chứng cho CEO" },
            { room:"customer", name:"Client & Projects", action:"Xử lý đơn hàng, báo giá và điều phối dự án", place:"Đang làm việc tại phòng Client & Projects", next:"Bàn giao trạng thái khách hàng và dự án cho CEO" },
            { room:"research", name:"Quality Assurance", action:"Kiểm tra yêu cầu, đối chiếu đầu ra và nghiệm thu", place:"Đang làm việc tại phòng Quality Assurance", next:"Nếu không đạt: trả đúng Agent phụ trách để sửa" }
          ];
          const stage = stageIndex > 0 ? stages[stageIndex-1] : null;
          const isCurrent = stage?.room === selectedRoom.id;
          const assignedJob = simulationJobs.find(job=>job.agent===selectedRoom.id);
          const assignedTask = assignedJob ? tasks.find(task=>task.id===assignedJob.taskId) : undefined;
          const roleBrief:Record<RoomId,{doing:string;report:string;next:string}> = {
            research:{doing:"Tôi đang kiểm tra đầu ra theo yêu cầu, tiêu chí chất lượng và bằng chứng nghiệm thu.",report:"Tôi sẽ ghi nhận điểm đạt, lỗi và Agent cần sửa rồi báo CEO.",next:"CEO / Agent phụ trách"},
            content:{doing:"Tôi đang xây dựng giáo trình, bài học và nội dung đào tạo Excel.",report:"Tôi sẽ bàn giao nội dung và file thực hành cho Media Production.",next:"Media Production"},
            media:{doing:"Tôi đang thu voice, quay màn hình và sản xuất video bằng CapCut.",report:"Tôi sẽ bàn giao video, voice và tệp dự án để QA nghiệm thu.",next:"Quality Assurance"},
            social:{doing:"Tôi đang quản lý TikTok, Zalo, Email và kế hoạch truyền thông.",report:"Tôi sẽ bàn giao lịch đăng, nội dung phân phối và phản hồi.",next:"CEO"},
            technology:{doing:"Tôi đang quản trị, kiểm tra và nâng cấp website.",report:"Tôi sẽ bàn giao thay đổi kèm kết quả kiểm tra kỹ thuật.",next:"CEO / Quality Assurance"},
            customer:{doing:"Tôi đang xử lý đơn hàng, báo giá và theo dõi tiến độ dự án.",report:"Tôi sẽ cập nhật trạng thái khách hàng và dự án cho CEO.",next:"CEO"}
          };
          const brief=roleBrief[selectedRoom.id];
          const agentSpeech=assignedTask ? `Tôi đang phụ trách nhiệm vụ “${assignedTask.title}”. ${brief.doing} ${brief.report} Bước tiếp theo: ${brief.next}.` : `Tôi là ${selectedRoom.title}. Hiện tại tôi đang ở trạng thái ${activeTask ? "chờ Boss phân công" : "sẵn sàng nhận nhiệm vụ"}.`;
          const handoff = dispatches.find(item => item.from === selectedRoom.id);
          const signalState = activeTask ? (isCurrent ? "ĐANG THỰC HIỆN NHIỆM VỤ" : "ĐÃ NHẬN TÍN HIỆU · CHỜ ĐIỀU PHỐI") : "ĐANG CHỜ NHIỆM VỤ";
          const activity = isCurrent ? stage!.action : handoff ? "Đang di chuyển để bàn giao tài liệu" : activeTask ? "Đã nhận thông báo nhiệm vụ, chưa được Boss phân công" : "Không có nhiệm vụ đang hoạt động";
          const location = handoff ? "Đang di chuyển trên hành lang" : isCurrent ? stage!.place : "Tại workstation · đang chờ";
          const destination = handoff ? `Phòng ${departments.find(room => room.id === handoff.to)?.title ?? handoff.to}` : isCurrent ? stage!.next : "Chưa có điểm đến";
          return <div className="agent-control">
            <div className="agent-live-status"><span className="agent-live-dot"/><b>{signalState}</b><span className="agent-queue-count">{activeTask ? activeTask.mode.toUpperCase() : "IDLE"}</span></div>
            <section style={{margin:"14px 0",padding:"15px 16px",border:"1px solid rgba(110,220,205,.24)",borderRadius:14,background:"linear-gradient(135deg,rgba(24,68,72,.38),rgba(10,24,36,.72))"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginBottom:8}}><small style={{letterSpacing:1.4,color:"#83dcca",fontWeight:800}}>AGENT VOICE · BÁO CÁO CÔNG VIỆC</small><button onClick={()=>{if("speechSynthesis" in window){window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(agentSpeech);utterance.lang="vi-VN";utterance.rate=.96;window.speechSynthesis.speak(utterance);}}} style={{border:"1px solid rgba(131,220,202,.4)",borderRadius:20,padding:"7px 11px",background:"rgba(70,160,145,.16)",color:"#baf5e8",fontSize:10,fontWeight:800,cursor:"pointer"}}>▶ NGHE BÁO CÁO</button></div>
              <p style={{margin:0,lineHeight:1.65,color:"#e2efee"}}>{agentSpeech}</p>
              {assignedTask&&<small style={{display:"block",marginTop:9,color:"#91aaa9"}}>ĐANG XỬ LÝ: {assignedTask.title} · BƯỚC {assignedTask.progress+1}</small>}
            </section>
            <div className="agent-detail-grid">
              <section><small>BỘ NÃO · DỮ LIỆU ĐÃ NHẬN</small><b>{receivedInfo.length} bản ghi · {receivedInfo.filter((item)=>item.kind==="signal").length} tín hiệu · {receivedInfo.filter((item)=>item.kind==="checkpoint").length} checkpoint</b><p>{latestSignal ? `Gần nhất: ${latestSignal.taskTitle} · ${new Date(latestSignal.createdAt).toLocaleString("vi-VN")}` : "Chưa có dữ liệu từ Boss."}</p></section>
              <section><small>NỘI DUNG GẦN NHẤT</small><b>{latestSignal?.priority ? "ƯU TIÊN ĐỎ · XỬ LÝ TRƯỚC" : latestSignal?.taskTitle ?? "Chưa nhận tín hiệu"}</b><p>{latestSignal?.content ?? "Kho tri thức chưa có bản ghi."}</p></section>
              {latestCheckpoint && <section><small>CHECKPOINT ĐÃ LƯU</small><b>{latestCheckpoint.checkpoint?.stage ?? "Đã lưu trạng thái"}</b><p>{latestCheckpoint.content} File: {latestCheckpoint.checkpoint?.filePaths.length ? latestCheckpoint.checkpoint.filePaths.join(", ") : "Chưa có đường dẫn file từ runtime."}</p></section>}
              <section><small>TÍN HIỆU / NHIỆM VỤ ĐÃ NHẬN</small><b>{activeTask?.title ?? "Chưa nhận nhiệm vụ mới"}</b><p>{activeTask?.summary ?? "Agent đang ở trạng thái sẵn sàng."}</p></section>
              <section><small>ĐANG THỰC HIỆN</small><b>{isCurrent ? stage!.action : activity}</b><p>{activeTask ? `Tiến độ mô phỏng: ${Math.min(100, Math.round(activeTask.progress/6*100))}%` : "Chưa có công việc được giao."}</p></section>
              <section><small>VỊ TRÍ HIỆN TẠI</small><b>{location}</b></section>
              <section><small>ĐIỂM ĐẾN TIẾP THEO</small><b>{destination}</b></section>
            </div>
            <div className="agent-work-policy"><b>NGUYÊN TẮC DI CHUYỂN</b><p>Agent chỉ rời workstation khi được giao bàn giao tài liệu, nhận tài liệu cần sửa hoặc chuyển sang phòng liên quan. Khi không còn nhiệm vụ, Agent mới được về khu giải trí. Không tự ý bỏ dở nhiệm vụ đang làm.</p><small>{activeTask?.mode === "codex" ? "CODEX: trạng thái thực tế cần được xác nhận từ runtime; không dùng tiến độ giả lập." : activeTask ? "LOCAL SIMULATION · trạng thái minh họa theo từng giai đoạn." : "ĐANG Ở TRẠNG THÁI CHỜ."}</small></div>
          </div>;
        })()}
        {selected === "ceo" && <div className="boss-console">
          <div className="boss-identity"><span className="boss-core-icon">✦</span><div><b>AVP · BOSS AI</b><small>CEO / AI DIRECTOR · TRUNG TÂM CHỈ HUY</small></div><i className={codexThread ? "connected" : ""}>{codexThread ? "CODEX CONNECTED" : (isTauri() ? "DESKTOP · CHƯA KẾT NỐI" : "WEB · CHẾ ĐỘ MÔ PHỎNG")}</i></div>
          <div className="boss-command boss-task-composer"><label>TẠO NHIỆM VỤ MỚI <span className="boss-capacity-total">{activeTasks.length}/5 TASK · CODEX {codexActiveCount}/3</span></label><textarea value={taskDraft} onChange={e=>setTaskDraft(e.target.value)} placeholder="Mô tả mục tiêu, đầu ra mong muốn, dữ liệu đầu vào và yêu cầu cần Boss điều phối…"/><div className="boss-capacity-bars"><div><span>CODEX</span><b>{codexActiveCount}/3</b><i><em style={{width:`${Math.min(100,codexActiveCount/3*100)}%`}}/></i><small>{isTauri()?(codexThread?"Desktop · Codex đã kết nối":"Desktop · chưa kết nối Codex"):"Codex chỉ chạy trong ứng dụng Desktop"}</small></div></div><button className="task-start-button" onClick={()=>{if(!taskDraft.trim()){setTaskError("Hãy nhập yêu cầu trước khi bắt đầu.");return;}setTaskError("");setModePickerOpen(v=>!v);}}>{modePickerOpen?"THU GỌN LỰA CHỌN":"BẮT ĐẦU · CHỌN CHẾ ĐỘ ↗"}</button>{taskError&&<small className="boss-error">{taskError}</small>}</div><div className="boss-queue-preview"><div className="boss-section-title"><b>HÀNG ĐỢI NHIỆM VỤ</b><span>{activeTasks.length}/5 · CODEX {codexActiveCount}/3</span></div>{activeTasks.length===0?<div className="boss-empty">Chưa có nhiệm vụ. Hạn mức hàng đợi: tối đa 5 nhiệm vụ.</div>:activeTasks.map((task,index)=><article className={task.priority?"priority":""} key={task.id}><div><b>{index+1}. {task.title}</b><small>{task.mode.toUpperCase()} · {task.status==="running"?"ĐANG CHẠY":"ĐANG CHỜ"}</small></div><div style={{display:"flex",gap:8,marginTop:8}}>{!task.priority&&<button onClick={()=>prioritizeTask(task.id)}>↑ ƯU TIÊN</button>}<button onClick={()=>cancelTask(task.id)} style={{border:"1px solid rgba(255,105,105,.45)",color:"#ff9b9b",background:"rgba(130,35,42,.16)",borderRadius:8,padding:"6px 10px",fontWeight:800,cursor:"pointer"}}>✕ HUỶ</button></div></article>)}</div><div className="boss-history-link"><button onClick={()=>{setAdminSection("history");setCompact(true);setSelected(null);}}>XEM LỊCH SỬ HOÀN THÀNH HÔM NAY · {todayTasks.length} ↗</button></div>
          <div className="boss-summary"><div><small>AGENT</small><b>{(departments.length+3).toString().padStart(2, "0")}</b><span>Được khai báo trong hệ thống</span></div><div><small>ĐANG CHẠY</small><b>—</b><span>Chờ dữ liệu</span></div><div><small>CHỜ DUYỆT</small><b>—</b><span>Chưa đồng bộ</span></div></div>
          <div className="boss-report"><div className="boss-section-title"><b>BÁO CÁO ĐIỀU HÀNH</b><span>DAY / WEEK / MONTH</span></div><div className="boss-report-tabs"><button className={bossReportPeriod==="day"?"active":""} onClick={()=>setBossReportPeriod("day")}>NGÀY</button><button className={bossReportPeriod==="week"?"active":""} onClick={()=>setBossReportPeriod("week")}>TUẦN</button><button className={bossReportPeriod==="month"?"active":""} onClick={()=>setBossReportPeriod("month")}>THÁNG</button></div><div className="boss-report-grid"><article><small>CÔNG VIỆC</small><b>—</b></article><article><small>HOÀN THÀNH</small><b>—</b></article><article><small>ĐÚNG HẠN</small><b>—</b></article><article><small>CẦN CAN THIỆP</small><b>—</b></article></div><div className="boss-report-note">Báo cáo sẽ hiển thị khi có dữ liệu nhiệm vụ và kết quả thực tế từ các agent.</div></div>
          <div className="boss-inbox"><div className="boss-section-title"><b>KẾT QUẢ TRÌNH BOSS</b><span>INBOX</span></div><div className="boss-empty">Chưa có báo cáo nào được agent gửi về.</div><div className="boss-approval"><span>HÀNG ĐỢI DUYỆT</span><b>0</b><span>YÊU CẦU CẦN QUYẾT ĐỊNH</span></div></div>
        </div>}
        
        <div className="panel-divider" />
        <div className="panel-foot"><span className="foot-spark">✦</span> AVP AI OFFICE <small>· 3D OFFICE</small></div>
      </aside>
      <footer className="statusbar"><span><i /> {departments.length+3} AGENT ĐƯỢC KHAI BÁO</span><b /> <span>BOSS ĐIỀU PHỐI</span><b /> <span>{isTauri() ? (codexThread ? "DESKTOP · CODEX ĐÃ KẾT NỐI" : "DESKTOP · CODEX CHƯA KẾT NỐI") : "WEB · ĐIỀU KHIỂN DESKTOP"}</span><small>AVP · WORKSPACE</small></footer>
      </>}
      {compact && page === "office" && <section className="compact-dashboard" aria-label="Dashboard quản trị"><div className="compact-dashboard-heading"><span>AVP · OPERATIONS</span><strong>Dashboard văn phòng</strong><small>Không gian quản trị · Agent vẫn hoạt động nền</small></div><article><small>AGENT</small><b>{(departments.length+3).toString().padStart(2, "0")}</b><span>Được khai báo trong hệ thống</span></article><article><small>ĐIỀU PHỐI</small><b>01</b><span>BOSS trung tâm</span></article><article><small>KHU VỰC</small><b>06</b><span>Phòng chuyên môn</span></article><article><small>KẾT NỐI</small><b>{codexThread ? "ON" : "LOCAL"}</b><span>{codexThread ? "Codex đã kết nối" : "Chưa kết nối Codex"}</span></article></section>}
      {page !== "office" && <div className="avp-dialog-backdrop workspace-dialog-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setPage("office");}}><div className="avp-dialog workspace-dialog"><ReportsWorkspace page={page} /></div></div>}
      {cancelConfirmTaskId && <div className="avp-dialog-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setCancelConfirmTaskId(null);}}><section className="avp-dialog avp-confirm-dialog" role="dialog" aria-modal="true" aria-label="Xác nhận huỷ nhiệm vụ"><div><small>AVP · BOSS AI</small><h2>HUỶ NHIỆM VỤ?</h2><p>{tasks.find(task=>task.id===cancelConfirmTaskId)?.title}</p><span>Yêu cầu huỷ sẽ được ghi nhận trong hàng đợi.</span></div><button onClick={confirmCancelTask}>XÁC NHẬN HUỶ</button></section></div>}
      {modePickerOpen && <div className="avp-dialog-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setModePickerOpen(false);}}><section className="avp-dialog boss-mode-dialog" role="dialog" aria-modal="true" aria-label="Chọn chế độ"><div className="boss-inline-mode"><div className="boss-inline-mode-title"><b>CHỌN CHẾ ĐỘ</b><small>Web chỉ mô phỏng; Codex chạy cục bộ trong ứng dụng Desktop.</small></div><div className="boss-inline-mode-options"><button className={taskMode==="simulation"?"selected":""} onClick={()=>setTaskMode("simulation")}><b>SIMULATION</b><strong>GIẢ LẬP</strong><small>Minh họa quy trình, không gọi AI.</small></button><button className={taskMode==="codex"?"selected":""} onClick={()=>setTaskMode("codex")} disabled={!isTauri()}><b>CODEX</b><strong>DESKTOP</strong><small>{!isTauri()?"Chỉ dùng trong Desktop":codexThread?"Đã kết nối":"Chưa kết nối"}</small></button></div><div className="boss-inline-runtime-note">{taskMode==="simulation"?"Simulation không tạo kết quả AI thật.":!isTauri()?"Codex không điều khiển máy tính từ trình duyệt.":codexThread?"Codex chạy cục bộ trên Desktop.":"Desktop chưa kết nối Codex."}</div><button className="boss-inline-confirm" onClick={()=>void addBossTask()} disabled={activeTasks.length>=5||(taskMode==="codex"&&(!isTauri()||!codexThread||codexActiveCount>=3||codexBusy))}>{activeTasks.length>=5?"ĐÃ ĐẦY 5 NHIỆM VỤ":taskMode==="simulation"?"BẮT ĐẦU MÔ PHỎNG":!isTauri()?"CODEX CHỈ CÓ TRÊN DESKTOP":!codexThread?"CHỜ KẾT NỐI CODEX":codexActiveCount>=3?"CODEX ĐÃ ĐẦY 3 SLOT":"GỬI CODEX"}</button></div></section></div>}
      {computerStage === "screen" && computer !== null && <div className="avp-dialog-backdrop terminal-dialog-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setComputerStage("returning");}}><section className="terminal-screen" role="dialog" aria-modal="true" aria-label={`Màn hình máy tính ${computer+1}`}>
        <header className="terminal-top"><div className="terminal-brand"><b>AVP</b><span>AI OFFICE <small>COMMAND CENTER</small></span></div><div className="terminal-head-title">{["GIÁM SÁT & ĐIỀU PHỐI","KINH DOANH & NỘI DUNG","KIỂM ĐỊNH ĐẦU VÀO / ĐẦU RA"][computer]}</div><div className="terminal-head-right"><i/> SYSTEM ONLINE </div></header>
        <nav className="terminal-switch">{["01 · OPERATIONS","02 · BUSINESS","03 · QUALITY"].map((label,i)=><button key={label} className={computer===i?"selected":""} onClick={()=>{setComputer(i);setComputerStage("zooming");}}>{label}</button>)}</nav>
        {computer===0 && <div className="terminal-content">
          <div className="terminal-metrics">{[["ĐANG LÀM","6","var(--term-green)"],["NHIỆM VỤ HÔM NAY","4","var(--term-cyan)"],["HOÀN THÀNH","0","var(--term-green)"],["CÔNG CỤ","3","var(--term-white)"]].map(x=><article key={x[0]}><small>{x[0]}</small><strong style={{color:x[2]}}>{x[1]}</strong></article>)}</div>
          <div className="terminal-columns"><section className="terminal-panel"><h2>NHIỆM VỤ ĐANG XỬ LÝ</h2><div className="terminal-list">{[["Kiểm soát lại báo cáo","ĐANG LÀM","7s"],["Chuẩn bị báo cáo tuần","ĐANG LÀM","9s"],["Cập nhật quy định ATTT mới","ĐANG LÀM","11s"],["Điều phối: Soạn báo cáo tuần về an toàn thông tin","ĐANG LÀM","19s"],["Kiểm tra dữ liệu đầu vào","CHƯA LÀM","—"],["Tổng hợp kết quả các agent","CHỜ DUYỆT","—"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]}</span><b className={x[1]==="CHƯA LÀM"?"pending":x[1]==="CHỜ DUYỆT"?"review":""}>{x[1]}</b><time>{x[2]}</time></div>)}</div><h2 className="terminal-subhead">LỊCH SỬ LỖI / LÀM LẠI / CHỜ DUYỆT</h2><div className="terminal-list compact-list">{[["Video Excel 08 · Sai bước 2, đã giao làm lại","LÀM LẠI"],["Báo cáo tuần · Agent đã gửi lại lần 2","CHỜ DUYỆT"],["Dữ liệu KPI · Đã báo cáo CEO, chờ xác nhận","ĐÃ BÁO CÁO"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]}</span><b className="review">{x[1]}</b></div>)}</div></section>
          <section className="terminal-panel terminal-activity"><h2>HOẠT ĐỘNG TRỰC TIẾP</h2><div className="terminal-log">{[["02:59:02","Kiểm định ATTT","Bắt đầu kiểm tra đầu ra"],["02:59:02","Điều phối","Giao cho Content Agent: soạn báo cáo"],["02:59:00","Hồ sơ","Bắt đầu: tổng hợp tài liệu"],["02:58:59","Pháp lý ATTT","Kiểm tra quy định mới"],["02:58:58","Điều phối","Giao cho QC: rà soát dữ liệu"],["02:58:56","Điều phối","Đọc yêu cầu và phân rã nhiệm vụ"],["02:58:50","Chính","Giao cho Điều phối xử lý báo cáo"],["02:58:48","Chính","Đọc thư mục dữ liệu đầu vào"]].map((x,i)=><div key={i}><time>{x[0]}</time><b>[{x[1]}]</b><span> ▸ {x[2]}</span></div>)}</div><h2 className="terminal-subhead">AGENT ĐANG HOẠT ĐỘNG</h2><div className="terminal-agent-strip">{[{ label: "CEO / AI Director", active: Boolean(codexThread) }, ...departments.map((agent) => ({ label: agent.title, active: false }))].map((agent) => <span key={agent.label}><i className={agent.active ? "active" : ""}/>{agent.label}</span>)}</div></section></div>
        </div>}
        {computer===1 && <div className="terminal-content"><div className="terminal-metrics">{[["CÔNG VIỆC","18","var(--term-cyan)"],["EMAIL PHẢN HỒI","7","var(--term-green)"],["TIN NHẮN ZALO","12","var(--term-cyan)"],["VIDEO CHỜ ĐĂNG","2","var(--term-white)"]].map(x=><article key={x[0]}><small>{x[0]}</small><strong style={{color:x[2]}}>{x[1]}</strong></article>)}</div><div className="terminal-columns"><section className="terminal-panel"><h2>PHẢN HỒI KHÁCH HÀNG</h2>{[["EMAIL","Khách hỏi về khóa học Excel","Đã soạn phản hồi · chờ duyệt"],["ZALO","Tin nhắn hỏi lịch học","Đã phân loại · cần phản hồi"],["EMAIL","Hỗ trợ file thực hành","Đã phản hồi · chờ xác nhận"],["ZALO","Khách hỏi video Power Query","Đã chuyển Content Agent"]].map(x=><div className="terminal-message" key={x[1]}><b>{x[0]}</b><span>{x[1]}<small>{x[2]}</small></span></div>)}</section><section className="terminal-panel"><h2>KẾ HOẠCH NỘI DUNG EXCEL</h2><article className="terminal-content-card"><small>VIDEO 09 · DỰ KIẾN</small><h3>Power Query: Tự động làm sạch dữ liệu lỗi</h3><p>Kênh: TikTok Anh Văn Phòng · YouTube</p><p>Nhận diện lỗi, chuẩn hóa kiểu dữ liệu, xử lý ô trống và kiểm tra kết quả.</p><b>CHỜ DUYỆT KỊCH BẢN</b></article><article className="terminal-content-card"><small>VIDEO 10 · BACKLOG</small><h3>Gộp nhiều file Excel tự động</h3><p>YouTube · TikTok bản rút gọn</p><b>ĐANG LÊN Ý TƯỞNG</b></article></section></div></div>}
        {computer===2 && <div className="terminal-content"><div className="terminal-metrics">{[["ĐẦU VÀO","6","var(--term-cyan)"],["ĐÃ KIỂM TRA","4","var(--term-green)"],["CẦN SỬA","1","var(--term-red)"],["ĐẦU RA ĐẠT","3","var(--term-white)"]].map(x=><article key={x[0]}><small>{x[0]}</small><strong style={{color:x[2]}}>{x[1]}</strong></article>)}</div><div className="terminal-columns"><section className="terminal-panel"><h2>KIỂM TRA ĐẦU VÀO</h2>{[["Yêu cầu video Excel","Đủ mục tiêu · thiếu thời lượng","ĐANG KIỂM TRA"],["Dữ liệu KPI tuần","Đủ cột · kiểu dữ liệu hợp lệ","ĐẠT"],["Phản hồi khách hàng","Thiếu mã hội thoại","CẦN BỔ SUNG"],["Nguồn nghiên cứu","Đã đối chiếu nguồn","ĐẠT"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]}<small>{x[1]}</small></span><b>{x[2]}</b></div>)}</section><section className="terminal-panel"><h2>KẾT QUẢ TỪ CÁC AGENT</h2>{[["Research Agent","Báo cáo nguồn và trích dẫn","ĐẠT"],["Content Agent","Kịch bản video bản nháp","CHỜ DUYỆT"],["Media Agent","Video preview 00:42","CẦN SỬA"],["Social Agent","Lịch đăng dự kiến","CHỜ DUYỆT"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]}<small>{x[1]}</small></span><b>{x[2]}</b></div>)}</section></div><section className="terminal-panel terminal-final-check"><h2>ĐỐI CHIẾU YÊU CẦU VÀ KẾT QUẢ ĐẦU RA</h2>{[["Đúng nội dung","Yêu cầu 5 ý chính","Kết quả 5/5","ĐẠT"],["Độ chính xác","Có nguồn đối chiếu","4 nguồn demo","ĐẠT"],["Định dạng bàn giao","Video + mô tả","Thiếu mô tả","CHƯA ĐẠT"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]} · {x[1]} · {x[2]}</span><b>{x[3]}</b></div>)}</section></div>}
        <footer className="terminal-footer">AVP AI OFFICE · WORKSTATION 0{computer+1} <span>DEMO DATA · CHƯA KẾT NỐI NGUỒN THỰC</span></footer>
      </section></div>}
      {codexError && <div className="connection-error">{codexError}</div>}
      {isTauri() && page === "office" && codexThread && <div className="connection-event"><input aria-label="Prompt Codex" value={testPrompt} onChange={(event) => setTestPrompt(event.target.value)} /><button onClick={sendTestPrompt}>Gửi thử</button><small>{lastCodexEvent || "Thread đã mở · chưa gửi lượt làm việc"}</small></div>}
    </main>
  );
}
