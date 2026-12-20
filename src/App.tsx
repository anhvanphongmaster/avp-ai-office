import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import OfficeScene, { departments, type AreaId, type RoomId } from "./office/OfficeScene";

export default function App() {
  const [selected, setSelected] = useState<AreaId>(null);
  const [dispatch, setDispatch] = useState<{ from: RoomId; to: AreaId; key: number } | null>(null);
  const [codexThread, setCodexThread] = useState<string | null>(null);
  const [codexBusy, setCodexBusy] = useState(false);
  const [codexError, setCodexError] = useState("");

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void invoke<string | null>("codex_status").then(setCodexThread).catch(() => undefined);
    void listen<Record<string, unknown>>("codex://event", (event) => {
      const payload = event.payload;
      if (payload.id === 2 && payload.error) setCodexError("Codex từ chối kết nối: " + JSON.stringify(payload.error));
    }).then((stop) => { unlisten = stop; });
    return () => unlisten?.();
  }, []);

  const connectCodex = async () => {
    setCodexBusy(true);
    setCodexError("");
    try { if (isTauri()) setCodexThread(await invoke<string>("codex_connect")); }
    catch (error) { setCodexError(String(error)); }
    finally { setCodexBusy(false); }
  };

  const selectedRoom = departments.find((room) => room.id === selected);
  const selectedTitle = selectedRoom?.title ?? (selected === "ceo" ? "BOSS · AI CORE" : "AVP AI OFFICE");

  return (
    <main className="office-app office-only">
      <OfficeScene selected={selected} onSelect={setSelected} onBackground={() => setSelected(null)} dispatch={dispatch} onDispatchComplete={() => setDispatch(null)} />
      <header className="office-minimal-header">
        <button className="office-brand" onClick={() => { setSelected(null); setDispatch(null); }} aria-label="Trở về toàn cảnh văn phòng">
          <span className="brand-icon">AVP</span>
          <span className="brand-copy"><small>ANH VĂN PHÒNG</small><strong>AI OFFICE</strong></span>
        </button>
        <div className="office-live"><span className="live-dot" /><span>{selected ? selectedTitle : "6 KHU VỰC AI"}</span><i /><small>{codexThread ? "CODEX CONNECTED" : "3D WORKSPACE"}</small></div>
        {isTauri() && <button className="office-connect" onClick={connectCodex} disabled={codexBusy}>{codexBusy ? "ĐANG KẾT NỐI…" : codexThread ? "CODEX ✓" : "KẾT NỐI CODEX"}</button>}
      </header>
      <div className="office-hint">CHỌN MỘT KHU VỰC AI ĐỂ QUAN SÁT <span>·</span> KÉO ĐỂ XOAY <span>·</span> CUỘN ĐỂ THU PHÓNG</div>
      {codexError && <div className="connection-error">{codexError}</div>}
    </main>
  );
}
