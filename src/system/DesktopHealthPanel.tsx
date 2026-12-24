import { useEffect, useState } from "react";
import TaskServicePanel from "./TaskServicePanel";
import OpenAiConnectionPanel from "./OpenAiConnectionPanel";
import { invoke, isTauri } from "@tauri-apps/api/core";

type HealthCode = "ready" | "partial" | "not_implemented" | "not_configured";
type CheckState =
  | { kind: "not_checked" }
  | { kind: "checking" }
  | { kind: "error"; message: string }
  | { kind: "checked"; checkedAt: string; codes: HealthCode[] };

const SERVICE_ROWS = [
  {
    index: 0,
    title: "Tauri Core · IPC",
    description: "Kênh giao tiếp giữa giao diện desktop và tiến trình Core.",
  },
  {
    index: 1,
    title: "Execution Worker · OpenAI + Codex Local",
    description: "Core khởi chạy Worker con, xác thực PID/pipe và heartbeat. Worker nhận task OpenAI API dạng văn bản, xử lý tuần tự và trả kết quả cho Core.",
  },
  {
    index: 2,
    title: "Task Service",
    description: "Task Service được nối với SQLite local trên PC2; task và event log được ghi trong transaction bền vững.",
  },
  {
    index: 3,
    title: "Codex Local Adapter",
    description: "Dò Codex CLI trên PC2 và chạy task code workspace cho Agent Web & Technology bằng sandbox workspace-write. Phiên đăng nhập CLI cần được xác nhận trên máy; không hỗ trợ điều khiển GUI.",
  },
  {
    index: 4,
    title: "OpenAI API Adapter",
    description: "API Key được lưu trong Windows Credential Manager. Task Worker có thể gọi GPT-6.3 Astra qua Responses API khi task chọn runtime OpenAI; hiện chỉ tạo văn bản, chưa có tools/file/GUI.",
  },
] as const;

const STATUS_LABEL: Record<HealthCode, string> = {
  ready: "SẴN SÀNG",
  partial: "ĐANG TRIỂN KHAI",
  not_implemented: "CHƯA TRIỂN KHAI",
  not_configured: "CHƯA CẤU HÌNH",
};

function isHealthCode(value: unknown): value is HealthCode {
  return value === "ready" || value === "partial" || value === "not_implemented" || value === "not_configured";
}

function parseHealthResponse(response: unknown): HealthCode[] {
  if (
    !Array.isArray(response) ||
    response.length !== SERVICE_ROWS.length ||
    !response.every(isHealthCode) ||
    response[0] !== "ready"
  ) {
    throw new Error("Core trả về dữ liệu trạng thái không đúng định dạng.");
  }
  return response;
}


type CodexConnectionStatus = {
  installed: boolean;
  authenticated: boolean;
  workspaceReady: boolean;
  version: string | null;
  workspacePath: string;
  authenticatedHint: string;
  error: string | null;
};

