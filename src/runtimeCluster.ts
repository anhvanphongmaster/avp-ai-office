export type RuntimeMachineId = "tuan" | "doan";
export type RuntimeMachineConfig = { id: RuntimeMachineId; label: string; endpoint: string; token: string };
export type RuntimeProbe = { id: RuntimeMachineId; label: string; online: boolean; pairedClient?: string; error?: string; checkedAt: string };

export async function probeRuntimePair(configs: RuntimeMachineConfig[]): Promise<RuntimeProbe[]> {
  if (configs.length !== 2 || new Set(configs.map((item) => item.id)).size !== 2) {
    throw new Error("Cần cấu hình đủ hai máy Tuấn PC2 và Doãn PC1.");
  }
  return Promise.all(configs.map(async (machine) => {
    const checkedAt = new Date().toISOString();
    const endpoint = machine.endpoint.trim().replace(/\/+$/, "");
    if (!/^https:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?$/i.test(endpoint)) {
      return { id: machine.id, label: machine.label, online: false, error: "Địa chỉ phải là HTTPS Tailscale Serve hợp lệ.", checkedAt };
    }
    if (!/^[a-f0-9]{64}$/i.test(machine.token.trim())) {
      return { id: machine.id, label: machine.label, online: false, error: "Chưa có session token ghép đôi hợp lệ.", checkedAt };
    }
    try {
      const response = await fetch(`${endpoint}/api/v1/heartbeat`, {
        method: "GET",
        headers: { Authorization: `Bearer ${machine.token.trim()}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
      });
      const body = await response.json().catch(() => ({})) as { pairedClient?: string; status?: string };
      if (!response.ok || body.status !== "online") throw new Error(`Desktop trả HTTP ${response.status}`);
      return { id: machine.id, label: machine.label, online: true, pairedClient: body.pairedClient, checkedAt };
    } catch (error) {
      return { id: machine.id, label: machine.label, online: false, error: error instanceof Error ? error.message : String(error), checkedAt };
    }
  }));
}
