import { useEffect, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import OfficeScene, { CLEANING_ZONE_COUNT, departments, type AreaId, type CleaningEvent, type CleaningJob, type NavigationEvent, type RoomId } from "./office/OfficeScene";
import ReportsWorkspace from "./ReportsWorkspace";
import PhoneControl from "./PhoneControl";

type TaskMode = "simulation" | "local" | "codex";
type TaskStatus = "queued" | "running" | "cancel_requested" | "waiting_capacity" | "completed" | "failed" | "cancelled" | "interrupted";
type BrainRecord = { id:string; taskId:string; taskTitle:string; content:string; kind:"signal"|"checkpoint"; priority:boolean; createdAt:string; checkpoint?:{progress:number;stage:string;nextStep:string;filePaths:string[];notes:string} };
type AgentBrain = Record<RoomId, BrainRecord[]>;
type BossTask = { id:string; title:string; prompt:string; mode:TaskMode; status:TaskStatus; priority:boolean; createdAt:string; completedAt?:string; progress:number; summary:string; bossAnalysis?:string; selectedAgents?:string[]; workflowPlan?:string; capacityReason?:string };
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
const CLEANING_ORDER:RoomId[]=["research","content","media","customer","technology","social"];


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
  const [runtimeConfirm, setRuntimeConfirm] = useState<"doan" | "tuan" | "normal" | "codex" | null>(null);
  const [runtimeActionBusy, setRuntimeActionBusy] = useState(false);
  const [runtimeActionMessage, setRuntimeActionMessage] = useState("");
  const [codexBusy, setCodexBusy] = useState(false);
  const [codexTurnActive,setCodexTurnActive]=useState(false);
  const [codexError, setCodexError] = useState("");
  const [lastCodexEvent, setLastCodexEvent] = useState("");
  const [page, setPage] = useState<"office" | "reports" | "knowledge">("office");
  const [phoneControlOpen, setPhoneControlOpen] = useState(false);
  const [remotePairCode, setRemotePairCode] = useState<string | null>(null);
  const [remotePendingPair, setRemotePendingPair] = useState<{requestId:string;clientName:string}|null>(null);
  const [compact, setCompact] = useState(false);
  const [adminSection, setAdminSection] = useState<"training" | "agents" | "workflow" | "tasks" | "reports" | "knowledge" | "settings" | "history" | null>(null);
  const [taskMode, setTaskMode] = useState<TaskMode>("local");
  const [taskDraft, setTaskDraft] = useState("");
  const [taskError, setTaskError] = useState("");
  const [codexSendingTaskId, setCodexSendingTaskId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<BossTask[]>(() => {
    if (isTauri()) return [];
    try { return JSON.parse(window.localStorage.getItem("avp-boss-tasks-v1") || "[]") as BossTask[]; } catch { return []; }
  });
  const [taskStoreReady, setTaskStoreReady] = useState(() => !isTauri());
  const taskPersistenceQueue = useRef<Promise<void>>(Promise.resolve());
  const lastPersistedTasks = useRef<string | null>(null);
  const pendingTaskCreate = useRef<{key:string;fingerprint:string}|null>(null);
  const [simulationEnabled, setSimulationEnabled] = useState(() => tasks.some(task=>task.mode==="simulation"&&(task.status==="queued"||task.status==="running")));
  const [simulationStep] = useState(0);
  const simulationStages = [
    { agent: "BOSS", action: "Tiếp nhận yêu cầu và phân rã mục tiêu", task: "Đang phân tích yêu cầu và chuẩn bị điều phối." },
    { agent: "RESEARCH", action: "Thu thập và xác minh thông tin", task: "Research đang nghiên cứu và xác minh dữ liệu đầu vào." },
    { agent: "PLANNER", action: "Lập kế hoạch và chia đầu việc", task: "Planner đang xây dựng kế hoạch thực hiện." },
    { agent: "CONTENT", action: "Thực hiện công việc tại phòng ban", task: "Agent chuyên môn đang xử lý nhiệm vụ tại workstation." },
    { agent: "QC", action: "Kiểm tra chất lượng đầu ra", task: "QC đang rà soát kết quả và tiêu chuẩn bàn giao." },
    { agent: "BOSS", action: "Tổng hợp kết quả và phản hồi", task: "Boss đang tổng hợp kết quả mô phỏng." }
  ];
  const [simulationLogs, setSimulationLogs] = useState<{time:string;agent:string;action:string}[]>([]);
  useEffect(() => {
    if (!isTauri() || adminSection !== "settings") return;
    let cancelled = false;
    const refreshPairingRequest = async () => {
      try {
        const pending = await invoke<{requestId:string;clientName:string} | null>("remote_pairing_pending");
        if (!cancelled) setRemotePendingPair(pending);
      } catch (error) {
        if (!cancelled) setTaskError("Không đọc được trạng thái ghép đôi: " + String(error));
      }
    };
    void refreshPairingRequest();
    const timer = window.setInterval(() => void refreshPairingRequest(), 2000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [adminSection]);

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    const loadDesktopTasks = async () => {
      try {
        let stored = await invoke<BossTask[]>("desktop_tasks_load");
        if (stored.length === 0) {
          let legacy: BossTask[] = [];
          try {
            legacy = JSON.parse(window.localStorage.getItem("avp-boss-tasks-v1") || "[]") as BossTask[];
          } catch {
            throw new Error("Dữ liệu task cũ trong localStorage không đọc được; dữ liệu chưa bị xóa.");
          }
          if (legacy.length > 0) {
            stored = await invoke<BossTask[]>("desktop_tasks_import_legacy", { tasks: legacy });
          }
        }
        // Native Task Store owns crash recovery and persists it before exposing this snapshot.
        lastPersistedTasks.current = JSON.stringify(stored);
        if (cancelled) return;
        setTasks(stored);
        setSimulationEnabled(stored.some(task => task.mode === "simulation" && (task.status === "queued" || task.status === "running")));
        setTaskStoreReady(true);
      } catch (error) {
        if (!cancelled) {
          setTaskError("Không nạp được Task Store Desktop. Đã khóa thao tác tạo task để tránh ghi đè dữ liệu: " + String(error));
        }
      }
    };
    void loadDesktopTasks();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (!taskStoreReady) return;
    if (!isTauri()) {
      window.localStorage.setItem("avp-boss-tasks-v1", JSON.stringify(tasks));
      return;
    }
    const serialized = JSON.stringify(tasks);
    if (lastPersistedTasks.current === serialized) return;
    const previous = lastPersistedTasks.current ? JSON.parse(lastPersistedTasks.current) as BossTask[] : [];
    const previousById = new Map(previous.map(task => [task.id, task]));
    taskPersistenceQueue.current = taskPersistenceQueue.current
      .catch(() => undefined)
      .then(async () => {
        const orderedTasks = [...tasks].sort((left, right) => Number(left.priority) - Number(right.priority));
        for (const task of orderedTasks) {
          const old = previousById.get(task.id);
          if (!old) {
            // New Desktop tasks are created only through the explicit native intent command.
            continue;
          } else if (JSON.stringify(old) !== JSON.stringify(task) && task.mode === "simulation") {
            const patch: Record<string, unknown> = { taskId: task.id };
            if (old.status !== task.status) patch.status = task.status;
            if (old.progress !== task.progress) patch.progress = task.progress;
            if (old.summary !== task.summary) patch.summary = task.summary;
            if (old.bossAnalysis !== task.bossAnalysis) patch.bossAnalysis = task.bossAnalysis;
            if (JSON.stringify(old.selectedAgents) !== JSON.stringify(task.selectedAgents)) patch.selectedAgents = task.selectedAgents;
            if (old.workflowPlan !== task.workflowPlan) patch.workflowPlan = task.workflowPlan;
            if (old.completedAt !== task.completedAt) patch.completedAt = task.completedAt;
            if (Object.keys(patch).length > 1) {
              await invoke<number>("desktop_tasks_patch_simulation", patch);
            }
          }
        }
        const authoritative = await invoke<BossTask[]>("desktop_tasks_load");
        lastPersistedTasks.current = JSON.stringify(authoritative);
        setTasks(current => JSON.stringify(current) === serialized ? authoritative : current);
      })
      .catch((error) => {
        setTaskError("Native Task Service từ chối thay đổi: " + String(error));
      });
  }, [tasks, taskStoreReady]);
  useEffect(() => { window.localStorage.setItem("avp-agent-brain-v1", JSON.stringify(agentBrain)); }, [agentBrain]);
  const activeTasks=tasks.filter((task)=>task.status==="queued"||task.status==="running"||task.status==="cancel_requested").sort((x,y)=>Number(y.priority)-Number(x.priority)||x.createdAt.localeCompare(y.createdAt));
  const waitingCapacityTasks=tasks.filter((task)=>task.status==="waiting_capacity").sort((x,y)=>x.createdAt.localeCompare(y.createdAt));
  const normalPoolCount=activeTasks.filter(task=>task.mode==="local").length;
  const codexPoolCount=activeTasks.filter(task=>task.mode==="codex").length;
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
      "2. Đánh giá mức độ liên quan của từng Agent trong sáu phòng: Research & Intelligence (nghiên cứu, nguồn, kiểm chứng); Planner & Content (chiến lược, cấu trúc, nội dung); Production Studio (thiết kế, hình ảnh, video, sản xuất); Client Desk (khách hàng, hội thoại, hỗ trợ); Quality Control (đối chiếu yêu cầu, lỗi, tiêu chuẩn); Channel Operator (kênh, lịch đăng, phân phối, đo lường). Chỉ chọn Agent thật sự cần thiết và nêu lý do chọn/loại.",
      "3. Lập danh sách công việc có thứ tự phụ thuộc, đầu ra cụ thể và tiêu chí bàn giao cho từng Agent. Công việc phụ thuộc phải tuần tự; không giả vờ chạy song song.",
      "4. Boss là đầu mối duy nhất giao việc, nhận bàn giao, xử lý xung đột và tổng hợp. Agent không tự ý nhận lệnh mới khi đang có việc chưa hoàn tất.",
      "5. QC kiểm tra đầu ra so với yêu cầu và bằng chứng. Nếu không đạt, chỉ rõ lỗi và giao đúng Agent sửa; tối đa hai vòng sửa trước khi báo Boss quyết định.",
      "6. Phân biệt rõ việc đã thực thi, việc mới lập kế hoạch và việc chỉ là đề xuất. Không tuyên bố Agent độc lập đã chạy nếu thực tế chỉ có một phiên Codex xử lý.",
      "7. Trả kết quả theo cấu trúc: PHÂN TÍCH YÊU CẦU; AGENT ĐƯỢC CHỌN + LÝ DO; AGENT KHÔNG CẦN + LÝ DO; THỨ TỰ CÔNG VIỆC / PHỤ THUỘC; THỰC THI VÀ BẰNG CHỨNG; QC; KẾT QUẢ BÀN GIAO; VIỆC CÒN CHỜ CHỦ NHÂN.",
      "Bạn đang nhận nhiệm vụ qua Boss. Codex và các Agent cài trên máy là runtime thực thi; chỉ báo cáo công việc đã thực hiện khi có bằng chứng từ runtime. Không tự nhận đã thực hiện thao tác bên ngoài nếu chưa thực hiện và xác minh.",
      "NHIỆM VỤ DO BOSS GIAO:",
      head.prompt
    ].join("\n\n");
    void invoke("codex_send_prompt",{prompt:codexPrompt,taskId:head.id}).then(async ()=>{
      const authoritative = await invoke<BossTask[]>("desktop_tasks_load");
      lastPersistedTasks.current = JSON.stringify(authoritative);
      setTasks(authoritative);
      setLastCodexEvent("Codex đã nhận nhiệm vụ: "+head.title);
    }).catch(async (error)=>{
      setCodexTurnActive(false);
      try {
        const authoritative = await invoke<BossTask[]>("desktop_tasks_load");
        lastPersistedTasks.current = JSON.stringify(authoritative);
        setTasks(authoritative);
      } catch { /* Keep the last known snapshot visible. */ }
      setTaskError(String(error));
    }).finally(()=>{setCodexSendingTaskId(null);setCodexBusy(false);});
  },[activeTasks[0]?.id,activeTasks[0]?.status,codexThread,codexSendingTaskId,codexTurnActive,workstationReadyTaskId]);

  const todayTasks=tasks.filter((task)=>(task.status==="completed"||task.status==="cancelled"||task.status==="failed"||task.status==="interrupted")&&localDayKey(task.completedAt??task.createdAt)===localDayKey(new Date().toISOString())).sort((x,y)=>(y.completedAt||y.createdAt).localeCompare(x.completedAt||x.createdAt));
  const addBossTask = async () => {
    if(isTauri() && !taskStoreReady) { setTaskError("Task Store Desktop chưa sẵn sàng. Không thể nhận nhiệm vụ lúc này."); return; }
    if(taskMode==="codex" && !isTauri()) { setTaskError("Codex chỉ khả dụng trong ứng dụng Desktop."); return; }
    if(taskMode==="local") { setTaskError("NORMAL · ChatGPT đăng nhập chưa có adapter runtime được xác minh. Nhiệm vụ chưa được đưa vào hàng đợi để tránh giả vờ đã nhận việc."); return; }
    const prompt=taskDraft.trim();
    if(!prompt){setTaskError("Hãy nhập yêu cầu trước khi bắt đầu.");return;}
    if(!isTauri() && activeTasks.length>=5){setTaskError("Bản Web mô phỏng giới hạn 5 nhiệm vụ cục bộ; Desktop dùng hai pool riêng và danh sách chờ do native service quản lý.");return;}
    let selectedAgents: RoomId[] | undefined;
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
      const allAgents:RoomId[]=["research","content","media","customer","technology","social"];
      selectedAgents = relevant.length ? [...relevant] : [allAgents[Math.floor(Math.random()*allAgents.length)]];
      if ((relevant.includes("content") || relevant.includes("media")) && !selectedAgents.includes("technology")) selectedAgents.push("technology");
    }
    let task:BossTask={
      id:isTauri()?"":`task-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,
      title:taskTitleFromPrompt(prompt),
      prompt,
      mode:taskMode,
      status:"queued",
      priority:false,
      createdAt:isTauri()?"":new Date().toISOString(),
      progress:0,
      summary:taskSummaryFromPrompt(prompt),
      ...(selectedAgents ? {selectedAgents} : {})
    };
    if(isTauri()){
      const fingerprint=JSON.stringify([task.mode,task.prompt]);
      if(!pendingTaskCreate.current || pendingTaskCreate.current.fingerprint!==fingerprint){
        pendingTaskCreate.current={key:crypto.randomUUID(),fingerprint};
      }
      const idempotencyKey=pendingTaskCreate.current.key;
      try {
        try {
          task=await invoke<BossTask>("desktop_tasks_create",{
            idempotencyKey,
            title:task.title,
            prompt:task.prompt,
            mode:task.mode,
            summary:task.summary,
            selectedAgents:task.selectedAgents??null
          });
        } catch(createError) {
          const recovered=await invoke<BossTask[]>("desktop_tasks_load");
          const existing=recovered.find(item=>(item as BossTask & {idempotencyKey?:string}).idempotencyKey===idempotencyKey);
          if(!existing) throw createError;
          task=existing;
        }
        const authoritative=await invoke<BossTask[]>("desktop_tasks_load");
        lastPersistedTasks.current=JSON.stringify(authoritative);
        setTasks(authoritative);
        pendingTaskCreate.current=null;
      } catch(error) {
        setTaskError("Native Task Store không tạo được nhiệm vụ: "+String(error));
        return;
      }
    } else {
      setTasks(current=>[...current,task]);
    }
    setWorkstationReadyTaskId(null);
    setPendingCleaningStart(false);
    setCleaningJob(null);
    setBroadcastKey(Date.now());
    const receivedAt = new Date().toISOString();
    setAgentBrain((brain) => Object.fromEntries(departments.map((room) => [room.id, [...(brain[room.id] ?? []), { id:`signal-${task.id}-${room.id}`, taskId:task.id, taskTitle:task.title, content:`BOSS BROADCAST · THÔNG BÁO NHIỆM VỤ; CHỈ AGENT ĐƯỢC PHÂN CÔNG MỚI BẮT ĐẦU XỬ LÝ.\n${task.prompt}`, kind:"signal" as const, priority:false, createdAt:receivedAt }].slice(-100)])) as AgentBrain);
    setTaskDraft("");setTaskError("");setSelected(null);
    if(taskMode==="simulation") setSimulationEnabled(true);
    if(taskMode==="codex" && (!isTauri()||!codexThread)) setTaskError("Đã lưu vào hàng đợi. Kết nối Codex trong ứng dụng desktop để Boss gửi lần lượt.");
  };
  const cancelTask = async (id:string) => {
    const target=tasks.find(task=>task.id===id);
    if(!target || ["completed","failed","cancelled","interrupted"].includes(target.status)) return;
    if(target.status!=="cancel_requested" && !window.confirm(`Bạn có chắc muốn huỷ nhiệm vụ “${target.title}” không?`)) return;
    if(isTauri()) {
      try {
        const authoritative=await invoke<BossTask[]>("desktop_tasks_cancel",{taskId:id});
        lastPersistedTasks.current=JSON.stringify(authoritative);
        setTasks(authoritative);
      } catch(error) {
        try {
          const authoritative=await invoke<BossTask[]>("desktop_tasks_load");
          lastPersistedTasks.current=JSON.stringify(authoritative);
          setTasks(authoritative);
        } catch { /* Keep the last known snapshot if refresh also fails. */ }
        setTaskError("Yêu cầu hủy chưa được xác nhận bởi Codex: "+String(error));
        return;
      }
    } else {
      setTasks(current=>current.map(task=>task.id===id?{...task,status:"cancelled"}:task));
    }
    setSimulationJobs(current=>current.filter(job=>job.taskId!==id));
    setWorkstationReadyTaskId((current)=>current===id?null:current);
    setBroadcastKey(Date.now());
    setSimulationLogs(current=>[...current,{time:new Date().toLocaleTimeString("vi-VN",{hour12:false}),agent:"BOSS",action:`Đã gửi yêu cầu hủy nhiệm vụ “${target.title}”`}].slice(-30));
  };
  const prioritizeTask = async (id:string) => {
    const target = tasks.find((task) => task.id === id);
    if (!target) return;
    const running = tasks.find((task) => task.status === "running" && task.id !== id);
    const now = new Date().toISOString();
    if (running) {
      const checkpoint = { progress:running.progress, stage:["Tiếp nhận và phân tích","Nghiên cứu đầu vào","Lập kế hoạch","Thực hiện chuyên môn","Kiểm tra chất lượng","Tổng hợp kết quả"][Math.min(5,running.progress)] ?? "Đang xử lý", nextStep:"Tiếp tục từ tiến độ đã lưu sau khi nhiệm vụ ưu tiên hoàn tất.", filePaths:[] as string[], notes:"Chưa nhận được đường dẫn file từ runtime." };
      setAgentBrain((brain) => Object.fromEntries(departments.map((room) => [room.id,[...(brain[room.id]??[]),{id:`checkpoint-${running.id}-${room.id}-${now}`,taskId:running.id,taskTitle:running.title,content:`Tạm dừng có checkpoint. Tiến độ ${running.progress}/6; ${checkpoint.stage}; tiếp theo: ${checkpoint.nextStep}`,kind:"checkpoint" as const,priority:true,createdAt:now,checkpoint}].slice(-100)])) as AgentBrain);
    }
    if(isTauri()) {
      try {
        const authoritative=await invoke<BossTask[]>("desktop_tasks_prioritize",{taskId:id});
        lastPersistedTasks.current=JSON.stringify(authoritative);
        setTasks(authoritative);
      } catch(error) {
        setTaskError("Native Task Store không chấp nhận ưu tiên: "+String(error));
        return;
      }
    } else {
      setTasks((current)=>current.map((task)=>task.id===id?{...task,priority:true,status:task.status==="running"?"running":"queued"}:task.priority?{...task,priority:false}:task));
    }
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
          void invoke<BossTask[]>("desktop_tasks_load").then(authoritative => {
            lastPersistedTasks.current = JSON.stringify(authoritative);
            setTasks(authoritative);
          });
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
        void invoke<BossTask[]>("desktop_tasks_load").then(authoritative => {
          lastPersistedTasks.current = JSON.stringify(authoritative);
          setTasks(authoritative);
        });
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
    try { await invoke("codex_send_prompt", { prompt: testPrompt, taskId: null }); }
    catch (error) { setCodexTurnActive(false);setCodexError(String(error)); }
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
          const localPending=activeTasks.find(task=>task.status==="queued"&&task.mode==="local");
          if(localPending)setLastCodexEvent("Workstation đã sẵn sàng. Local runtime chưa được triển khai; nhiệm vụ giữ trạng thái chờ và không giả lập chạy lệnh.");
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
        computerFocus={computerStage==="zooming"||computerStage==="screen"?computer:null}
        onComputerFocusComplete={()=>setComputerStage(stage=>stage==="zooming"?"screen":stage)}
        onComputerReturnComplete={()=>{setComputer(null);setComputerStage(null);}}
        broadcastKey={broadcastKey}
      />
      <button className={`office-menu-button ${compact ? "menu-open" : ""}`} onClick={() => { setCompact((value) => !value); setSelected(null); setPage("office"); }} aria-pressed={compact} aria-label={compact ? "Đóng menu, trở về văn phòng" : "Mở menu văn phòng"}><span className="menu-button-icon">{compact ? "×" : "☰"}</span><span>{compact ? "ĐÓNG MENU" : "MENU"}</span></button>
      <header className="topbar">
        <div className="brand"><span className="brand-icon">AVP</span><div><small>ANH VĂN PHÒNG</small><strong>AI OFFICE</strong></div></div>
        {!isTauri() && <button className="remote-open-button" onClick={() => setPhoneControlOpen(true)}>ĐIỀU KHIỂN TỪ XA ↗</button>}
        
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
            ["settings","⚙","Cài đặt","SETTINGS"],
            ["history","◷","Lịch sử hôm nay","HISTORY"]
          ] as const).map(([id,icon,label,tag])=><button key={id} className={adminSection===id?"active":""} onClick={()=>setAdminSection((current)=>current===id?null:id)} aria-label={label} aria-pressed={adminSection===id}><span className="admin-nav-icon">{icon}</span><span className="admin-nav-label">{label}</span><small>{tag}</small></button>)}
        </nav>
        {adminSection && <section className="admin-sidebar-content">
          <header className="admin-content-header"><div><small>AVP · CONTROL CENTER</small><h2>{{training:"ĐÀO TẠO AGENT",agents:"DANH SÁCH AGENT",workflow:"ĐIỀU PHỐI QUY TRÌNH",tasks:"QUẢN LÝ NHIỆM VỤ",reports:"BÁO CÁO",knowledge:"KHO TRI THỨC",settings:"CÀI ĐẶT HỆ THỐNG",history:"LỊCH SỬ NHIỆM VỤ HÔM NAY"}[adminSection]}</h2></div><button onClick={()=>setAdminSection(null)} aria-label="Đóng bảng điều khiển">×</button></header>
          {adminSection==="training" && <div className="admin-content-body"><p className="admin-section-intro">Quản lý năng lực và quy tắc làm việc của từng Agent.</p><article className="admin-feature-card"><b>THƯ VIỆN KỸ NĂNG</b><span>Kiến thức · SOP · Quy trình chuyên môn</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article><article className="admin-feature-card"><b>ĐÁNH GIÁ NĂNG LỰC</b><span>Bài kiểm tra · Kết quả · Lịch sử đào tạo</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article><article className="admin-feature-card"><b>QUY TẮC VÀ PHẠM VI</b><span>Vai trò · Quyền hạn · Tiêu chuẩn đầu ra</span><small>KHUNG GIAO DIỆN · CHƯA KẾT NỐI</small></article></div>}
          {adminSection==="agents" && <div className="admin-content-body"><p className="admin-section-intro">Hồ sơ và phân công chuyên môn của các đơn vị trong văn phòng.</p><div className="admin-agent-list"><article><i className={codexThread?"online":""}/><div><b>CEO / AI Director</b><span>Điều phối trung tâm</span></div><small>{codexThread?"CONNECTED":"LOCAL"}</small></article>{departments.map(agent=><article key={agent.id}><i className={agent.locked?"locked":""}/><div><b>{agent.title}</b><span>{agent.locked?"Phòng dự trữ":"Agent · Phòng ban"}</span></div><small>{agent.locked?"LOCKED":"READY"}</small></article>)}</div></div>}
          {adminSection==="workflow" && <div className="admin-content-body"><p className="admin-section-intro">Luồng xử lý mục tiêu dự kiến của AVP AI Office.</p><div className="admin-flow-list">{[["01","BOSS","Tiếp nhận và phân rã yêu cầu"],["02","RESEARCH","Nghiên cứu và xác minh"],["03","PLANNER","Lập kế hoạch và phân công"],["04","SPECIALISTS","Thực hiện tại phòng ban"],["05","QC","Kiểm tra và trả lỗi nếu cần"],["06","BOSS","Tổng hợp và trình kết quả"]].map(([n,name,desc])=><article key={n}><b>{n}</b><div><strong>{name}</strong><span>{desc}</span></div></article>)}</div><small className="admin-not-live">SƠ ĐỒ ĐỊNH HƯỚNG · CHƯA PHẢI WORKFLOW ĐANG CHẠY</small></div>}
          {adminSection==="tasks" && <div className="admin-content-body"><p className="admin-section-intro">Pool tiếp nhận: Normal {normalPoolCount}/5 · Codex {codexPoolCount}/3. Slot thực thi phụ thuộc runtime; nhiệm vụ quá tải nằm trong danh sách chờ.</p>{activeTasks.length===0?<div className="admin-empty-state"><span>▤</span><b>Chưa có nhiệm vụ trong hàng đợi</b><small>Mở bàn Boss để tạo nhiệm vụ mới.</small></div>:<div className="boss-task-list">{activeTasks.map((task,index)=><article className={task.priority?"priority":""} key={task.id}><div className="boss-task-top"><b>{String(index+1).padStart(2,"0")} · {task.title}</b><span>{task.status==="cancel_requested"?"ĐANG YÊU CẦU HỦY":task.status==="running"?"ĐANG CHẠY":"ĐANG CHỜ"}</span></div><p>{task.summary}</p><small>{task.mode.toUpperCase()} · {new Date(task.createdAt).toLocaleTimeString("vi-VN",{hour12:false})}</small>{task.selectedAgents && task.selectedAgents.length>0 && <small>AGENT ĐƯỢC CHỌN: {task.selectedAgents.join(" · ")}</small>}{task.workflowPlan&&<p>{task.workflowPlan}</p>}{task.bossAnalysis&&<details className="boss-analysis-details"><summary>XEM PHÂN TÍCH VÀ BÀN GIAO CỦA BOSS</summary><pre>{task.bossAnalysis}</pre></details>}<div style={{display:"flex",gap:8,marginTop:8}}>{!task.priority&&<button onClick={()=>prioritizeTask(task.id)}>↑ ƯU TIÊN</button>}<button onClick={()=>cancelTask(task.id)} style={{border:"1px solid rgba(255,105,105,.45)",color:"#ff9b9b",background:"rgba(130,35,42,.16)",borderRadius:8,padding:"6px 10px",fontWeight:800,cursor:"pointer"}}>✕ HUỶ</button></div></article>)}</div>}{waitingCapacityTasks.length>0&&<section className="boss-task-list"><h3>CHỜ SLOT · {waitingCapacityTasks.length}</h3>{waitingCapacityTasks.map(task=><article key={task.id}><div className="boss-task-top"><b>{task.title}</b><span>CHỜ CAPACITY</span></div><p>{task.summary}</p><small>{task.mode.toUpperCase()} · {task.capacityReason??"Pool đang đầy"}</small><button onClick={()=>cancelTask(task.id)}>HUỶ YÊU CẦU</button></article>)}</section>}</div>}          {adminSection==="reports" && <div className="admin-content-body"><p className="admin-section-intro">Tổng hợp hiệu suất và chất lượng hoạt động của Agent.</p><div className="admin-metric-grid"><article><small>TỔNG AGENT</small><b>{departments.length}</b></article><article><small>CODEX</small><b>{codexThread?"ON":"LOCAL"}</b></article><article><small>NHIỆM VỤ</small><b>—</b></article><article><small>HOÀN THÀNH</small><b>—</b></article></div><small className="admin-not-live">CHƯA CÓ DỮ LIỆU HIỆU SUẤT THỰC TẾ</small></div>}
          {adminSection==="knowledge" && <div className="admin-content-body"><p className="admin-section-intro">Thư viện tri thức cục bộ sẽ được nối với các Agent cài trên máy thông qua Codex runtime.</p><div className="admin-empty-state"><span>◇</span><b>CHƯA KẾT NỐI THƯ VIỆN LOCAL</b><small>Hiện tại văn phòng chỉ chạy mô phỏng giao diện. Việc đọc tài liệu và sử dụng kỹ năng do các Agent local đảm nhiệm khi được kết nối.</small></div></div>}
          {adminSection==="history" && <div className="admin-content-body"><p className="admin-section-intro">Lịch sử nhiệm vụ trong ngày hôm nay · {todayTasks.length} bản ghi.</p>{todayTasks.length===0?<div className="admin-empty-state"><span>◷</span><b>Chưa có bản ghi nhiệm vụ hôm nay</b><small>Kết quả hoàn thành sẽ được lưu tại đây trên thiết bị này.</small></div>:<div className="boss-task-list">{todayTasks.map((task)=><article key={task.id}><div className="boss-task-top"><b>{task.title}</b><span>{task.status==="cancelled"?"ĐÃ HUỶ":task.status==="failed"?"THẤT BẠI":task.status==="interrupted"?"GIÁN ĐOẠN":"HOÀN THÀNH"}</span></div><p>{task.summary}</p><small>{task.mode.toUpperCase()} · {new Date(task.completedAt??task.createdAt).toLocaleTimeString("vi-VN",{hour12:false})}</small></article>)}</div>}</div>}{adminSection==="settings" && <div className="admin-content-body runtime-center">
          <p className="admin-section-intro">Hai máy hoạt động đồng thời. Mỗi runtime có máy chủ mặc định và máy tiếp quản riêng.</p>
          <section className="runtime-lane-card">
            <div className="runtime-lane-heading"><div><b>NORMAL · CHATGPT ĐĂNG NHẬP</b><small>Không dùng OpenAI API key hoặc API billing</small></div><span className="runtime-state">{isTauri()?"KIỂM TRA TẠI DESKTOP":"DESKTOP REQUIRED"}</span></div>
            <div className="runtime-machine-pair"><div><b>DOÃN · PC 1</b><strong>MÁY CHÍNH</strong><small>ASUS K45VD</small></div><span>→</span><div><b>TUẤN · PC 2</b><strong>DỰ PHÒNG</strong><small>Lenovo 20Q1S3RK00</small></div></div>
            <button className="runtime-connect-button" onClick={()=>setRuntimeConfirm("normal")}>KẾT NỐI NORMAL</button>
          </section>
          <section className="runtime-lane-card">
            <div className="runtime-lane-heading"><div><b>CODEX · APP SERVER</b><small>Phiên Codex đăng nhập cục bộ</small></div><span className="runtime-state">{codexThread?"LOCAL SESSION":"CHƯA XÁC MINH"}</span></div>
            <div className="runtime-machine-pair"><div><b>TUẤN · PC 2</b><strong>MÁY CHÍNH</strong><small>Lenovo 20Q1S3RK00</small></div><span>→</span><div><b>DOÃN · PC 1</b><strong>DỰ PHÒNG</strong><small>ASUS K45VD</small></div></div>
            <button className="runtime-connect-button" onClick={()=>setRuntimeConfirm("codex")}>KẾT NỐI CODEX</button>
          </section>
          <section className="runtime-machines">
            <b>TRẠNG THÁI MÁY</b>
            <div><span>DOÃN · PC 1</span><small>{isTauri()?"Máy đang mở ứng dụng này · chưa xác minh heartbeat":"Chưa có heartbeat từ Desktop"}</small></div>
            <div><span>TUẤN · PC 2</span><small>Chưa có heartbeat xác thực từ máy còn lại</small></div>
          </section>
          {runtimeActionMessage&&<p className="runtime-action-message" role="status">{runtimeActionMessage}</p>}
          {runtimeConfirm&&<div className="runtime-confirm-backdrop" role="presentation">
            <section className="runtime-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="runtime-confirm-title">
              <span className="runtime-dialog-kicker">AVP · XÁC NHẬN KẾT NỐI</span>
              <h3 id="runtime-confirm-title">{runtimeConfirm==="normal"?"Kết nối NORMAL · ChatGPT": "Kết nối CODEX"}</h3>
              <p>{runtimeConfirm==="normal"?"NORMAL sẽ dùng tài khoản ChatGPT đã đăng nhập trên Doãn; Tuấn là máy tiếp quản khi Doãn mất kết nối. Không sử dụng API key.":"CODEX ưu tiên Tuấn; Doãn chỉ tiếp quản khi Tuấn mất kết nối và runtime trên Doãn đã sẵn sàng."}</p>
              <p className="runtime-dialog-warning">Xác nhận này chưa tự chứng minh máy kia đang online. Chỉ trạng thái heartbeat và kiểm tra runtime thực tế mới được phép đánh dấu kết nối thành công.</p>
              <div className="runtime-dialog-actions">
                <button onClick={()=>setRuntimeConfirm(null)} disabled={runtimeActionBusy}>QUAY LẠI</button>
                <button className="runtime-connect-button" disabled={runtimeActionBusy} onClick={async()=>{
                  setRuntimeActionBusy(true);setRuntimeActionMessage("");
                  try{
                    if(runtimeConfirm==="codex"){
                      if(!isTauri())throw new Error("Mở AVP Desktop trên máy cần kết nối Codex.");
                      const thread=await invoke<string>("codex_connect");
                      setCodexThread(thread);
                      setRuntimeActionMessage("Codex đã khởi tạo phiên cục bộ trên máy đang chạy AVP Desktop. Máy còn lại và failover chưa được xác minh.");
                    }else{
                      throw new Error("NORMAL sign-in adapter chưa được triển khai. AVP không được phép giả lập đăng nhập, đọc cookie trình duyệt hoặc chuyển sang API key.");
                    }
                  }catch(error){setRuntimeActionMessage(String(error));}
                  finally{setRuntimeActionBusy(false);setRuntimeConfirm(null);}
                }}>{runtimeActionBusy?"ĐANG KẾT NỐI…":"XÁC NHẬN"}</button>
              </div>
            </section>
          </div>}
          {isTauri()&&<section className="admin-feature-card" style={{display:"grid",gap:10,marginTop:14}}>
            <b>GHÉP ĐÔI MÁY CÒN LẠI</b>
            <span>Mã dùng một lần; máy nhận chỉ được cấp phiên sau khi xác nhận tại Desktop.</span>
            {remotePairCode&&<strong style={{fontSize:30,letterSpacing:8,fontVariantNumeric:"tabular-nums"}}>{remotePairCode}</strong>}
            <button onClick={async()=>{try{const code=await invoke<string>("remote_pairing_create_code");setRemotePairCode(code);setRemotePendingPair(null);setTaskError("");}catch(error){setTaskError("Không tạo được mã ghép đôi: "+String(error));}}}>TẠO MÃ GHÉP ĐÔI</button>
            {remotePendingPair?<div style={{display:"grid",gap:8,padding:12,border:"1px solid rgba(90,190,220,.3)",borderRadius:10}}><b>YÊU CẦU ĐANG CHỜ XÁC NHẬN</b><span>{remotePendingPair.clientName}</span><small>Request: {remotePendingPair.requestId}</small><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button onClick={async()=>{try{await invoke("remote_pairing_approve",{requestId:remotePendingPair.requestId});setRemotePendingPair(null);setRemotePairCode(null);setTaskError("");}catch(error){setTaskError("Không phê duyệt được thiết bị: "+String(error));}}}>CHẤP THUẬN</button><button onClick={async()=>{try{await invoke("remote_pairing_deny",{requestId:remotePendingPair.requestId});setRemotePendingPair(null);}catch(error){setTaskError("Không từ chối được yêu cầu: "+String(error));}}}>TỪ CHỐI</button></div></div>:<small>Chưa có yêu cầu ghép đôi.</small>}
            <button onClick={async()=>{try{await invoke("remote_access_revoke_all");setRemotePendingPair(null);setRemotePairCode(null);setTaskError("");}catch(error){setTaskError("Không thu hồi được phiên: "+String(error));}}}>THU HỒI TẤT CẢ PHIÊN</button>
          </section>}
        </div>}
        <footer className="admin-content-footer">AVP AI OFFICE <span>ADMIN WORKSPACE</span></footer>
        </section>}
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
          <div className="terminal-section-label"><i/> TRẠNG THÁI AGENT <span>{departments.length.toString().padStart(2,"0")} UNITS</span></div>
          <div className="live-agent-list">{departments.map((agent)=> {
            const active=dispatches.some(item=>item.from===agent.id);
            return <div className="live-agent-row" key={agent.id}><i className={active?"busy":""}/><b>{agent.title}</b><span>{active?"ĐANG BÀN GIAO":"CHỜ NHIỆM VỤ"}</span></div>;
          })}</div>
        </section>
        <footer className="live-operations-footer"><span>● {simulationEnabled?"SIMULATION RUNNING":"LOCAL SIMULATION READY"}</span><span>{simulationEnabled?"DEMO EVENTS":"EVENT STREAM"}</span></footer>
      </aside>}
      {page === "office" && <><div className="view-caption"><span className="caption-orbit">◌</span><div><strong>{selected ? "ĐANG XEM KHU VỰC" : "TOÀN CẢNH VĂN PHÒNG"}</strong><small>Kéo để xoay · Lăn chuột để thu phóng</small></div></div>
      <div className="workflow-path"><small>LUỒNG CÔNG VIỆC</small><span className="signal-led" /><b>BOSS</b><i /> <b>RESEARCH</b><i /> <b>PLANNER</b><i /> <b>STUDIO</b><i /> <b>QC</b><i /> <b>CHANNEL</b></div>
      <aside className={`detail-panel ${selected ? "detail-open" : ""}`} onWheel={e=>{if(e.ctrlKey)e.preventDefault()}}>
        <div className="panel-handle" />
        <div className="detail-eyebrow">{selected === "ceo" ? "TRUNG TÂM ĐIỀU PHỐI" : selected === "lounge" ? "KHU VỰC CHUNG" : selectedRoom?.locked ? "PHÒNG DỰ TRỮ" : selectedRoom ? "PHÒNG BAN" : "CEO DESK"}</div>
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
            { room:"research", name:"Research", action:"Tiếp nhận tín hiệu, nghiên cứu và xác minh đầu vào", place:"Đang làm việc tại workstation Research", next:"Chuyển kết quả cho Planner / Content" },
            { room:"content", name:"Planner & Content", action:"Lập kế hoạch và xử lý nội dung", place:"Đang làm việc trực tiếp tại văn phòng", next:"Chuyển bản nháp sang Production Studio" },
            { room:"media", name:"Production Studio", action:"Sản xuất và hoàn thiện tài liệu", place:"Đang làm việc tại workstation Production", next:"Gửi sản phẩm sang Quality Control" },
            { room:"technology", name:"Quality Control", action:"Kiểm tra lỗi và đối chiếu tiêu chuẩn", place:"Đang kiểm tra tại phòng QC", next:"Nếu có lỗi: trả về phòng phụ trách để chỉnh sửa" },
            { room:"social", name:"Channel Operator", action:"Chuẩn bị bàn giao / triển khai đầu ra", place:"Đang xử lý tại workstation Channel", next:"Bàn giao kết quả cho Boss" },
            { room:"customer", name:"Client Desk", action:"Tổng hợp phản hồi và xác nhận bàn giao", place:"Đang làm việc tại Client Desk", next:"Trở về vị trí hoặc khu giải trí khi rảnh" }
          ];
          const stage = stageIndex > 0 ? stages[stageIndex-1] : null;
          const isCurrent = stage?.room === selectedRoom.id;
          const assignedJob = simulationJobs.find(job=>job.agent===selectedRoom.id);
          const assignedTask = assignedJob ? tasks.find(task=>task.id===assignedJob.taskId) : undefined;
          const roleBrief:Record<RoomId,{doing:string;report:string;next:string}> = {
            research:{doing:"Tôi đang đọc yêu cầu, xác định thông tin cần tìm và đối chiếu dữ liệu đầu vào.",report:"Tôi sẽ bàn giao các phát hiện và nguồn tham khảo cho bộ phận kế hoạch.",next:"Planner & Content"},
            content:{doing:"Tôi đang phân rã mục tiêu thành dàn ý, thông điệp và nội dung cần sản xuất.",report:"Bản kế hoạch và nội dung sẽ được chuyển sang Production Studio.",next:"Production Studio"},
            media:{doing:"Tôi đang chuẩn bị cấu trúc hình ảnh, video và các thành phần sản xuất theo yêu cầu.",report:"Sản phẩm sau khi hoàn thiện sẽ được chuyển sang Quality Control.",next:"Quality Control"},
            customer:{doing:"Tôi đang phân loại yêu cầu và chuẩn bị phản hồi hoặc thông tin hỗ trợ phù hợp.",report:"Tôi sẽ tổng hợp phản hồi và chuyển lại Boss.",next:"Boss"},
            technology:{doing:"Tôi đang kiểm tra tính nhất quán, lỗi và mức độ đáp ứng tiêu chí nghiệm thu.",report:"Tôi sẽ ghi nhận điểm đạt, điểm cần sửa và trả kết quả kiểm tra.",next:"Boss / bộ phận cần chỉnh sửa"},
            social:{doing:"Tôi đang chuẩn bị phương án phân phối, kênh đăng và lịch triển khai đầu ra.",report:"Tôi sẽ bàn giao kế hoạch triển khai và trạng thái kênh cho Boss.",next:"Boss"}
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
          <div className="boss-identity"><span className="boss-core-icon">✦</span><div><b>AVP · BOSS AI</b><small>CEO / AI DIRECTOR · TRUNG TÂM CHỈ HUY</small></div><i className={codexThread ? "connected" : ""}>{codexThread ? "CONNECTED" : "LOCAL DEMO"}</i></div>
          <div className="boss-command boss-task-composer"><label>TẠO NHIỆM VỤ MỚI · {activeTasks.length}/5 ĐANG CHỜ / XỬ LÝ</label><textarea value={taskDraft} onChange={e=>setTaskDraft(e.target.value)} placeholder="Mô tả mục tiêu, đầu ra mong muốn, dữ liệu đầu vào và yêu cầu cần Boss điều phối…"/><div className="task-mode-picker"><button className={taskMode==="simulation"?"active":""} onClick={()=>setTaskMode("simulation")}>GIẢ LẬP</button><button className={taskMode==="local"?"active":""} onClick={()=>setTaskMode("local")}>NORMAL · CHATGPT</button>{isTauri() && <button className={taskMode==="codex"?"active":""} onClick={()=>setTaskMode("codex")}>CODEX</button>}</div><button className="task-start-button" onClick={addBossTask} disabled={activeTasks.length>=5||codexBusy||(isTauri()&&!taskStoreReady)}>{codexBusy?"ĐANG GỬI…":"BẮT ĐẦU NHIỆM VỤ ↗"}</button><small>{taskMode==="simulation"?"Giả lập vòng đời nhiệm vụ và cập nhật nhật ký hoạt động.":taskMode==="local"?"Gửi yêu cầu qua NORMAL · ChatGPT đăng nhập trên máy Doãn; Tuấn tiếp quản khi Doãn mất kết nối.":"Gửi prompt tới phiên Codex đang kết nối trong ứng dụng desktop."}</small>{taskError&&<small className="boss-error">{taskError}</small>}</div><div className="boss-queue-preview"><div className="boss-section-title"><b>HÀNG ĐỢI NHIỆM VỤ</b><span>N {normalPoolCount}/5 · C {codexPoolCount}/3</span></div>{activeTasks.length===0?<div className="boss-empty">Chưa có nhiệm vụ trong hàng đợi thực thi.</div>:activeTasks.map((task,index)=><article className={task.priority?"priority":""} key={task.id}><div><b>{index+1}. {task.title}</b><small>{task.mode.toUpperCase()} · {task.status==="cancel_requested"?"ĐANG YÊU CẦU HỦY":task.status==="running"?"ĐANG CHẠY":"ĐANG CHỜ"}</small></div><div style={{display:"flex",gap:8,marginTop:8}}>{!task.priority&&<button onClick={()=>prioritizeTask(task.id)}>↑ ƯU TIÊN</button>}<button onClick={()=>cancelTask(task.id)} style={{border:"1px solid rgba(255,105,105,.45)",color:"#ff9b9b",background:"rgba(130,35,42,.16)",borderRadius:8,padding:"6px 10px",fontWeight:800,cursor:"pointer"}}>✕ HUỶ</button></div></article>)}</div><div className="boss-history-link"><button onClick={()=>{setAdminSection("history");setCompact(true);setSelected(null);}}>XEM LỊCH SỬ HOÀN THÀNH HÔM NAY · {todayTasks.length} ↗</button></div>
          <div className="boss-summary"><div><small>AGENT</small><b>{departments.length.toString().padStart(2, "0")}</b><span>Được khai báo trong hệ thống</span></div><div><small>ĐANG CHẠY</small><b>—</b><span>Chờ dữ liệu</span></div><div><small>CHỜ DUYỆT</small><b>—</b><span>Chưa đồng bộ</span></div></div>
          <div className="boss-report"><div className="boss-section-title"><b>BÁO CÁO ĐIỀU HÀNH</b><span>DAY / WEEK / MONTH</span></div><div className="boss-report-tabs"><button className={bossReportPeriod==="day"?"active":""} onClick={()=>setBossReportPeriod("day")}>NGÀY</button><button className={bossReportPeriod==="week"?"active":""} onClick={()=>setBossReportPeriod("week")}>TUẦN</button><button className={bossReportPeriod==="month"?"active":""} onClick={()=>setBossReportPeriod("month")}>THÁNG</button></div><div className="boss-report-grid"><article><small>CÔNG VIỆC</small><b>—</b></article><article><small>HOÀN THÀNH</small><b>—</b></article><article><small>ĐÚNG HẠN</small><b>—</b></article><article><small>CẦN CAN THIỆP</small><b>—</b></article></div><div className="boss-report-note">Báo cáo sẽ hiển thị khi có dữ liệu nhiệm vụ và kết quả thực tế từ các agent.</div></div>
          <div className="boss-inbox"><div className="boss-section-title"><b>KẾT QUẢ TRÌNH BOSS</b><span>INBOX</span></div><div className="boss-empty">Chưa có báo cáo nào được agent gửi về.</div><div className="boss-approval"><span>HÀNG ĐỢI DUYỆT</span><b>0</b><span>YÊU CẦU CẦN QUYẾT ĐỊNH</span></div></div>
        </div>}
        {selected === "lounge" && <div className="lounge-list"><span>🎱 Bàn bi-a</span><span>🥊 Góc boxing</span><p>Robot rảnh có thể ghé sảnh theo lối hành lang.</p></div>}
        <div className="panel-divider" />
        <div className="panel-foot"><span className="foot-spark">✦</span> AVP AI OFFICE <small>· 3D OFFICE</small></div>
      </aside>
      <footer className="statusbar"><span><i /> {departments.length} AGENT ĐƯỢC KHAI BÁO</span><b /> <span>BOSS ĐIỀU PHỐI</span><b /> <span>{isTauri() ? "DESKTOP · CODEX SẴN SÀNG" : "WEB · CODEX ĐÃ KHÓA"}</span><small>AVP · WORKSPACE</small></footer>
      </>}
      {compact && page === "office" && <section className="compact-dashboard" aria-label="Dashboard quản trị"><div className="compact-dashboard-heading"><span>AVP · OPERATIONS</span><strong>Dashboard văn phòng</strong><small>Không gian quản trị · Agent vẫn hoạt động nền</small></div><article><small>AGENT</small><b>{departments.length.toString().padStart(2, "0")}</b><span>Được khai báo trong hệ thống</span></article><article><small>ĐIỀU PHỐI</small><b>01</b><span>BOSS trung tâm</span></article><article><small>KHU VỰC</small><b>06</b><span>Phòng ban</span></article><article><small>KẾT NỐI</small><b>{codexThread ? "ON" : "LOCAL"}</b><span>{codexThread ? "Codex đã kết nối" : "Chưa kết nối Codex"}</span></article></section>}
      {page !== "office" && <ReportsWorkspace page={page} />}
      {computerStage === "screen" && computer !== null && <section className="terminal-screen" role="dialog" aria-modal="true" aria-label={`Màn hình máy tính ${computer+1}`}>
        <header className="terminal-top"><div className="terminal-brand"><b>AVP</b><span>AI OFFICE <small>COMMAND CENTER</small></span></div><div className="terminal-head-title">{["GIÁM SÁT & ĐIỀU PHỐI","KINH DOANH & NỘI DUNG","KIỂM ĐỊNH ĐẦU VÀO / ĐẦU RA"][computer]}</div><div className="terminal-head-right"><i/> SYSTEM ONLINE <button onClick={()=>setComputerStage("returning")} aria-label="Thu màn hình và quay lại buồng lái">↙ THU MÀN HÌNH</button></div></header>
        <nav className="terminal-switch">{["01 · OPERATIONS","02 · BUSINESS","03 · QUALITY"].map((label,i)=><button key={label} className={computer===i?"selected":""} onClick={()=>{setComputer(i);setComputerStage("zooming");}}>{label}</button>)}</nav>
        {computer===0 && <div className="terminal-content">
          <div className="terminal-metrics">{[["ĐANG LÀM","6","var(--term-green)"],["NHIỆM VỤ HÔM NAY","4","var(--term-cyan)"],["HOÀN THÀNH","0","var(--term-green)"],["CÔNG CỤ","3","var(--term-white)"]].map(x=><article key={x[0]}><small>{x[0]}</small><strong style={{color:x[2]}}>{x[1]}</strong></article>)}</div>
          <div className="terminal-columns"><section className="terminal-panel"><h2>NHIỆM VỤ ĐANG XỬ LÝ</h2><div className="terminal-list">{[["Kiểm soát lại báo cáo","ĐANG LÀM","7s"],["Chuẩn bị báo cáo tuần","ĐANG LÀM","9s"],["Cập nhật quy định ATTT mới","ĐANG LÀM","11s"],["Điều phối: Soạn báo cáo tuần về an toàn thông tin","ĐANG LÀM","19s"],["Kiểm tra dữ liệu đầu vào","CHƯA LÀM","—"],["Tổng hợp kết quả các agent","CHỜ DUYỆT","—"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]}</span><b className={x[1]==="CHƯA LÀM"?"pending":x[1]==="CHỜ DUYỆT"?"review":""}>{x[1]}</b><time>{x[2]}</time></div>)}</div><h2 className="terminal-subhead">LỊCH SỬ LỖI / LÀM LẠI / CHỜ DUYỆT</h2><div className="terminal-list compact-list">{[["Video Excel 08 · Sai bước 2, đã giao làm lại","LÀM LẠI"],["Báo cáo tuần · Agent đã gửi lại lần 2","CHỜ DUYỆT"],["Dữ liệu KPI · Đã báo cáo CEO, chờ xác nhận","ĐÃ BÁO CÁO"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]}</span><b className="review">{x[1]}</b></div>)}</div></section>
          <section className="terminal-panel terminal-activity"><h2>HOẠT ĐỘNG TRỰC TIẾP</h2><div className="terminal-log">{[["02:59:02","Kiểm định ATTT","Bắt đầu kiểm tra đầu ra"],["02:59:02","Điều phối","Giao cho Content Agent: soạn báo cáo"],["02:59:00","Hồ sơ","Bắt đầu: tổng hợp tài liệu"],["02:58:59","Pháp lý ATTT","Kiểm tra quy định mới"],["02:58:58","Điều phối","Giao cho QC: rà soát dữ liệu"],["02:58:56","Điều phối","Đọc yêu cầu và phân rã nhiệm vụ"],["02:58:50","Chính","Giao cho Điều phối xử lý báo cáo"],["02:58:48","Chính","Đọc thư mục dữ liệu đầu vào"]].map((x,i)=><div key={i}><time>{x[0]}</time><b>[{x[1]}]</b><span> ▸ {x[2]}</span></div>)}</div><h2 className="terminal-subhead">AGENT ĐANG HOẠT ĐỘNG</h2><div className="terminal-agent-strip">{[{ label: "CEO / AI Director", active: Boolean(codexThread) }, ...departments.map((agent) => ({ label: agent.title, active: false }))].map((agent) => <span key={agent.label}><i className={agent.active ? "active" : ""}/>{agent.label}</span>)}</div></section></div>
        </div>}
        {computer===1 && <div className="terminal-content"><div className="terminal-metrics">{[["CÔNG VIỆC","18","var(--term-cyan)"],["EMAIL PHẢN HỒI","7","var(--term-green)"],["TIN NHẮN ZALO","12","var(--term-cyan)"],["VIDEO CHỜ ĐĂNG","2","var(--term-white)"]].map(x=><article key={x[0]}><small>{x[0]}</small><strong style={{color:x[2]}}>{x[1]}</strong></article>)}</div><div className="terminal-columns"><section className="terminal-panel"><h2>PHẢN HỒI KHÁCH HÀNG</h2>{[["EMAIL","Khách hỏi về khóa học Excel","Đã soạn phản hồi · chờ duyệt"],["ZALO","Tin nhắn hỏi lịch học","Đã phân loại · cần phản hồi"],["EMAIL","Hỗ trợ file thực hành","Đã phản hồi · chờ xác nhận"],["ZALO","Khách hỏi video Power Query","Đã chuyển Content Agent"]].map(x=><div className="terminal-message" key={x[1]}><b>{x[0]}</b><span>{x[1]}<small>{x[2]}</small></span></div>)}</section><section className="terminal-panel"><h2>KẾ HOẠCH NỘI DUNG EXCEL</h2><article className="terminal-content-card"><small>VIDEO 09 · DỰ KIẾN</small><h3>Power Query: Tự động làm sạch dữ liệu lỗi</h3><p>Kênh: TikTok Anh Văn Phòng · YouTube</p><p>Nhận diện lỗi, chuẩn hóa kiểu dữ liệu, xử lý ô trống và kiểm tra kết quả.</p><b>CHỜ DUYỆT KỊCH BẢN</b></article><article className="terminal-content-card"><small>VIDEO 10 · BACKLOG</small><h3>Gộp nhiều file Excel tự động</h3><p>YouTube · TikTok bản rút gọn</p><b>ĐANG LÊN Ý TƯỞNG</b></article></section></div></div>}
        {computer===2 && <div className="terminal-content"><div className="terminal-metrics">{[["ĐẦU VÀO","6","var(--term-cyan)"],["ĐÃ KIỂM TRA","4","var(--term-green)"],["CẦN SỬA","1","var(--term-red)"],["ĐẦU RA ĐẠT","3","var(--term-white)"]].map(x=><article key={x[0]}><small>{x[0]}</small><strong style={{color:x[2]}}>{x[1]}</strong></article>)}</div><div className="terminal-columns"><section className="terminal-panel"><h2>KIỂM TRA ĐẦU VÀO</h2>{[["Yêu cầu video Excel","Đủ mục tiêu · thiếu thời lượng","ĐANG KIỂM TRA"],["Dữ liệu KPI tuần","Đủ cột · kiểu dữ liệu hợp lệ","ĐẠT"],["Phản hồi khách hàng","Thiếu mã hội thoại","CẦN BỔ SUNG"],["Nguồn nghiên cứu","Đã đối chiếu nguồn","ĐẠT"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]}<small>{x[1]}</small></span><b>{x[2]}</b></div>)}</section><section className="terminal-panel"><h2>KẾT QUẢ TỪ CÁC AGENT</h2>{[["Research Agent","Báo cáo nguồn và trích dẫn","ĐẠT"],["Content Agent","Kịch bản video bản nháp","CHỜ DUYỆT"],["Media Agent","Video preview 00:42","CẦN SỬA"],["Social Agent","Lịch đăng dự kiến","CHỜ DUYỆT"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]}<small>{x[1]}</small></span><b>{x[2]}</b></div>)}</section></div><section className="terminal-panel terminal-final-check"><h2>ĐỐI CHIẾU YÊU CẦU VÀ KẾT QUẢ ĐẦU RA</h2>{[["Đúng nội dung","Yêu cầu 5 ý chính","Kết quả 5/5","ĐẠT"],["Độ chính xác","Có nguồn đối chiếu","4 nguồn demo","ĐẠT"],["Định dạng bàn giao","Video + mô tả","Thiếu mô tả","CHƯA ĐẠT"]].map(x=><div className="terminal-task" key={x[0]}><span>{x[0]} · {x[1]} · {x[2]}</span><b>{x[3]}</b></div>)}</section></div>}
        <footer className="terminal-footer">AVP AI OFFICE · WORKSTATION 0{computer+1} <span>DEMO DATA · CHƯA KẾT NỐI NGUỒN THỰC</span></footer>
      </section>}
      {phoneControlOpen && <PhoneControl onClose={() => setPhoneControlOpen(false)} />}
      {codexError && <div className="connection-error">{codexError}</div>}
      {isTauri() && page === "office" && codexThread && <div className="connection-event"><input aria-label="Prompt Codex" value={testPrompt} onChange={(event) => setTestPrompt(event.target.value)} /><button onClick={sendTestPrompt}>Gửi thử</button><small>{lastCodexEvent || "Thread đã mở · chưa gửi lượt làm việc"}</small></div>}
    </main>
  );
}