function CodexConnectionPanel() {
  const desktop = isTauri();
  const [status, setStatus] = useState<CodexConnectionStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  const refresh = async () => {
    if (!desktop) return;
    setChecking(true);
    setError("");
    try {
      const next = await invoke<CodexConnectionStatus>("get_codex_connection_status");
      setStatus(next);
      if (next.error) setError(next.error);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (desktop) void refresh();
  }, [desktop]);

  return (
    <section className="codex-connection-panel">
      <header>
        <div><small>LOCAL RUNTIME · WINDOWS PC2</small><h3>CODEX CLI</h3></div>
        <span className={status?.installed ? "is-installed" : ""}>
          {!desktop ? "CHỈ DÀNH CHO EXE" : checking ? "ĐANG KIỂM TRA" : status?.workspaceReady ? "SẴN SÀNG" : status?.installed && !status.authenticated ? "CHƯA ĐĂNG NHẬP" : status?.installed ? "WORKSPACE LỖI" : "CHƯA CÀI / CHƯA CÓ PATH"}
        </span>
      </header>
      {!desktop ? (
        <p>Kiểm tra Codex CLI chỉ khả dụng trong ứng dụng Windows desktop.</p>
      ) : (
        <>
          {status?.version && <p><b>Phiên bản:</b> {status.version}</p>}
          <p><b>Đăng nhập:</b> {status?.authenticated ? "Đã xác thực" : status?.installed ? "Chưa xác thực" : "Chưa phát hiện CLI"}</p>
          <p><b>Workspace:</b> {status?.workspaceReady ? "Đã chuẩn bị Git workspace" : "Chưa sẵn sàng"}</p>
          <p><b>Workspace:</b> <code>{status?.workspacePath ?? "Đang kiểm tra…"}</code></p>
          <p className="codex-auth-note">{!status?.installed ? "Cài Codex CLI trên PC2, thêm lệnh codex vào PATH, sau đó bấm kiểm tra lại. AVP không tự tải hoặc cài Codex." : status.authenticated ? "Codex CLI đã đăng nhập. Task Code Workspace chỉ được thực thi trong thư mục workspace bên dưới, bằng sandbox workspace-write." : "Trên PC2, chạy codex login trong PowerShell rồi bấm kiểm tra lại. AVP không đọc, sao chép hoặc lưu auth.json của Codex."}</p>
          {error && <p className="codex-connection-error" role="status">{error}</p>}
          <button type="button" onClick={() => void refresh()} disabled={checking}>
            {checking ? "ĐANG KIỂM TRA…" : "KIỂM TRA CODEX CLI"}
          </button>
        </>
      )}
    </section>
  );
}

