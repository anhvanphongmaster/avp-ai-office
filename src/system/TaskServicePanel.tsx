import { useCallback, useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { AGENT_DEFINITIONS } from "../agents/agentCatalog";

type Priority = "normal" | "high";
type Decision = "accept" | "reject" | "request_revision";
type Task = {
  id: string;
  description: string;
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
  const [priority, setPriority] = useState<Priority>("normal");
  const [runtimePreference, setRuntimePreference] = useState<Task["runtime_preference"]>("open_ai_api");
  const [requiresGui, setRequiresGui] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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

  const run = async (operation: () => Promise<unknown>, success: string, taskId = selected) => {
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
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!description.trim()) return;
    await run(
      () => invoke<Task>("create_task", {
        description,
        priority,
        requiresGui,
        runtimePreference,
      }),
      runtimePreference === "open_ai_api" ? "Task đã lưu vào SQLite và được đưa đến OpenAI Worker." : "Task đã lưu vào SQLite; runtime chưa có Worker tương ứng sẽ tiếp tục chờ.",
      "",
    );
    setDescription("");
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
          <div className="task-routing-note"><b>OWNER → CEO / AI DIRECTOR</b><small>Core Task Router gán Agent theo bộ quy tắc từ khóa; đây chưa phải suy luận LLM của CEO. Người gửi không phải chọn Agent.</small></div>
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
          <p className="task-runtime-help">{runtimePreference === "open_ai_api" ? "OpenAI API thực thi nội dung dạng văn bản qua Worker. Cần API Key ở Kết nối hệ thống. Chưa có công cụ đọc/ghi file, trình duyệt hoặc điều khiển Windows." : runtimePreference === "auto" ? "Task được lưu và phân tuyến theo từ khóa nhưng sẽ ở hàng đợi cho tới khi chọn runtime cụ thể." : "Simulation chỉ kiểm tra trạng thái Task Service; không gọi AI provider."}</p>
        <button type="submit" disabled={busy || !description.trim()}>{busy ? "ĐANG GỬI…" : runtimePreference === "open_ai_api" ? "GỬI TASK TỚI OPENAI WORKER" : "TẠO TASK / LƯU HÀNG ĐỢI"}</button>
      </form>
      {error && <p className="task-service-error" role="alert">{error}</p>}
      {notice && <p className="task-service-notice" role="status">{notice}</p>}
      <div className="task-service-columns">
        <div className="task-service-list">
          <div className="task-service-subhead">DANH SÁCH TASK <span>{tasks.length}</span></div>
          {tasks.length === 0 && <p className="task-service-empty">Chưa có nhiệm vụ được lưu.</p>}
          {tasks.map((task) => <button type="button" key={task.id} onClick={() => void choose(task.id)} className={selected === task.id ? "selected" : ""}>
            <b>{task.description}</b><small>{task.agent_id} · {STATUS[task.status] ?? task.status}</small>
          </button>)}
        </div>
        <div className="task-service-detail">
          <div className="task-service-subhead">CHI TIẾT / LỊCH SỬ</div>
          {current ? <>
            <b className="task-detail-title">{current.description}</b>
            <p>{current.id} · revision {current.revision}</p>
            <p>Agent tự phân công: {AGENT_DEFINITIONS.find((agent) => agent.id === current.agent_id)?.role ?? current.agent_id} · Runtime: {current.runtime_preference} · Ưu tiên: {current.priority === "high" ? "Cao" : "Bình thường"}</p>
            <p>Trạng thái: <strong>{STATUS[current.status] ?? current.status}</strong></p>{current.routing_reason && <p>Lý do phân tuyến: {current.routing_reason}</p>}
            <p>Execution attempts: {current.attempts.length}</p>
            {current.attempts.map((attempt) => <div className="task-attempt" key={attempt.id}><b>{attempt.id}</b><small>{attempt.runtime} · {attempt.status}</small>{attempt.error_message && <p>{attempt.error_message}</p>}</div>)}
            {current.execution_output && <section className="task-execution-output"><b>KẾT QUẢ AGENT · OWNER REVIEW</b><pre>{current.execution_output}</pre></section>}
            {current.status === "failed" && <div className="task-actions">
              <button disabled={busy || current.runtime_preference !== "open_ai_api"} onClick={() => void run(() => invoke("retry_failed_task", { taskId: current.id }), "Đã đưa task trở lại hàng đợi. Kiểm tra API Key/Worker trước khi thử lại.")}>THỬ LẠI TASK</button>
            </div>}
            {current.status === "queued" && current.runtime_preference === "simulation" && <div className="task-actions">
              <button disabled={busy} onClick={() => void run(() => invoke("simulate_task_execution", { taskId: current.id }), "Simulation đã hoàn tất. Đây là kết quả kiểm thử, không phải AI output.")}>CHẠY KIỂM THỬ SIMULATION</button>
            </div>}
            {current.status === "queued" && <div className="task-actions">
              <button disabled={busy} onClick={() => void run(() => invoke("change_task_priority", { taskId: current.id, priority: current.priority === "high" ? "normal" : "high" }), "Đã cập nhật ưu tiên.")}>ĐỔI ƯU TIÊN</button>
              <button disabled={busy} onClick={() => void run(() => invoke("cancel_queued_task", { taskId: current.id }), "Đã hủy task đang chờ.")}>HỦY TASK</button>
            </div>}
            {current.status === "awaiting_review" && <div className="task-actions">
              {(["accept", "request_revision", "reject"] as Decision[]).map((decision) => <button key={decision} disabled={busy} onClick={() => void run(() => invoke("apply_task_owner_decision", { taskId: current.id, decision }), "Đã lưu quyết định Owner.")}>{decision === "accept" ? "CHẤP NHẬN" : decision === "request_revision" ? "YÊU CẦU SỬA" : "TỪ CHỐI"}</button>)}
            </div>}
            <div className="task-service-subhead">EVENT LOG · {events.length}</div>
            {events.map((item) => <div className="task-event" key={item.sequence}><b>#{item.sequence} · {item.kind.type}</b><small>revision {item.task_revision}</small></div>)}
          </> : <p className="task-service-empty">Chọn một task để xem lịch sử.</p>}
        </div>
      </div>
      <div className="task-dispatch-guard"><b>OPENAI TEXT-ONLY DISPATCH: ENABLED</b><span>Task chọn OpenAI API được gửi qua Worker đã xác thực, gọi Responses API và lưu kết quả vào SQLite để Owner duyệt. Codex Local, điều khiển GUI, công cụ file/app và Auto runtime policy chưa được bật.</span></div>
    </section>
  );
}
