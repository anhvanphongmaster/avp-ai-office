import { useCallback, useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";

type CodexStatus = {
  installed: boolean;
  authenticated: boolean;
  version: string | null;
  workspacePath: string;
  error: string | null;
};

export default function CodexConnectionPanel() {
  const desktop = isTauri();
  const [status, setStatus] = useState<CodexStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);

  const refresh = useCallback(async () => {
    if (!desktop) return;
    setChecking(true);
    setError("");
    try {
      setStatus(await invoke<CodexStatus>("get_codex_local_status"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setChecking(false);
    }
  }, [desktop]);

  const openWorkspace = async () => {
    if (!desktop || opening) return;
    setOpening(true);
    setError("");
    try {
      await invoke("open_codex_workspace");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setOpening(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <section className="codex-connection-panel">
      <header>
        <div><small>LOCAL RUNTIME · PC2</small><h3>CODEX LOCAL ADAPTER</h3></div>
        <button type="button" disabled={!desktop || checking} onClick={() => void refresh()}>
          {checking ? "ĐANG KIỂM TRA…" : "KIỂM TRA CODEX"}
        </button>
      </header>
      {!desktop && <p>Chỉ kiểm tra được trong ứng dụng Windows EXE trên PC2.</p>}
      {desktop && !status && <p>Chưa nhận được trạng thái Codex CLI.</p>}
      {status && (
        <>
          <div className="codex-connection-status">
            <span><b>Codex CLI</b><strong className={status.installed ? "is-ready" : "is-blocked"}>{status.installed ? "ĐÃ CÀI" : "CHƯA CÀI"}</strong></span>
            <span><b>Đăng nhập</b><strong className={status.authenticated ? "is-ready" : "is-blocked"}>{status.authenticated ? "ĐÃ XÁC THỰC" : "CHƯA XÁC THỰC"}</strong></span>
            <span><b>Phiên bản</b><strong>{status.version ?? "—"}</strong></span>
          </div>
          <p><b>Workspace giới hạn:</b> {status.workspacePath}</p>
          <div className="codex-connection-actions">
            <button type="button" disabled={!desktop || opening} onClick={() => void openWorkspace()}>{opening ? "ĐANG MỞ…" : "MỞ WORKSPACE"}</button>
          </div>
          <p>Đặt hoặc clone repository vào thư mục này để Agent Technology làm việc. Bản đầu chưa được cấp quyền tự truy cập thư mục tuỳ ý của Windows.</p>
          {status.error && <p className="codex-connection-warning">{status.error}</p>}
          {!status.installed && <div className="codex-connection-help">
            <b>Cài Codex CLI trên PC2</b>
            <code>powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"</code>
            <small>Mở PowerShell, chạy lệnh trên, sau đó đóng/mở lại AVP AI OFFICE.</small>
          </div>}
          {status.installed && !status.authenticated && <div className="codex-connection-help">
            <b>Đăng nhập Codex</b>
            <code>codex login</code>
            <small>Đăng nhập bằng tài khoản ChatGPT có quyền sử dụng Codex; sau đó bấm KIỂM TRA CODEX.</small>
          </div>}
          <p className="codex-connection-note">Codex chỉ được gọi cho Agent Web & Technology; chạy bằng codex exec trong sandbox workspace-write. Các task không được phép truy cập thư mục khác hoặc chạy GUI qua adapter này.</p>
        </>
      )}
      {error && <p className="codex-connection-warning" role="alert">{error}</p>}
    </section>
  );
}
