import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";

type ConnectionStatus = { configured: boolean; maskedKey: string | null };
type ConnectionTest = { connected: boolean; modelCount: number; sampleModels: string[]; checkedAtUnixMs: number };

export default function OpenAiConnectionPanel() {
  const desktop = isTauri();
  const [apiKey, setApiKey] = useState("");
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [test, setTest] = useState<ConnectionTest | null>(null);
  const [busy, setBusy] = useState<"loading" | "saving" | "testing" | "deleting" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = async () => {
    const next = await invoke<ConnectionStatus>("get_openai_connection_status");
    setStatus(next);
  };

  useEffect(() => {
    if (!desktop) return;
    let live = true;
    void invoke<ConnectionStatus>("get_openai_connection_status")
      .then((value) => { if (live) setStatus(value); })
      .catch((reason) => { if (live) setError(reason instanceof Error ? reason.message : String(reason)); });
    return () => { live = false; };
  }, [desktop]);

  const testConnection = async () => {
    setBusy("testing");
    setError("");
    setNotice("");
    try {
      const result = await invoke<ConnectionTest>("test_openai_connection");
      setTest(result);
      setNotice(`OpenAI xác thực thành công. Project trả về ${result.modelCount} model khả dụng.`);
    } catch (reason) {
      setTest(null);
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(null);
    }
  };

  const saveAndTest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!apiKey.trim()) return;
    setBusy("saving");
    setError("");
    setNotice("");
    setTest(null);
    try {
      await invoke("save_openai_api_key", { apiKey: apiKey.trim() });
      setApiKey("");
      await refresh();
      setNotice("Đã lưu API Key trong Windows Credential Manager. Đang kiểm tra quyền truy cập OpenAI…");
      setBusy("testing");
      const result = await invoke<ConnectionTest>("test_openai_connection");
      setTest(result);
      setNotice(`Kết nối OpenAI thành công. Project có ${result.modelCount} model khả dụng.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(null);
    }
  };

  const deleteKey = async () => {
    if (!window.confirm("Xóa OpenAI API Key khỏi Windows Credential Manager trên PC2?")) return;
    setBusy("deleting");
    setError("");
    setNotice("");
    setTest(null);
    try {
      await invoke("delete_openai_api_key");
      await refresh();
      setNotice("Đã xóa API Key khỏi Windows Credential Manager.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="openai-connection-panel">
      <header className="openai-connection-heading">
        <div><small>RUNTIME CREDENTIAL · WINDOWS PC2</small><h3>OPENAI API KEY</h3></div>
        <span className={test?.connected ? "is-connected" : status?.configured ? "is-configured" : ""}>
          {test?.connected ? "API CONNECTED" : status?.configured ? "KEY SAVED" : "NOT CONFIGURED"}
        </span>
      </header>

      {!desktop ? (
        <div className="openai-connection-notice">
          <b>CHỈ CẤU HÌNH TRONG WINDOWS DESKTOP</b>
          <span>Không nhập API Key trên website. Trình duyệt không được phép lưu hoặc sử dụng khóa của PC2.</span>
        </div>
      ) : (
        <>
          <p className="openai-connection-intro">
            Nhập Project API Key. Core lưu khóa trong Windows Credential Manager; giao diện không đọc lại hoặc hiển thị khóa gốc.
          </p>
          {status?.configured && (
            <div className="openai-key-saved">
              <span>Khóa đã lưu</span><b>{status.maskedKey ?? "••••••••"}</b>
            </div>
          )}
          <form className="openai-key-form" onSubmit={(event) => void saveAndTest(event)}>
            <label htmlFor="openai-api-key">API KEY</label>
            <input
              id="openai-api-key"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={status?.configured ? "Dán khóa mới để thay thế khóa hiện tại" : "sk-proj-…"}
              autoComplete="new-password"
              spellCheck={false}
              required
            />
            <div className="openai-key-actions">
              <button type="submit" disabled={busy !== null || !apiKey.trim()}>
                {busy === "saving" || busy === "testing" ? "ĐANG LƯU / KIỂM TRA…" : "LƯU VÀ KIỂM TRA API KEY"}
              </button>
              <button type="button" onClick={() => void testConnection()} disabled={busy !== null || !status?.configured}>
                KIỂM TRA LẠI
              </button>
              {status?.configured && <button type="button" className="danger" onClick={() => void deleteKey()} disabled={busy !== null}>XÓA KHÓA</button>}
            </div>
          </form>
          {error && <div className="openai-connection-feedback error" role="alert">{error}</div>}
          {notice && <div className="openai-connection-feedback success" role="status">{notice}</div>}
          {test?.connected && (
            <div className="openai-models-result">
              <b>API /v1/models · HTTP 200</b>
              <span>{test.modelCount} model có thể truy cập bằng API Key này.</span>
              <small>{test.sampleModels.join(" · ")}</small>
            </div>
          )}
          <div className="openai-connection-links">
            <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">Tạo API Key trên OpenAI Platform ↗</a>
            <a href="https://platform.openai.com/settings/organization/billing/overview" target="_blank" rel="noreferrer">Kiểm tra Billing / Usage ↗</a>
          </div>
          <div className="openai-connection-limitation">
            <b>RANH GIỚI HIỆN TẠI</b>
            <span>Kiểm tra API Key và quyền đọc danh sách model đã được nối thật. Chưa bật lệnh AI sinh nội dung cho Task Worker; chưa tự phát sinh request tính token khi chỉ bấm Kiểm tra.</span>
          </div>
        </>
      )}
    </section>
  );
}
