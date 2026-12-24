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
          {status.error && <p className="codex-connection-warning">{status.error}</p>}
          <p className="codex-connection-note">Codex chỉ được gọi cho Agent Web & Technology; chạy bằng codex exec trong sandbox workspace-write. Các task không được phép truy cập thư mục khác hoặc chạy GUI qua adapter này.</p>
        </>
      )}
      {error && <p className="codex-connection-warning" role="alert">{error}</p>}
    </section>
  );
}
