# Two-PC Naming Convention

Date: 2026-12-22
Status: User-confirmed labels for all AVP two-PC planning, documentation and UI.

Use these names consistently:

| Friendly name | Hardware identity | Runtime role |
|---|---|---|
| **Tuấn** | PC 2 — Lenovo 20Q1S3RK00, Intel Core i5-8365U, RAM 16 GB | Primary AVP machine; owns the authoritative task service, task admission/priority/cancellation/final state, runs Codex Desktop, and is the only user-facing Web/iPhone control endpoint. |
| **Doãn** | PC 1 — ASUS K45VD, Intel Core i5-3210M, RAM 8 GB | Ordinary chat only, used manually. No Codex, Codex app-server/CLI, automated coding agent, AVP worker, task delegation or access to Tuấn's secrets. |

## Language rules
- In user-facing explanations and AVP UI, call PC 2 **Tuấn** and PC 1 **Doãn**.
- In code, protocol fields, logs and security policies, use stable machine identifiers such as `primary_pc` and `support_worker`; do not use a person's name as an authorization identity or hostname assumption.
- Display labels are aliases only. They do not rename Windows accounts, Windows device names, Tailscale device names, hostnames, folders or network identities.
- Keep the hardware mapping fixed: Tuấn = PC 2; Doãn = PC 1. Do not reverse them.
- Tuấn is the only AVP/Codex execution machine and sole task authority. Doãn is not an AVP worker; its availability is irrelevant to AVP execution.
- Do not modify the 3D office geometry, camera or agent placement for this naming change.
