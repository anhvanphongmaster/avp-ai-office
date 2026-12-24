import { useCallback, useEffect, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";

type AvailableUpdate = {
  version: string;
  currentVersion: string;
  notes: string | null;
  date: string | null;
};

export default function DesktopUpdateControl() {
  const desktop = isTauri();
  const [available, setAvailable] = useState<AvailableUpdate | null>(null);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [error, setError] = useState("");
  const checkingRef = useRef(false);
  const installingRef = useRef(false);

  const check = useCallback(async () => {
    if (!desktop || checkingRef.current || installingRef.current) return;

    checkingRef.current = true;
    setChecking(true);
    setError("");
    try {
      const next = await invoke<AvailableUpdate | null>("check_app_update");
      setAvailable(next);
    } catch (reason) {
      setAvailable(null);
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      checkingRef.current = false;
      setChecking(false);
    }
  }, [desktop]);

  useEffect(() => {
    if (!desktop) return;

    const initialCheck = window.setTimeout(() => void check(), 1500);
    const interval = window.setInterval(() => void check(), 10 * 60 * 1000);
    const handleFocus = () => void check();
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearTimeout(initialCheck);
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [desktop, check]);

  const install = async () => {
    if (!available || installing) return;

    installingRef.current = true;
    setInstalling(true);
    setError("");
    try {
      await invoke<void>("install_app_update");
      // On Windows, the signed NSIS installer closes this process as it starts.
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      installingRef.current = false;
      setInstalling(false);
    }
  };

  const hasUpdate = available !== null;
  const label = !desktop ? "CHỈ DÀNH CHO EXE" : installing
    ? "ĐANG CÀI"
    : checking
      ? "ĐANG KIỂM TRA"
      : hasUpdate
        ? "CẬP NHẬT"
        : error
          ? "LỖI UPDATER"
          : "KIỂM TRA";
  const title = !desktop
    ? "Cập nhật chỉ hoạt động trong ứng dụng Windows EXE đã cài đặt."
    : hasUpdate
      ? `Có bản AVP AI OFFICE ${available.version}. Bấm để tải và thay bản hiện tại. ${available.notes ?? ""}`
    : error || "Kiểm tra bản phát hành mới trên GitHub.";

  return (
    <div className="desktop-update-control desktop-update-control--sidebar">
      <button
        type="button"
        className={`desktop-update-button ${hasUpdate ? "has-update" : ""} ${error ? "has-error" : ""}`}
        onClick={() => (hasUpdate ? void install() : void check())}
        disabled={!desktop || checking || installing}
        title={title}
        aria-label={!desktop ? "Cập nhật chỉ khả dụng trong ứng dụng Windows EXE" : hasUpdate ? `Cài bản cập nhật ${available.version}` : "Kiểm tra cập nhật AVP AI OFFICE"}
      >
        <i className="desktop-update-dot" aria-hidden="true" />
        <span className="desktop-update-icon" aria-hidden="true">↻</span>
        <span className="desktop-update-label">{label}</span>
      </button>
    </div>
  );
}
