# AVP AI OFFICE — Project Handoff

> Mandatory entry point. Read this file, the latest checkpoint, and verify live branch/CI state before code changes. GitHub history and immutable checkpoints are the audit record.

## Project identity
- Repository: https://github.com/anhvanphongmaster/avp-ai-office
- Production web: https://anhvanphongmaster.github.io/avp-ai-office/
- Default branch: `main`
- Repository remains public by user decision.
- Preserve the existing 3D office layout, room geometry, camera, agent positions/scales and movement unless explicitly requested.

## Operating rules
1. Before code changes, read this file and latest checkpoint; verify target branch HEAD, history and relevant CI.
2. Never assume prior branch/commit/CI state is current.
3. Every implementation milestone gets a new immutable `docs/checkpoints/YYYY-MM-DD-short-description.md`; never overwrite old checkpoints.
4. After a checkpoint, update this handoff with verified state and next action.
5. Distinguish documented, implemented, built, tested, deployed and manually verified.
6. Keep risky work on feature branches. Do not merge without review and required CI.
7. Preserve a rollback reference. Do not change production web or 3D scene outside scope.
8. Repository is source of truth; recover context from it rather than asking user to repeat known details.

## Current approved two-PC hardware deployment (supersedes older topology for this setup)
- **Tuấn (PC 2 — Lenovo 20Q1S3RK00):** primary AVP runtime and Codex machine. Screenshot-observed: Intel Core i5-8365U, 16 GB DDR4-2667, Intel UHD 620, Toshiba M.2 256 GB SSD (238 GB shown; 74 GB used), Windows 10. User says Codex is on this PC.
- **Doãn (PC 1 — ASUS K45VD):** restricted support worker. Screenshot-observed: Intel Core i5-3210M, 8 GB DDR3, NVIDIA GeForce 610M 2 GB + Intel HD 4000, PNY CS900 120 GB SSD (112 GB shown; 56 GB used), Windows 10.
- Both PCs are at the same location and use the same Wi-Fi/router, per user.
- These are screenshot-observed specifications, not performance benchmarks. Recheck Windows build/edition, free disk, thermals, network quality and Codex readiness before installation.
- Tuấn (PC 2) is the **only** primary runtime/control plane and owns the only global task queue, priority, task IDs, cancellation, state transitions and final results. iPhone/Web connects only to PC 2.
- Doãn (PC 1) is a subordinate Support Worker for bounded deterministic tasks: file inventory/metadata, bounded CSV/Excel preprocessing and validation, non-secret log collection, image resize/thumbnail/compression, explicitly selected artifact/checkpoint backups, and lightweight health probes.
- AI reasoning, Codex coding, final decisions, cross-agent orchestration and final approval remain on PC 2. PC 1 must not initially run another AI model/Codex or arbitrary shell jobs.
- Start with one support job at a time and benchmark before increasing concurrency; this is a conservative rollout setting, not measured capacity.
- Preserve the confirmed separate admission pools: Normal 5 + Codex 3 = 8 theoretical admitted active tasks, not 8 simultaneous executions. Current execution concurrency is Normal 0 until an approved runtime exists and Codex 1 under the serialized app-server integration. Over-capacity tasks remain in bounded `waiting_capacity` and never silently auto-start. PC 1 support jobs are child assignments under admitted parent tasks; they do not consume additional user-visible pool slots.
- Doãn offline must not stop Tuấn's primary work. Tuấn offline means AVP task control/execution unavailable; Doãn must not fail over or create a second queue.
- Naming convention: Tuấn = PC 2 primary; Doãn = PC 1 support. These are display aliases only, not Windows/Tailscale hostnames or security identities. See `docs/architecture/TWO-PC-NAMING-CONVENTION.md`.
- No third PC. No public ingress, Funnel, port forwarding, public RDP, arbitrary shell/filesystem endpoint or raw Codex app-server proxy. Require private Tailscale, app-level pairing/auth, short-lived sessions, scoped authorization, replay protection and revocation. Never copy Codex credentials to PC 1.
- Normal AI provider eligibility/licensing remains a separate hard gate; no paid API fallback. Existing Simulation is not a real AI runtime.
- The older `docs/architecture/TWO-PC-NORMAL-COORDINATOR-CODEX-WORKER.md` is retained as immutable history and is superseded for this selected hardware deployment by `docs/architecture/TWO-PC-PRIMARY-COORDINATOR-SUPPORT-WORKER.md`.

## Other established product constraints
- Web: normal web experience only; Codex execution is blocked on Web at UI and native/backend dispatch.
- Desktop: normal mode plus Codex mode, subject to actual runtime readiness.
- Phone is a remote control surface; it does not run Codex.
- SIWC / Sign in with ChatGPT was selected for evaluation, but eligibility/licensing must be checked; DevKit noncommercial license is a material restriction.
- Task recovery must mark interrupted work honestly; do not auto-resubmit potentially non-idempotent work without evidence/user approval.

