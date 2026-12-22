# AVP AI OFFICE — Dual Runtime / Dual Machine Orchestration

Date: 2026-12-23
Status: User-approved target topology; implementation and physical validation pending.

## Runtime ownership while both PCs are online

| Runtime lane | Default host | Runtime identity | Failover host |
|---|---|---|---|
| NORMAL | Doãn / PC 1 — ASUS K45VD | ChatGPT signed-in account session; no OpenAI API-key fallback | Tuấn / PC 2 |
| CODEX | Tuấn / PC 2 — Lenovo 20Q1S3RK00 | Signed-in Codex app-server session; Codex usage is distinct from OpenAI API billing | Doãn / PC 1 |

Both PCs are active at the same time. NORMAL and CODEX are independent execution lanes, not two copies of the same worker. Each lane has one active executor at a time. The scheduler routes each task to the lane selected by the user; it does not silently change NORMAL into CODEX or vice versa.

## When one PC is turned off or becomes unavailable

- If Doãn is unavailable, the NORMAL lane transfers to Tuấn after the failure detector confirms loss and Tuấn passes runtime readiness.
- If Tuấn is unavailable, the CODEX lane transfers to Doãn after the same checks.
- If only one PC remains online, that PC hosts both NORMAL and CODEX lanes, subject to per-runtime readiness and resource limits.
- If both PCs are unavailable, all execution pauses. No simulated success and no hidden queue draining.
- Failback when a recovered PC returns is controlled: reconcile state, acquire a new lane lease/fencing epoch, then move that lane back to its default host. Never start a second executor before the previous lease is fenced.

## Single-execution and recovery invariants

1. Keep one durable logical task queue and one authoritative scheduler/state owner.
2. Use separate exclusive leases and monotonically increasing fencing epochs for NORMAL and CODEX lanes. A host must prove its current lease before claiming, mutating or completing a task.
3. Heartbeat loss alone is not sufficient. Combine a grace window, repeated authenticated probes and host/service readiness checks before declaring a machine unavailable.
4. Before lane takeover, reconcile the latest durable task snapshot and lease epoch.
5. Queued tasks may be claimed by the new lane owner. An in-flight task with uncertain remote side effects becomes `interrupted/needs_review`; do not blindly replay it.
6. Use idempotency keys and task/turn correlation to prevent duplicate submission and cross-lane completion.
7. If a lane's provider is not signed in, expired, rate-limited or otherwise not ready, that lane remains paused and reports the exact reason. Do not substitute a paid API or the other runtime without an explicit task-mode change.
8. If a PC is manually disabled, its runtime leases are released only after a clean shutdown acknowledgement; abrupt power loss follows failure detection and fencing.

## NORMAL authentication

- NORMAL means ChatGPT using the user's authenticated sign-in, not Simulation, a local placeholder, or OpenAI API-key execution.
- Default NORMAL host is Doãn. Tuấn is its failover host.
- Use a supported account sign-in/authorization integration. Do not extract browser cookies, scrape private ChatGPT endpoints, or store account passwords in AVP.
- No OpenAI API key, API billing fallback, or hidden API token is permitted for NORMAL.
- The exact supported ChatGPT sign-in integration and eligibility/licensing must be verified before implementation. A UI label or browser tab alone does not prove an authorized runtime.

## CODEX authentication

- CODEX means the signed-in Codex app-server runtime.
- Default CODEX host is Tuấn. Doãn is its failover host.
- Do not expose raw Codex app-server over the network. Each machine runs its local adapter and exposes only the authenticated, narrowly scoped AVP bridge.
- Codex must be signed in and pass a real handshake before the lane is READY.

## Agent / office behavior on runtime loss

- When the runtime lane required by an active task is unavailable, affected agents stop at their current positions. Freeze task-driven movement and task animations; do not teleport agents or pretend they are still working.
- Boss AI Core (the globe) displays a visible `!` warning while its required runtime/control plane is unavailable, with the affected lane and reason available in the status detail.
- Preserve the existing separate overload warning: an agent assigned more than three active tasks displays `!`. The indicator must distinguish overload from runtime disconnection (e.g. tooltip/reason), not overwrite one cause with the other.
- When connectivity and task authority are restored, resume only tasks whose state is safe and confirmed; uncertain work requires review.

## Network and credential boundaries

- Private Tailscale only; Tailscale Serve only after exact host pinning and authenticated session validation. Funnel, public ingress, port forwarding, public RDP, arbitrary shell/filesystem endpoints and raw app-server exposure remain prohibited.
- Credentials and signed-in provider sessions remain local to the machine that owns the runtime lane. Never send passwords, cookies, API keys or provider tokens to the Web UI.
- Web and phone are control surfaces. They must use the authenticated Desktop bridge and the same durable task state; they must not start independent AI runtimes.

## Rollout gates

1. Replace the old primary/standby policy with this two-lane ownership model in the native scheduler contract and tests.
2. Implement per-machine runtime agents, authenticated heartbeat/readiness and per-lane lease/fencing.
3. Implement NORMAL authenticated sign-in adapter only after supported integration/eligibility is verified; never use API-key fallback.
4. Validate CODEX handshake and task lifecycle on Tuấn, then on Doãn.
5. Add authenticated machine/runtime status and task snapshot to the Desktop bridge; keep remote mutations disabled until security tests pass.
6. Implement automatic failover/failback with partition, abrupt power-loss, stale-lease, duplicate-task and one-PC-only tests.
7. Replace the Settings page with the Runtime Connection Center, confirmation dialogs, per-machine state and clear lane ownership.
8. Freeze affected agents and display Boss AI Core / overload warnings as specified.
9. Physically test both PCs online, Doãn off, Tuấn off, each PC returning, and both offline.

## Explicitly not claimed

This document records the target behavior approved by the user. It does not mean either PC is currently connected, the NORMAL sign-in adapter exists, leases/replication/failover are implemented, Tailscale Serve is configured, or any physical failover test has passed.
