# AVP AI OFFICE — Project Handoff

> **Mandatory entry point for every new ChatGPT/Codex session.** Read this file, then inspect the latest checkpoint and verify the live GitHub branch/CI state before editing code. This file is a pointer and summary; GitHub history and checkpoint files are the audit record.

## Project identity
- Repository: https://github.com/anhvanphongmaster/avp-ai-office
- Production web: https://anhvanphongmaster.github.io/avp-ai-office/
- Default branch: `main`
- Repository remains public by user decision. Do not propose making it private as a prerequisite.
- Preserve the existing 3D office layout, room geometry, camera, agent positions/scales and movement unless the user explicitly requests a change.

## Operating rules
1. Before any code change, fetch this file, list/read the newest `docs/checkpoints/` entries, inspect the target branch HEAD and working tree/commit history where available, and check relevant CI.
2. Do not infer that a prior chat's branch, commit or CI status is still current. Verify it live.
3. Every implementation milestone gets a **new immutable file** under `docs/checkpoints/` using `YYYY-MM-DD-short-description.md`. Never overwrite or delete old checkpoints.
4. After creating a checkpoint, update this handoff file with the latest checkpoint pointer, current branch/commit, CI state and next action.
5. Record only verified facts. Distinguish implemented, built, tested, deployed and manually verified. Never call a change deployed just because it was committed.
6. Keep risky implementation on a feature branch. Do not merge to `main` until required CI checks pass and the change has been reviewed.
7. Before a commit, preserve a rollback reference (last known-good commit). Do not modify the production web or 3D scene outside the requested scope.
8. If chat context is missing, this repository is the source of truth. Do not ask the user to repeat details already recorded here; recover them from these files first.

## Architecture decisions already agreed
- Web: normal web experience only; Codex execution is blocked on Web.
- Desktop: normal mode plus Codex mode.
- Detect Web/Desktop automatically; enforcement must exist in native/backend dispatch, not merely hide a UI option.
- No paid API fallback.
- Desktop is the authoritative AI runtime. The phone is a remote control surface; it does not run Codex itself.
- Phone control is intended through the private tailnet using Tailscale Serve to a loopback-only Desktop bridge. No Funnel, public port forwarding, public RDP, arbitrary shell endpoint, or direct exposure of Codex app-server.
- Desktop may remain at home on power and home Wi-Fi. The phone must show offline when Desktop/bridge/runtime is unavailable; never fake task execution.
- App-level device pairing/authentication and revocation are required in addition to tailnet membership.
- SIWC / Sign in with ChatGPT was selected for evaluation, but eligibility/licensing must be checked before implementation. The DevKit's noncommercial license is a material restriction; do not assume business/employer/commercial use is permitted.
- Existing Simulation is a simulation, not a real AI runtime. Do not represent it as real AI.
- Desktop task recovery must mark interrupted work honestly; do not auto-resubmit potentially non-idempotent work without evidence/user approval.

## Latest verified project state (2026-12-22)
- Phone Control UI branch: `feature/phone-control-ui`, latest commit `e81236a28b990903a3a38cc65428f17a2f2c5b43`; CI PASS: https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51033503701. Draft PR #2 is open: https://github.com/anhvanphongmaster/avp-ai-office/pull/2. Web-side mobile control UI/client builds successfully, but Desktop bridge/pairing server and actual device connectivity are not implemented. See `docs/checkpoints/2026-12-22-phone-control-ui-pr.md`.
- Production web baseline checkpoint: `docs/checkpoints/2026-12-22-full-web-baseline.md`, baseline commit `991d8ddb701151586502343243403b65f9232a3a`.
- Current implementation branch: `feature/desktop-task-store-phase1`.
- Latest code commit on feature branch: `219c18a5f59efb8e360222d11b389e5eff63a61a` (latest feature-branch documentation/contract commit: `30d0208f973a54f54dd624109c865ad9fae72d68`).
- Latest checked CI run: https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51030576415
  - Frontend dependency install: passed.
  - Frontend build: passed.
  - Rust formatting: passed.
  - Windows Rust task-store tests: passed.
  - Phase 1 has passed CI, but code review and real Windows laptop migration/recovery verification remain pending. Do not merge yet.
- Phase 1 implementation is a native Desktop task snapshot store with Windows DPAPI, validation/recovery and React integration; it is not yet the final backend-owned scheduler.
- No authenticated phone bridge/task API has been implemented. The existing connectivity POC is read-only health-check only.
- Existing project docs:
  - `docs/AI-RUNTIME-ARCHITECTURE.md`
  - `docs/MOBILE-DESKTOP-BRIDGE-CONTRACT.md`
  - `docs/DESKTOP-TASK-SERVICE-PHASE1.md`
  - `docs/PHONE-DESKTOP-CONNECTIVITY-POC.md`

## Current next action
1. Continue the phone-first path because the home laptop is currently unavailable: implement the Desktop bridge's authenticated read-only health/state endpoints and Desktop-side pairing approval/session lifecycle on a feature branch.
2. Do not enable remote task creation, priority or cancellation until the native Desktop task service owns state transitions and passes security tests.
3. When the home laptop becomes available, validate Tailscale auto-start, loopback bridge, Tailscale Serve HTTPS and iPhone Safari pairing. No real connection is currently verified.
4. Review Phase 1 DPAPI/recovery/migration and Phase 2 service design before merging those Desktop changes.
5. Create a new immutable checkpoint and update this handoff after each milestone. Do not merge until CI, security review and real-device acceptance pass.

## Latest checkpoint
- Phone Control UI PR: `docs/checkpoints/2026-12-22-phone-control-ui-pr.md`
- Phone Control UI initial checkpoint: `docs/checkpoints/2026-12-22-phone-control-ui.md`
- Task Service Phase 2 contract: `docs/checkpoints/2026-12-22-task-service-phase2-contract.md`
- Task Store Phase 1 CI pass: `docs/checkpoints/2026-12-22-task-store-phase1-ci-pass.md`
- Handoff protocol checkpoint: `docs/checkpoints/2026-12-22-handoff-protocol.md`
- Checkpoint template: `docs/checkpoints/CHECKPOINT-TEMPLATE.md`
