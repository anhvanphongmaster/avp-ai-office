# Two-PC Naming Convention

Date: 2026-12-23
Status: User-confirmed machine labels and dual-runtime lane ownership.

| Friendly name | Hardware identity | Default runtime lane | Failover lane |
|---|---|---|---|
| **Doãn** | PC 1 — ASUS K45VD, Intel Core i5-3210M, RAM 8 GB | NORMAL · ChatGPT signed-in account | CODEX |
| **Tuấn** | PC 2 — Lenovo 20Q1S3RK00, Intel Core i5-8365U, RAM 16 GB | CODEX · signed-in Codex app-server | NORMAL |

## Language and identity rules
- In user-facing explanations and AVP UI, call PC 1 Doãn and PC 2 Tuấn.
- In code, protocol fields, logs and security policies, use stable technical IDs `doan_pc` and `tuan_pc`; do not use display names as authorization identities.
- These aliases do not rename Windows accounts, device names, Tailscale names, hostnames, folders or network identities.
- Keep the hardware mapping fixed: Doãn = PC 1 / ASUS; Tuấn = PC 2 / Lenovo.
- When both PCs are online, both are active: Doãn owns the NORMAL lane and Tuấn owns the CODEX lane.
- If one PC is unavailable, the remaining PC may host both lanes after authenticated readiness checks, state reconciliation and lease/fencing. This failover is automatic only after failure is confirmed; it must never create duplicate active executors.
- On recovery, perform controlled failback per lane after fencing the previous owner. Do not run two owners for one lane.
- Keep one durable logical task queue and one authoritative scheduler; use independent exclusive leases/fencing epochs for NORMAL and CODEX.
- Never blindly replay an uncertain in-flight non-idempotent task.
- Do not modify the 3D office geometry, camera, agent placement or movement except for the explicitly requested runtime-loss freeze and warning behavior.
