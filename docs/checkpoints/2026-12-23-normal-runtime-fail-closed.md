# Checkpoint — NORMAL task submission fail-closed guard

Date: 2026-12-23
Code branch: `feature/dual-machine-runtime-orchestration-v1`
Exact current PR head: `b80474d554d677dbd1ee2dbdaa21932c255579fd`
PR #13: https://github.com/anhvanphongmaster/avp-ai-office/pull/13

## Change
- NORMAL remains the default task mode (internal mode `local`).
- Added an explicit guard in `addBossTask`: while the authenticated ChatGPT sign-in runtime adapter is not implemented and verified, NORMAL tasks are rejected before task creation. This prevents a queued item from appearing accepted while no real ChatGPT execution exists.
- User-facing error explains that no task was queued; no API key fallback is attempted.

## Verified source facts
- Runtime Connection Center replaces the old Simulation/Local/Workflow settings rows.
- CODEX confirmation calls existing local Tauri `codex_connect`; it only starts the Codex app-server on the machine currently running Desktop.
- `OfficeScene.tsx` already renders `!` when `warningCount > 3`. The current source sets warningCount from that agent's dispatch queue length. This overload behavior is preserved; runtime-loss freeze and Boss AI Core warning are not implemented.
- The UI shows machine heartbeat as unverified; it does not claim both PCs are connected.

## CI
- Runs #217 and #218 are for the immediately preceding head `315a6c91620417d6f2cb4249bb4f10d6b599788f`, not the current guard commit. At last inspection, frontend build and rustfmt had passed; Windows Task Store tests were still running.
- No CI run has been observed for current head `b80474d...`; therefore current exact-SHA CI is unverified.
- No merge/deploy.

## Remaining work
- Supported ChatGPT sign-in runtime adapter, without API key/cookie/private endpoint workarounds.
- Authenticated cross-machine heartbeat and runtime readiness.
- Per-lane durable distributed lease/fencing, shared task-state reconciliation and actual failover/failback.
- Remote Codex on peer machine.
- Runtime-loss agent freeze and Boss AI Core warning.
- Physical validation on both machines.

## Rollback
- Prior source commit: `315a6c91620417d6f2cb4249bb4f10d6b599788f`.
- Revert the single App.tsx guard commit to restore prior task acceptance behavior (not recommended while NORMAL adapter is absent).
