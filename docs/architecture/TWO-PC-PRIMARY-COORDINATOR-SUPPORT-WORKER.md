# Two-PC Topology — Tuấn Primary + Doãn Chat-Only

Date: 2026-12-22
Status: User-confirmed role split; implementation not started. Tuấn is the only Codex/AVP execution machine. Doãn is for ordinary chat use only, not an automated worker.
Repository: anhvanphongmaster/avp-ai-office
Supersedes: `docs/architecture/TWO-PC-NORMAL-COORDINATOR-CODEX-WORKER.md` for the selected hardware deployment. The older document remains immutable history.

## Hardware observed from user-provided Windows About screenshots

### PC 1 — ASUS K45VD, Doãn (ordinary chat only)
- Intel Core i5-3210M, 2.50 GHz
- 8 GB DDR3 RAM
- NVIDIA GeForce 610M 2 GB + Intel HD Graphics 4000
- PNY CS900 120 GB SSD (Windows reports 112 GB; 56 GB used)
- Windows 10

### PC 2 — Lenovo 20Q1S3RK00, Tuấn (AVP + Codex)
- Intel Core i5-8365U, 1.60 GHz base / 1.90 GHz shown in About
- 16 GB DDR4 2667 MHz
- Intel UHD Graphics 620
- Toshiba M.2 256 GB SSD (Windows reports 238 GB; 74 GB used)
- Windows 10
- User confirmed Codex is on PC 2; exact install/sign-in state still needs confirmation.
- Both machines are at the same location and use the same Wi-Fi/router.

These are screenshot-observed values, not a hardware benchmark. Recheck free disk space, Windows build/edition, thermal condition, network quality and actual Codex readiness before installation.

## Decision and authority boundaries

- PC 2 is the only primary runtime and control plane.
- PC 2 owns the single authoritative global task queue, task IDs, priority, assignment, cancellation, state transitions and final results.
- PC 2 runs AVP Desktop/runtime and Codex Desktop locally. Codex app-server/credentials remain local to PC 2.
- PC 1 may be used manually for ordinary chat only. It must not run Codex, Codex app-server, Codex CLI, automated coding agents, background AI workers or delegated AVP tasks.
- iPhone/Web connects only to the authenticated PC 2 bridge.
- PC 1 is **not a Support Worker** in the current approved scope. It has no AVP runtime role, worker bridge, task queue, delegation endpoint or failover role.
- Doãn's ordinary chat use is manual and independent; it is not connected to Tuấn's task queue and cannot receive or return AVP assignments.
- No third PC is required.

## Doãn's permitted use

- Ordinary chat only, used manually by the user.
- No Codex, Codex app-server, Codex CLI, automated coding agent, AVP background worker, task delegation, arbitrary shell execution, production deployment or access to Tuấn's secrets.
- Doãn is not counted as an execution node and contributes no assumed compute capacity to AVP.

## Workload routing

- PC 2 classifies and owns every task.
- No task delegation to PC 1 is permitted in this version of the architecture.
- All AVP task work, including deterministic file processing, remains on Tuấn unless a later explicit user decision approves a separate worker design.
- AI reasoning, Codex coding, final decisions, cross-agent orchestration and final report approval remain on PC 2.
- Preserve the confirmed split admission pools from `docs/DESKTOP-TASK-SERVICE-PHASE2-CONTRACT.md`: Normal admission limit 5 and Codex admission limit 3 (8 theoretical admitted tasks, not 8 simultaneous executions). Current execution concurrency is Normal 0 until an approved runtime exists and Codex 1 under the current serialized app-server integration. Tasks beyond admission capacity stay in bounded `waiting_capacity` and do not silently auto-start. Doãn does not execute child assignments.

## Security and network

- Both PCs join the same private Tailscale tailnet.
- PC 2 exposes the only user-facing authenticated bridge, bound to loopback and reached through private Tailscale Serve HTTPS.
- No Funnel, public port forwarding, public/LAN listener, public RDP, generic shell endpoint, generic filesystem endpoint, or raw Codex app-server proxy.
- Backup excludes credentials, tokens, browser profiles and secrets. Protect backup transport and storage; verify restore before relying on it.
- PC 1 must not receive PC 2's Codex credentials or coordinator secrets.

## Failure semantics

- PC 1 offline: PC 2 continues primary work; delegated support work remains pending/interrupted and is not silently assumed complete. PC 2 may do the support work locally only through an explicit fallback decision.
- PC 2 offline: AVP task control and execution are unavailable. PC 1 does not accept user tasks or create a split-brain queue.
- Duplicate delivery: idempotency key and durable assignment state prevent duplicate effects.
- Non-idempotent work is never automatically replayed after uncertain disconnect.
- PC 1 compromise/revocation must not expose PC 2 credentials or allow control of the primary runtime.
- PC 2 remains authoritative for cancellation and final state; cancellation acknowledgement is distinct from confirmed cancellation completion.

## Implementation order

A. Reconcile handoff and mark the previous topology document as superseded for this hardware deployment.
B. Audit the existing Desktop task-store Phase 1 and Phase 2 contract; complete the single authoritative task service on PC 2 before network mutations.
C. Finish and validate Tuấn's local native task service and Codex lifecycle.
D. Add authenticated Tuấn Web/iPhone bridge only after pairing, session lifecycle, origin validation, revocation and negative tests pass.
E. Do not build a Doãn worker bridge or task delegation unless the user explicitly changes this role decision.

## Acceptance criteria

- PC 2 alone can create, prioritize, cancel and finalize global tasks.
- Web/iPhone can reach only PC 2; PC 1 cannot be addressed directly by user clients.
- Codex and AVP task execution occur only on Tuấn.
- Doãn is limited to manually used ordinary chat and has no AVP worker permissions.
- Shutting down Doãn has no effect on AVP.
- No secret or Codex credential is copied to PC 1.
- Security and Windows integration tests pass; physical two-PC tests are recorded separately from CI.

## Current limitations

- This document records an approved direction, not implemented software.
- No Doãn worker bridge, coordinator delegation, pairing/session service or dual-PC execution has been implemented or approved under the current role split.
- No physical Tailscale, Windows worker, backup/restore or performance test has been performed.
- Normal AI provider eligibility/licensing remains a separate gate; no paid API fallback is authorized.
- Preserve existing 3D office geometry, camera, agent positions/scales and movement.
