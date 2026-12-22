# Two-PC Naming Convention

Date: 2026-12-22
Status: User-confirmed labels and consent-based failover roles.

| Friendly name | Hardware identity | Runtime role |
|---|---|---|
| **Tuấn** | PC 2 — Lenovo 20Q1S3RK00, Intel Core i5-8365U, RAM 16 GB | Normal primary AVP machine; owns the authoritative task service and runs Codex in normal operation. |
| **Doãn** | PC 1 — ASUS K45VD, Intel Core i5-3210M, RAM 8 GB | Standby machine. May take over AVP runtime only after Tuấn is verified unavailable, Doãn passes readiness checks and the user explicitly approves failover. |

## Language and identity rules
- In user-facing explanations and AVP UI, call PC 2 Tuấn and PC 1 Doãn.
- In code, protocol fields, logs and security policies, use stable technical identities primary_pc and standby_pc. Do not use display names as authorization identities.
- These aliases do not rename Windows accounts, device names, Tailscale names, hostnames, folders or network identities.
- Keep the hardware mapping fixed: Tuấn = PC 2; Doãn = PC 1.
- Tuấn remains primary in normal operation. Doãn is standby, not a simultaneously active worker.
- Failover always requires verified failure, Doãn readiness and explicit user approval. No automatic failover or automatic failback.
- Exactly one active coordinator and one logical global task queue must exist. Enforce single-writer authority with a lease and fencing epoch/token.
- Never replay uncertain non-idempotent work automatically.
- Do not modify the 3D office geometry, camera or agent placement for this architecture change.