## Latest verified project state (2026-12-22)
- Production/main remains unchanged by the shared-load architecture documentation.
- Existing Boss AI Core UI alignment on main: `d50b2fd98cfe25d5e0b84c0c058cd8de376de348`; this is not a completed Normal runtime.
- Phone Control UI branch: `feature/phone-control-ui`, commit `e81236a28b990903a3a38cc65428f17a2f2c5b43`; CI PASS run https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51033503701; draft PR #2 open. Desktop bridge/pairing and actual connectivity remain unimplemented.
- Task Store Phase 1 branch: `feature/desktop-task-store-phase1`; code commit `219c18a5f59efb8e360222d11b389e5eff63a61a`; CI PASS run https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51030576415. Review and real Windows migration/recovery verification remain pending; do not merge yet.
- Phase 1 is a native Desktop snapshot store with Windows DPAPI, validation/recovery and React integration; it is not yet the final backend-owned scheduler.
- Phase 2 task-service implementation exists on `feature/desktop-task-service-phase2`; its contract is `docs/DESKTOP-TASK-SERVICE-PHASE2-CONTRACT.md`. It removes full-snapshot save IPC and adds native per-record create/update, but `desktop_tasks_update` still accepts a complete record and is not a finished runtime-authoritative scheduler. Implementation commit `a74c08c7c267e3520faa6aef05e82d6cac6bb575` has failing Windows CI run `51057596816` (frontend build passed, Rust formatting failed, Rust tests skipped). Later UI commits on that branch also fail CI; do not merge based on current evidence.
- No authenticated phone bridge, PC-to-PC support-worker bridge, pairing/session service, delegation, or real dual-PC execution is implemented.
- New shared-load architecture branch: `feature/two-pc-shared-load`.
- Architecture document commit: `b4bf6fb1d9fd996225cf58cebf4620c9d106ca0d`.
- Shared-load checkpoint commit: `803a777fb83c98859a5b6906089ba08ed4270b73`.
- Shared-load task-service audit: `docs/audits/2026-12-22-desktop-task-service-shared-load-audit.md`. The audit is documentation-only; no application code or production deployment changed. CI for the shared-load docs branch has not been run/verified.

## Current next action
1. Repair Phase 2 Rust formatting and obtain passing Windows CI on the exact task-service implementation commit; keep unrelated UI commits out of the task-service integration.
2. Replace complete-record `desktop_tasks_update` with field-specific native intents and runtime-authoritative state transitions.
3. Implement safe cancellation, runtime claim/result authority, restart recovery, and parent/subtask/support-assignment records on PC 2.
4. Add PC 1's narrow typed Support Worker only after the native service and security tests pass.
5. Add authenticated PC 2 Web/iPhone bridge and private Tailscale routing only after pairing, revocation, origin validation and negative tests pass.
6. Validate online/offline, restart, duplicate delivery, cancellation, revocation, workspace escape denial, backup/restore and measured PC 1 resource limits on actual laptops.
7. Resolve Normal runtime provider eligibility/licensing before integrating any provider.

## Machine naming
- Tuấn = PC 2 primary runtime (Lenovo i5-8365U / 16 GB).
- Doãn = PC 1 support worker (ASUS i5-3210M / 8 GB).
- User-facing labels only; machine identity/authentication must use stable technical IDs. See `docs/architecture/TWO-PC-NAMING-CONVENTION.md`.

## Latest audit
- Desktop Task Service shared-load audit: `docs/audits/2026-12-22-desktop-task-service-shared-load-audit.md`.

## Latest checkpoint
- Machine aliases Tuấn / Doãn: `docs/checkpoints/2026-12-22-machine-aliases-tuan-doan.md`.
- Task Service shared-load audit: `docs/checkpoints/2026-12-22-task-service-shared-load-audit.md`.
- Two-PC shared-load topology: `docs/checkpoints/2026-12-22-two-pc-shared-load.md`
- Previous two-PC topology (historical): `docs/checkpoints/2026-12-22-two-pc-runtime-topology.md`
- Boss AI Core Normal Runtime: `docs/checkpoints/2026-12-22-boss-ai-core-normal-runtime.md`
- Phone Control UI PR: `docs/checkpoints/2026-12-22-phone-control-ui-pr.md`
- Task Service Phase 2 contract: `docs/checkpoints/2026-12-22-task-service-phase2-contract.md`
- Task Store Phase 1 CI pass: `docs/checkpoints/2026-12-22-task-store-phase1-ci-pass.md`
- Checkpoint template: `docs/checkpoints/CHECKPOINT-TEMPLATE.md`
