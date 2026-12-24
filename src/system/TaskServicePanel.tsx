import { useCallback, useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { AGENT_DEFINITIONS } from "../agents/agentCatalog";

type Priority = "normal" | "high";
type Decision = "accept" | "reject" | "request_revision";
type Task = {
  id: string;
  description: string;
  title?: string | null;
  plan_id?: string | null;
  plan_title?: string | null;
  plan_summary?: string | null;
  plan_step?: number | null;
  plan_total?: number | null;
  requiredCapability?: "text_only" | "local_files" | "code_workspace" | "windows_gui" | null;
  blocked_reason?: string | null;
  agent_id: string;
  routing_reason?: string | null;
  execution_output?: string | null;
  priority: Priority;
  runtime_preference: "auto" | "open_ai_api" | "codex_local" | "simulation";
  created_order: number;
  revision: number;
  requires_gui: boolean;
  status: string;
  attempts: { id: string; runtime: string; status: string; error_message?: string | null }[];
};
type CodexStatus = {
  installed: boolean;
  authenticated: boolean;
  workspaceReady: boolean;
  version: string | null;
  workspacePath: string;
  error: string | null;
};
type AgentPlanPreview = {
  title: string;
  summary: string;
  tasks: {
    title: string;
    description: string;
    agent_id: string;
    reason: string;
    requiredCapability: "text_only" | "local_files" | "code_workspace" | "windows_gui";
  }[];
};
type TaskEvent = {
  task_id: string;
  task_revision: number;
  sequence: number;
  kind: { type: string; [key: string]: unknown };
};
const STATUS: Record<string, string> = {
  queued: "ĐANG CHỜ",
  running: "ĐANG CHẠY",
  awaiting_review: "CHỜ OWNER DUYỆT",
  accepted: "ĐÃ CHẤP NHẬN",
  rejected: "BỊ TỪ CHỐI",
  revision_requested: "YÊU CẦU LÀM LẠI",
  cancelled: "ĐÃ HỦY",
  failed: "THẤT BẠI",
};

export default function TaskServicePanel() {
  const desktop = isTauri();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<TaskEvent[]>([]);
  const [selected, setSelected] = useState("");
  const [description, setDescription] = useState("");
  const [revisionFeedback, setRevisionFeedback] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [runtimePreference, setRuntimePreference] = useState<Task["runtime_preference"]>("open_ai_api");
  const [requiresGui, setRequiresGui] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [codexStatus, setCodexStatus] = useState<CodexStatus | null>(null);

  const refresh = useCallback(async (taskId = selected) => {
    if (!desktop) return;
    const rows = await invoke<Task[]>("list_tasks");
    setTasks(rows);
    const nextId = taskId && rows.some((task) => task.id === taskId) ? taskId : rows[0]?.id ?? "";
    setSelected(nextId);
    setEvents(nextId ? await invoke<TaskEvent[]>("list_task_events", { taskId: nextId }) : []);
  }, [desktop, selected]);

  useEffect(() => {
    if (!desktop) return;
    void refresh().catch((reason) => setError(String(reason)));
  }, [desktop, refresh]);

  useEffect(() => {
    if (!desktop) return;
    let active = true;
    const refreshCodexStatus = () => {
      void invoke<CodexStatus>("get_codex_connection_status")
        .then((status) => {
          if (active) setCodexStatus(status);
        })
        .catch(() => {
          if (active) setCodexStatus(null);
        });
    };
    refreshCodexStatus();
    const timer = window.setInterval(refreshCodexStatus, 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [desktop]);

  const run = async (operation: () => Promise<unknown>, success: string, taskId = selected): Promise<boolean> => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await operation();
      const resultTaskId = typeof result === "object" && result !== null && "id" in result
        ? String((result as { id: unknown }).id)
        : taskId;
      await refresh(resultTaskId);
      setNotice(success);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!description.trim()) return;
    const created = await run(
      () => invoke<Task>("create_ceo_plan", {
        description,
        priority,
        runtimePreference,
      }),
      "CEO đã phân tích bằng OpenAI, lưu kế hoạch vào SQLite và chuyển sang CHỜ OWNER DUYỆT.",
      "",
    );
    if (created) setDescription("");
  };

  const choose = async (taskId: string) => {
    setSelected(taskId);
    setError("");
    try {
      setEvents(await invoke<TaskEvent[]>("list_task_events", { taskId }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  const hasPendingExecution = tasks.some((task) => task.status === "queued" || task.status === "running");
  useEffect(() => {
    if (!desktop || !hasPendingExecution) return;
    const timer = window.setInterval(() => {
      void refresh().catch((reason) => setError(String(reason)));
    }, 2500);
    return () => window.clearInterval(timer);
  }, [desktop, hasPendingExecution, refresh]);

  if (!desktop) {
    return <section className="task-service-panel"><h3>TASK SERVICE · PC2</h3><p>Task trên Desktop đọc từ SQLite cục bộ PC2. Website dùng Browser Test Mode/localStorage riêng; dữ liệu này không đồng bộ với SQLite PC2 hoặc GitHub.</p></section>;
  }

  const current = tasks.find((task) => task.id === selected);
  const currentPlan = (() => {
    if (!current || current.agent_id !== "ceo" || !current.execution_output) return null;
    try {
      const parsed = JSON.parse(current.execution_output) as AgentPlanPreview;
      return parsed && typeof parsed.title === "string" && Array.isArray(parsed.tasks) ? parsed : null;
    } catch {
      return null;
    }
  })();
  return (
    <section className="task-service-panel">
      <header className="task-service-heading">
        <div><small>CORE-OWNED DATABASE · SQLITE</small><h3>QUẢN LÝ NHIỆM VỤ</h3></div>
        <button type="button" onClick={() => void refresh().catch((reason) => setError(String(reason)))} disabled={busy}>LÀM MỚI</button>
      </header>
      <form className="task-create-form" onSubmit={(event) => void create(event)}>
        <label>MÔ TẢ NHIỆM VỤ</label>
        <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={20000} placeholder="Nhập yêu cầu giao cho CEO..." required />
        <div className="task-create-controls">
          <div className="task-routing-note"><b>OWNER → CEO AI DIRECTOR</b><small>CEO gọi OpenAI Structured Outputs để phân tích, chia 1–5 đầu việc và gán Agent chuyên trách. Kế hoạch phải được Owner duyệt trước khi tạo task con.</small></div>
          <label>RUNTIME
            <select value={runtimePreference} onChange={(event) => { const next = event.target.value as Task["runtime_preference"]; setRuntimePreference(next); if (next === "open_ai_api") setRequiresGui(false); }}>
              <option value="open_ai_api">OpenAI API · Worker text-only</option>
              <option value="auto">Auto · chưa có chính sách chọn runtime</option>
              <option value="codex_local" disabled>Codex Local · chưa triển khai</option>
              <option value="simulation">Simulation / Test · không gọi AI</option>
            </select>
          </label>
          <label>ƯU TIÊN
            <select value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
              <option value="normal">Bình thường</option><option value="high">Cao</option>
            </select>
          </label>
        </div>
        <label className="task-gui-option"><input type="checkbox" checked={requiresGui} disabled={runtimePreference === "open_ai_api"} onChange={(event) => setRequiresGui(event.target.checked)} /> Nhiệm vụ cần quyền điều khiển GUI độc quyền</label>
          <p className="task-runtime-help">CEO AI Planner luôn cần OpenAI API Key để lập kế hoạch. Lựa chọn RUNTIME bên trên chỉ áp dụng cho các task con có yêu cầu text-only sau khi em duyệt. File, code workspace và GUI được đánh dấu chờ đúng adapter, không tự chuyển sang runtime khác.</p>
        <button type="submit" disabled={busy || !description.trim()}>{busy ? "CEO ĐANG PHÂN TÍCH…" : "CEO PHÂN TÍCH & LẬP KẾ HOẠCH"}</button>
      </form>
      {error && <p className="task-service-error" role="alert">{error}</p>}
      {notice && <p className="task-service-notice" role="status">{notice}</p>}
      <div className="task-service-columns">
        <div className="task-service-list">
          <div className="task-service-subhead">DANH SÁCH TASK <span>{tasks.length}</span></div>
          {tasks.length === 0 && <p className="task-service-empty">Chưa có nhiệm vụ được lưu.</p>}
          {tasks.map((task) => <button type="button" key={task.id} onClick={() => void choose(task.id)} className={selected === task.id ? "selected" : ""}>
            <b>{task.title || task.plan_title || task.description}</b><small>{task.plan_step ? `BƯỚC ${task.plan_step}/${task.plan_total ?? "?"} · ` : task.agent_id === "ceo" ? "CEO PLAN · " : ""}{task.agent_id} · {STATUS[task.status] ?? task.status}</small>
          </button>)}
        </div>
        <div className="task-service-detail">
          <div className="task-service-subhead">CHI TIẾT / LỊCH SỬ</div>
          {current ? <>
            <b className="task-detail-title">{current.title || current.plan_title || current.description}</b>
            <p>{current.id} · revision {current.revision}{current.plan_step ? ` · BƯỚC ${current.plan_step}/${current.plan_total ?? "?"}` : current.agent_id === "ceo" ? " · CEO PLAN" : ""}</p>
            <p>Agent tự phân công: {AGENT_DEFINITIONS.find((agent) => agent.id === current.agent_id)?.role ?? current.agent_id} · Runtime: {current.runtime_preference} · Ưu tiên: {current.priority === "high" ? "Cao" : "Bình thường"}</p>
            <p>Trạng thái: <strong>{STATUS[current.status] ?? current.status}</strong></p>{current.routing_reason && <p>Lý do phân tuyến: {current.routing_reason}</p>}
            <p>Execution attempts: {current.attempts.length}</p>
            {current.attempts.map((attempt) => <div className="task-attempt" key={attempt.id}><b>{attempt.id}</b><small>{attempt.runtime} · {attempt.status}</small>{attempt.error_message && <p>{attempt.error_message}</p>}</div>)}
            {current.blocked_reason && !(current.runtime_preference === "codex_local" && codexStatus?.workspaceReady) && <div className="task-service-error"><b>ĐANG CHỜ ADAPTER</b><p>{current.blocked_reason}</p></div>}
            {current.runtime_preference === "codex_local" && codexStatus?.workspaceReady && <div className="task-service-notice"><b>CODEX LOCAL SẴN SÀNG</b><p>CLI đã đăng nhập; Core sẽ gửi task Web & Technology vào workspace-write sandbox: {codexStatus.workspacePath}</p></div>}
            {currentPlan && <section className="task-plan-preview">
              <b>CEO AI PLAN · {currentPlan.title}</b>
              <p>{currentPlan.summary}</p>
              <div className="task-plan-steps">
                {currentPlan.tasks.map((item, index) => <article key={`${current.id}-step-${index}`}>
                  <header><strong>{index + 1}. {item.title}</strong><span>{item.agent_id}</span></header>
                  <p>{item.description}</p>
                  <small>{item.reason}</small>
                  <em>{item.requiredCapability === "text_only" ? "TEXT-ONLY" : item.requiredCapability === "local_files" ? "LOCAL FILES" : item.requiredCapability === "code_workspace" ? "CODE WORKSPACE" : "WINDOWS GUI"}</em>
                </article>)}
              </div>
              <small>Kế hoạch được tạo bởi CEO AI. Chưa có task con nào được gửi cho Agent trước khi Owner duyệt.</small>
            </section>}
            {current.execution_output && !currentPlan && <section className="task-execution-output"><b>KẾT QUẢ AGENT · OWNER REVIEW</b><pre>{current.execution_output}</pre></section>}
            {current.status === "failed" && <div className="task-actions">
              <button disabled={busy} onClick={() => void run(() => invoke("retry_failed_task", { taskId: current.id }), "Đã đưa task trở lại hàng đợi. Core sẽ chỉ dispatch khi runtime đã chọn sẵn sàng.")}>THỬ LẠI TASK</button>
            </div>}
            {current.status === "queued" && current.runtime_preference === "simulation" && <div className="task-actions">
              <button disabled={busy} onClick={() => void run(() => invoke("simulate_task_execution", { taskId: current.id }), "Simulation đã hoàn tất. Đây là kết quả kiểm thử, không phải AI output.")}>CHẠY KIỂM THỬ SIMULATION</button>
            </div>}
            {current.status === "queued" && <div className="task-actions">
              <button disabled={busy} onClick={() => void run(() => invoke("change_task_priority", { taskId: current.id, priority: current.priority === "high" ? "normal" : "high" }), "Đã cập nhật ưu tiên.")}>ĐỔI ƯU TIÊN</button>
              <button disabled={busy} onClick={() => void run(() => invoke("cancel_queued_task", { taskId: current.id }), "Đã hủy task đang chờ.")}>HỦY TASK</button>
            </div>}
            {current.status === "awaiting_review" && current.agent_id === "ceo" && currentPlan && <>
              <label className="task-plan-feedback-label">PHẢN HỒI / YÊU CẦU CEO SỬA KẾ HOẠCH
                <textarea value={revisionFeedback} onChange={(event) => setRevisionFeedback(event.target.value)} maxLength={4000} placeholder="Ví dụ: Thiếu bước đối chiếu dữ liệu nguồn; giao QA kiểm tra trước khi tạo báo cáo..." />
              </label>
              <div className="task-actions">
                <button disabled={busy} onClick={() => void run(() => invoke<Task[]>("approve_ceo_plan", { taskId: current.id }), "Owner đã duyệt kế hoạch. Core đã tạo các task con và phân công Agent.")}>DUYỆT KẾ HOẠCH & TẠO {currentPlan.tasks.length} TASK</button>
                <button disabled={busy || !revisionFeedback.trim()} onClick={async () => {
                  const ok = await run(() => invoke<Task>("revise_ceo_plan", { taskId: current.id, feedback: revisionFeedback }), "CEO đã lập lại kế hoạch theo phản hồi của Owner.");
                  if (ok) setRevisionFeedback("");
                }}>GỬI CEO SỬA KẾ HOẠCH</button>
                <button disabled={busy} onClick={() => void run(() => invoke("apply_task_owner_decision", { taskId: current.id, decision: "reject" }), "Đã từ chối kế hoạch CEO.")}>TỪ CHỐI</button>
              </div>
            </>}
            {current.status === "awaiting_review" && !(current.agent_id === "ceo" && currentPlan) && <div className="task-actions">
              {(["accept", "request_revision", "reject"] as Decision[]).map((decision) => <button key={decision} disabled={busy} onClick={() => void run(() => invoke("apply_task_owner_decision", { taskId: current.id, decision }), "Đã lưu quyết định Owner.")}>{decision === "accept" ? "CHẤP NHẬN" : decision === "request_revision" ? "YÊU CẦU SỬA" : "TỪ CHỐI"}</button>)}
            </div>}
            <div className="task-service-subhead">EVENT LOG · {events.length}</div>
            {events.map((item) => <div className="task-event" key={item.sequence}><b>#{item.sequence} · {item.kind.type}</b><small>revision {item.task_revision}</small></div>)}
          </> : <p className="task-service-empty">Chọn một task để xem lịch sử.</p>}
        </div>
      </div>
      <div className="task-dispatch-guard"><b>RUNTIME BOUNDARIES</b><span>OpenAI API chạy task text-only. Codex Local chỉ chạy task Code Workspace của Agent Web & Technology trong workspace-write sandbox. File ngoài workspace, Tool Gateway dùng chung và Windows GUI Automation chưa được cấp.</span></div>
    </section>
  );
}
