import { useState } from "react";

type MachineId = "tuan" | "doan";
type Props = {
  id: MachineId;
  label: string;
  onPaired: (id: MachineId, endpoint: string, token: string) => void;
};

async function requestJson(url: string, init: RequestInit) {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok && response.status !== 202) {
    const message = typeof body.message === "string" ? body.message : `Desktop trả HTTP ${response.status}`;
    throw new Error(message);
  }
  return { response, body };
}

export default function RuntimePairingPanel({ id, label, onPaired }: Props) {
  const [endpoint, setEndpoint] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [paired, setPaired] = useState(false);

  const pair = async () => {
    const base = endpoint.trim().replace(/\/+$/, "");
    if (!/^https:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?$/i.test(base)) {
      setMessage("Nhập HTTPS Tailscale Serve hostname, không thêm đường dẫn.");
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setMessage("Mã ghép đôi phải gồm đúng 6 chữ số.");
      return;
    }
    setBusy(true);
    setMessage("Đang gửi yêu cầu ghép đôi. Hãy xác nhận trên Desktop đích.");
    try {
      const clientRequestId = crypto.randomUUID();
      const exchange = await requestJson(`${base}/api/v1/pair/exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ code: code.trim(), clientName: `AVP Web · ${id.toUpperCase()} PC`, clientRequestId }),
      });
      const requestId = exchange.body.requestId;
      if (typeof requestId !== "string" || !requestId.startsWith("pair-")) {
        throw new Error("Desktop không trả mã yêu cầu ghép đôi hợp lệ.");
      }
      for (let attempt = 0; attempt < 60; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
        const poll = await requestJson(`${base}/api/v1/pair/poll`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ requestId }),
        });
        if (poll.body.status === "approved" && typeof poll.body.sessionToken === "string") {
          const token = poll.body.sessionToken;
          if (!/^[a-f0-9]{64}$/i.test(token)) throw new Error("Desktop trả session token sai định dạng.");
          await requestJson(`${base}/api/v1/pair/ack`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, Accept: "application/json" },
            body: JSON.stringify({ requestId }),
          });
          onPaired(id, base, token);
          setPaired(true);
          setCode("");
          setMessage("Ghép đôi thành công. Session token chỉ được giữ trong phiên trình duyệt.");
          return;
        }
        if (poll.body.status !== "pending") throw new Error("Yêu cầu ghép đôi không còn hiệu lực.");
        setMessage(`Đang chờ chủ máy phê duyệt… (${attempt + 1}/60)`);
      }
      throw new Error("Hết thời gian chờ 2 phút. Tạo mã mới trên Desktop rồi thử lại.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 8, padding: "12px 0", borderTop: "1px solid rgba(148,163,184,.18)" }}>
      <strong>{label}</strong>
      <input aria-label={label + " Tailscale Serve HTTPS"} placeholder="https://ten-may.ten-tailnet.ts.net" value={endpoint} onChange={(event) => { setEndpoint(event.target.value); setPaired(false); }} disabled={busy} />
      <input aria-label={label + " pairing code"} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="Mã ghép đôi 6 chữ số từ Desktop" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} disabled={busy || paired} />
      <button className="runtime-connect-button" onClick={() => void pair()} disabled={busy || paired}>{busy ? "ĐANG GHÉP ĐÔI…" : paired ? "ĐÃ GHÉP ĐÔI" : "GHÉP ĐÔI MÁY NÀY"}</button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
