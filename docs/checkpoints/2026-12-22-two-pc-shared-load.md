# Checkpoint — Two-PC shared-load topology (PC 2 primary, PC 1 support)

## Metadata
- Date/time (Asia/Ho_Chi_Minh): 2026-12-22
- Branch: `feature/two-pc-shared-load`
- Architecture document commit: `b4bf6fb1d9fd996225cf58cebf4620c9d106ca0d`
- Previous checkpoint: `docs/checkpoints/2026-12-22-two-pc-runtime-topology.md`
- Deployment target: Not deployed; documentation only.
- CI run URL: None returned for the source architecture branch; no CI claim for this documentation branch.
- CI result: Not run / not verified.

## Scope
- Requested change: Adopt PC 2 (Lenovo i5-8365U, 16 GB RAM) as the only primary AVP/Codex runtime and PC 1 (ASUS K45VD, i5-3210M, 8 GB RAM) as a restricted support worker to split suitable deterministic background workloads.
- Files changed:
  - `docs/architecture/TWO-PC-PRIMARY-COORDINATOR-SUPPORT-WORKER.md`
  - This checkpoint.
  - `docs/PROJECT-HANDOFF.md` (updated after this checkpoint).

## Verified results
- Hardware values transcribed from the user's Windows About screenshots; not benchmarked.
- User stated Codex is on PC 2 and both PCs are at the same location/on the same Wi-Fi/router.
- No frontend build, Rust/native checks, runtime tests, Tailscale tests, worker tests, backup/restore tests or physical performance tests were run.
- No application code or production deployment changed.

## Current state
- Completed: New user-approved topology documented. PC 2 owns the only global queue and user-facing control plane. PC 1 is a bounded auxiliary worker for deterministic file/data/log/image/backup/health jobs. Existing global maximum of 5 active tasks remains on PC 2; support assignments are child jobs, not additional global tasks.
- Not completed: Task Service, typed protocol, support bridge, pairing/authentication, resource controls, delegation, Web/iPhone bridge and physical dual-PC connectivity.
- Known defects/risks: PC 1 has older CPU, 8 GB RAM and limited SSD capacity. Workload limits require measurement. Windows 10 build/support state and exact Codex sign-in/readiness still need confirmation. Normal AI provider licensing remains a separate gate.
- Security implications: PC 1 receives no Codex credentials, no arbitrary shell/filesystem access and no direct Web/iPhone commands. No public ingress. PC 2 remains authoritative; no automatic failover or replay of uncertain non-idempotent work.

## Next step
- One precise next action: Reconcile the existing Desktop Task Store Phase 1/Phase 2 implementation and contracts so PC 2 is the single authoritative task service before designing remote support-worker mutations.
- Acceptance criteria: Inspect current Phase 1 code and Phase 2 contract/branch, confirm state ownership and recovery behavior, identify exact changes needed for PC 2 primary deployment, and record a separate implementation plan before code changes.

## Rollback
- Last known-good architecture reference: `58a9b9419866851116e126ae09e4b73374a03940` on `feature/two-pc-runtime-coordinator`.
- Previous approved topology document: `docs/architecture/TWO-PC-NORMAL-COORDINATOR-CODEX-WORKER.md` (retained unchanged as history).
- Rollback: revert the documentation commits on `feature/two-pc-shared-load`; do not force-move shared refs.

## Handoff notes
- Constraints that must not be violated: preserve the 3D office; PC 2 is the only task authority; PC 1 is a restricted support worker; no third PC; no public network exposure; no Codex credential transfer; no arbitrary shell or unrestricted filesystem API; no automatic replay of uncertain non-idempotent work.
- Relevant docs:
  - `docs/architecture/TWO-PC-PRIMARY-COORDINATOR-SUPPORT-WORKER.md`
  - `docs/architecture/TWO-PC-NORMAL-COORDINATOR-CODEX-WORKER.md` (superseded for selected hardware deployment; retained for history)
  - `docs/PROJECT-HANDOFF.md`