export default function DesktopHealthPanel() {
  const [checkState, setCheckState] = useState<CheckState>({ kind: "not_checked" });
  const [restartState, setRestartState] = useState<"idle" | "restarting" | "timeout" | "error">("idle");
  const [restartMessage, setRestartMessage] = useState("");
  const desktopAvailable = isTauri();

  const checkConnection = async () => {
    if (!desktopAvailable) return;

    setRestartState("idle");
    setRestartMessage("");
    setCheckState({ kind: "checking" });
    try {
      const codes = parseHealthResponse(await invoke<unknown>("get_desktop_health"));
      setCheckState({
        kind: "checked",
        checkedAt: new Date().toLocaleString("vi-VN"),
        codes,
      });
    } catch (error) {
      setCheckState({
        kind: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  };

  const restartWorker = async () => {
    if (!desktopAvailable || restartState === "restarting") return;

    setRestartState("restarting");
    setRestartMessage("Core đang dừng Worker cũ và khởi tạo tiến trình mới. Chưa có task nào được gửi.");
    try {
      await invoke<void>("restart_execution_worker");

      // Poll the authoritative Core health command. A successful restart
      // command only means the supervisor thread started, not that Worker is ready.
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 500));
        const codes = parseHealthResponse(await invoke<unknown>("get_desktop_health"));
        setCheckState({
          kind: "checked",
          checkedAt: new Date().toLocaleString("vi-VN"),
          codes,
        });

        if (codes[1] === "ready") {
          setRestartState("idle");
          setRestartMessage("Worker đã phản hồi PONG và Core xác nhận trạng thái SẴN SÀNG. OpenAI text-only và Codex Local adapter được khởi tạo theo cấu hình; cần kiểm tra API Key và Codex login. Windows GUI chưa triển khai.");
          return;
        }
      }

      setRestartState("timeout");
      setRestartMessage("Core đã nhận lệnh restart nhưng Worker chưa đạt SẴN SÀNG trong 20 giây. Không có task nào được gửi.");
    } catch (error) {
      setRestartState("error");
      setRestartMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const stateLabel =
    restartState === "restarting"
      ? "ĐANG KHỞI ĐỘNG WORKER"
      : checkState.kind === "checking"
        ? "ĐANG KIỂM TRA"
        : checkState.kind === "error"
        ? "LỖI IPC"
        : checkState.kind === "checked"
          ? checkState.codes[0] === "ready" &&
            checkState.codes.slice(1).every((code) => code === "ready")
            ? "ĐẦY ĐỦ"
            : "MỘT PHẦN"
          : "CHƯA KIỂM TRA";

  return (
    <div className="admin-content-body desktop-health-panel">
      <p className="admin-section-intro">
        Kiểm tra từng lớp kết nối. Trạng thái chỉ được cập nhật sau khi Core trả lời;
        không đánh dấu Worker, Task Service hoặc AI runtime là hoạt động khi chưa có triển khai thật.
      </p>

      {!desktopAvailable && (
        <div className="desktop-health-notice" role="status">
          <b>ĐANG MỞ PHIÊN BẢN WEB</b>
          <span>Kiểm tra tiến trình Core và các thành phần chạy trên PC2 chỉ khả dụng trong ứng dụng Windows desktop.</span>
        </div>
      )}

      <div className={`desktop-health-summary ${checkState.kind === "error" ? "has-error" : ""}`}>
        <div>
          <small>TRẠNG THÁI KIỂM TRA</small>
          <strong>{stateLabel}</strong>
        </div>
        <button type="button" onClick={checkConnection} disabled={!desktopAvailable || checkState.kind === "checking" || restartState === "restarting"}>
          {checkState.kind === "checking" ? "ĐANG KIỂM TRA…" : checkState.kind === "checked" || checkState.kind === "error" ? "KIỂM TRA LẠI" : "KIỂM TRA KẾT NỐI"}
        </button>
      </div>

      {desktopAvailable && checkState.kind === "checked" && checkState.codes[1] !== "ready" && (
        <button
          type="button"
          className="desktop-health-restart-button"
          onClick={restartWorker}
          disabled={restartState === "restarting"}
        >
          {restartState === "restarting" ? "ĐANG KHỞI ĐỘNG LẠI WORKER…" : "KHỞI ĐỘNG LẠI WORKER"}
        </button>
      )}

      {restartMessage && (
        <div className={`desktop-health-footnote ${restartState === "error" || restartState === "timeout" ? "has-warning" : ""}`} role="status">
          {restartMessage}
        </div>
      )}

      {SERVICE_ROWS.map((service) => {
        const code =
          checkState.kind === "checked"
            ? checkState.codes[service.index]
            : null;
        const label =
          restartState === "restarting" && service.index === 1
            ? "ĐANG KHỞI ĐỘNG"
            : checkState.kind === "checking"
              ? "ĐANG KIỂM TRA"
              : checkState.kind === "error" && service.index === 0
              ? "LỖI"
              : code
                ? STATUS_LABEL[code]
                : "CHƯA KIỂM TRA";

        return (
          <article className={`desktop-health-row ${code === "ready" ? "is-ready" : ""}`} key={service.title}>
            <div className="desktop-health-row-heading">
              <b>{service.title}</b>
              <span className={`desktop-health-status ${code === "ready" ? "ready" : code === "partial" || code === "not_implemented" ? "pending" : ""}`}>
                {label}
              </span>
            </div>
            <p>{service.description}</p>
          </article>
        );
      })}

      {checkState.kind === "error" && (
        <div className="desktop-health-error" role="alert">
          <b>Không gọi được lệnh của Core.</b>
          <span>{checkState.message}</span>
          <small>Kiểm tra bản desktop đang chạy và nhật ký khởi động Tauri.</small>
        </div>
      )}

      {checkState.kind === "checked" && (
        <div className="desktop-health-footnote">
          Lần kiểm tra gần nhất: {checkState.checkedAt}. Core IPC phản hồi thành công không đồng nghĩa với việc Agent đã có thể nhận hoặc thực thi nhiệm vụ.
        </div>
      )}

      <OpenAiConnectionPanel />

      <CodexConnectionPanel />

      <TaskServicePanel />

      <div className="desktop-health-blocker">
        <b>THỰC THI NHIỆM VỤ: OPENAI TEXT-ONLY</b>
        <span>Core có thể gửi task đã chọn OpenAI API qua pipe đã xác thực tới Worker riêng; Worker gọi Responses API, Core lưu kết quả vào SQLite để Owner duyệt. Phần Codex Local, Tool Gateway, sandbox file/app/GUI và permission enforcement chưa hoàn thiện.</span>
      </div>
    </div>
  );
}
