# Two-PC Shared-Load Topology — Primary PC 2 + Support Worker PC 1

Date: 2026-12-22
Status: User-approved architecture direction; implementation not started. Task-service reconciliation findings are recorded in `docs/audits/2026-12-22-desktop-task-service-shared-load-audit.md`.
Repository: anhvanphongmaster/avp-ai-office
Supersedes: `docs/architecture/TWO-PC-NORMAL-COORDINATOR-CODEX-WORKER.md` for the selected hardware deployment. The older document remains immutable history.

## Hardware observed from user-provided Windows About screenshots

### PC 1 — ASUS K45VD, support role
- Intel Core i5-3210M, 2.50 GHz
- 8 GB DDR3 RAM
- NVIDIA GeForce 610M 2 GB + Intel HD Graphics 4000
- PNY CS900 120 GB SSD (Windows reports 112 GB; 56 GB used)
- Windows 10

### PC 2 — Lenovo 20Q1S3RK00, primary role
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
- iPhone/Web connects only to the authenticated PC 2 bridge.
- PC 1 is an auxiliary Support Worker. It does not own a queue, does not accept commands directly from Web/iPhone, and does not become an automatic failover coordinator.
- PC 1 receives only explicitly delegated, bounded support jobs from PC 2 and returns results/status.
- No third PC is required.

## Suitable PC 1 workload

Initial allowlisted workload classes:
1. File inventory and metadata checks inside explicitly approved input/output workspaces.
2. Deterministic CSV/Excel preprocessing and validation, with bounded file size/row limits.
3. Log collection, indexing and summarization without secrets.
4. Image resizing, thumbnail generation and archive/compression jobs.
5. Backup of explicitly selected task artifacts, reports and checkpoints.
6. Lightweight health/availability probes and alerts.

PC 1 must not initially run a second AI model, Codex, arbitrary shell jobs, unrestricted filesystem operations, production deployment, or tasks requiring secrets. Avoid concurrent heavy jobs. Start with one support job at a time and measure CPU, memory, temperature, disk and elapsed time before considering more concurrency. The one-job starting limit is a conservative rollout setting, not a measured hardware capacity.

## Workload routing

- PC 2 classifies and owns every task.
- A task may be split only when its support subtask is independent, deterministic, bounded and safe to retry.
- PC 2 sends a typed assignment containing task ID, assignment ID, idempotency key, approved workspace ID, operation class, input manifest/checksums, resource bounds, expiry and correlation ID.
- PC 1 validates the envelope, executes only the allowlisted operation, and returns status plus output manifest/checksums.
- PC 2 validates outputs and decides whether to incorporate them. PC 1 cannot mark the parent task complete.
- AI reasoning, Codex coding, final decisions, cross-agent orchestration and final report approval remain on PC 2.
- Preserve the confirmed split admission pools from `docs/DESKTOP-TASK-SERVICE-PHASE2-CONTRACT.md`: Normal admission limit 5 and Codex admission limit 3 (8 theoretical admitted tasks, not 8 simultaneous executions). Current execution concurrency is Normal 0 until an approved runtime exists and Codex 1 under the current serialized app-server integration. Tasks beyond admission capacity stay in bounded `waiting_capacity` and do not silently auto-start. PC 1 support jobs are child assignments attached to an admitted parent task; they do not add user-visible task admissions or change either pool limit.

## Security and network

- Both PCs join the same private Tailscale tailnet.
- PC 2 exposes the only user-facing authenticated bridge, bound to loopback and reached through private Tailscale Serve HTTPS.
- PC 2 reaches PC 1's Worker Bridge over the private tailnet; the worker bridge itself binds to loopback and uses private Tailscale Serve ingress.
- No Funnel, public port forwarding, public/LAN listener, public RDP, generic shell endpoint, generic filesystem endpoint, or raw Codex app-server proxy.
- Require app-level device identity, explicit local pairing approval on PC 1, short-lived authenticated sessions, authorization by operation/workspace, replay protection, expiry and independent revocation.
- Use fixed workspace IDs and path resolution constrained beneath configured roots. Reject traversal, symlinks escaping roots, arbitrary paths and unbounded inputs.
- Use a dedicated least-privilege Windows account on PC 1 where practical.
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
C. Define typed support-worker protocol and security/validation tests.
D. Implement a narrow PC 1 Support Worker with allowlisted deterministic operations, resource limits, health endpoint and local pairing approval.
E. Implement PC 2 delegation, output validation, parent-child task tracking and explicit local fallback.
F. Add authenticated PC 2 Web/iPhone bridge and private Tailscale routing only after the native task service and security tests pass.
G. Test online/offline, restart, duplicate delivery, cancellation, revocation, workspace escape denial, backup/restore and PC 1 resource limits on the actual laptops.

## Acceptance criteria

- PC 2 alone can create, prioritize, cancel and finalize global tasks.
- Web/iPhone can reach only PC 2; PC 1 cannot be addressed directly by user clients.
- PC 1 executes only approved typed support operations in allowlisted workspaces.
- PC 2 validates worker output before using it.
- PC 1 can be shut down without preventing PC 2's primary runtime from working.
- PC 1 cannot become an alternate coordinator when PC 2 is offline.
- No secret or Codex credential is copied to PC 1.
- Security and Windows integration tests pass; physical two-PC tests are recorded separately from CI.

## Current limitations

- This document records an approved direction, not implemented software.
- No support-worker bridge, coordinator delegation, pairing/session service or dual-PC execution has been implemented.
- No physical Tailscale, Windows worker, backup/restore or performance test has been performed.
- Normal AI provider eligibility/licensing remains a separate gate; no paid API fallback is authorized.
- Preserve existing 3D office geometry, camera, agent positions/scales and movement.
