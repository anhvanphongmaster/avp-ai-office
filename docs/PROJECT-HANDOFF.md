## Menu no-blur CI result — 2026-12-22
- Latest branch HEAD at audit: `3ae79539f79cb65de3dff88a8613940e1d0c3bdd`; checkpoint: `docs/checkpoints/2026-12-22-menu-no-blur-ci-result.md`.
- Actions run `51058885593`: frontend build PASS; Rust formatting FAIL in `src-tauri/src/task_store.rs`; Windows task-store tests skipped. UI changes did not touch Rust.
- Menu toggle backdrop blur disabled in both states; canvas DPR raised to [1,1.35] and antialias enabled. Manual iPhone visual/performance QA pending.
- No deploy/merge. Next: separate Rustfmt correction, complete Windows CI, then iPhone QA and reviewed merge.

## Menu toggle no-blur + sharper office render — 2026-12-22
- Code HEAD: `03e1db38adf069a38a04436161237f6d334c1344`; checkpoint: `docs/checkpoints/2026-12-22-menu-toggle-no-blur-sharp-render.md`.
- Both menu toggle states now explicitly avoid backdrop blur; office root/canvas explicitly remain unfiltered and fully opaque.
- 3D canvas DPR increased to [1,1.35] and antialias enabled. Watch mobile GPU load/frame rate.
- Fixed a TypeScript pool-count comparison that blocked frontend build (CI run 51058528910).
- No scene geometry/agent transforms/base camera changes. No deployment.
- Exact-HEAD CI run 51058885593 was pending at checkpoint time. Next: verify CI and iPhone Safari sharpness/performance before branch reconciliation and deployment.

## Menu camera legibility + task IPC audit — 2026-12-22
- Branch: `feature/desktop-task-service-phase2`; checkpoint: `docs/checkpoints/2026-12-22-menu-camera-legibility-and-task-ipc-audit.md`.
- Menu camera pullback reduced from [40,43,47] to [25,26,29] so the office remains legible while the menu is open; default camera and 3D geometry unchanged.
- Full-screen canvas blur CSS was not found; panel glass blur remains local to panels.
- Task IPC is being narrowed from full snapshots toward field-limited per-task intents; native scheduler and authenticated Web/Desktop bridge remain incomplete.
- GitHub Contents API writes produced many one-file commits. Branch is diverged from main (69 ahead / 22 behind at audit); do not merge without reconciliation/review.
- Windows CI runs `51057800693`, `51057819188`, `51057820822` were in progress during checkpoint; no production deployment.
- Next: verify exact-HEAD CI, iPhone visual QA, reconcile branch with main, then reviewed PR.

## Desktop Task Service Phase 2 — revised split-pool contract (2026-12-22)
- Active work branch: `feature/desktop-task-service-phase2`; based on `feature/desktop-task-store-phase1` at `30d0208f973a54f54dd624109c865ad9fae72d68`.
- Latest code commit: `a74c08c7c267e3520faa6aef05e82d6cac6bb575`; Windows CI required for this exact HEAD.
- Checkpoints: `docs/checkpoints/2026-12-22-task-service-phase2-capacity-contract.md`; `docs/checkpoints/2026-12-22-task-service-phase2-mode-policy.md`; `docs/checkpoints/2026-12-22-task-service-phase2-split-pool-validation.md`; `docs/checkpoints/2026-12-22-task-service-phase2-rustfmt-correction.md`; `docs/checkpoints/2026-12-22-task-service-phase2-waitlist-transitions.md`; `docs/checkpoints/2026-12-22-task-service-phase2-native-per-task-operations.md`; `docs/checkpoints/2026-12-22-task-service-phase2-snapshot-ipc-removed.md`.
- Updated Phase 2 contract, Mobile/Desktop bridge contract, AI runtime architecture and security review.
- User-confirmed admission limits: Normal 5 + Codex 3 = 8 theoretical admitted active tasks. Current execution slots remain Normal 0 (runtime unavailable), Codex 1 (serialized app-server).
- Over-capacity tasks are held in bounded `waiting_capacity`, not admitted/running, and never silently auto-start.
- Scheduler design: one global priority task; checkpoint-and-park rather than assumed process freeze; dependency-aware subtasks; per-agent locks; durable/idempotent handoffs; ETA range/confidence from measured data.
- Web Codex: remote typed task intent through authenticated paired Desktop bridge; process and credentials remain Desktop-local. Pairing/bridge not implemented.
- Full-snapshot save IPC and its store method are removed. Native per-task create/update now enforce separate pool admission, bounded wait-list, field whitelist, legal transitions, single priority, and immutable terminal records. React Desktop persists per-task deltas and Admin displays separate pools + wait list. Update still accepts a complete individual task record and renderer can request status changes; see latest checkpoint.
- Rust + React code changed in `src-tauri/src/task_store.rs`, `src-tauri/src/lib.rs`, and `src/App.tsx`. Frontend build passed on predecessor run `51057391813`; Rust formatting failed there, tests skipped. Latest CI run `51057596816` queued at checkpoint time; no passing CI for latest HEAD. No deployment.
- Next: pass Windows CI for latest HEAD; narrow per-task update into field-specific intents and make runtime events authoritative; then implement the authenticated phone bridge.
- Production main baseline: `295db636b717a45a99e3212aed110c97198e0b8f`; no production changes in this branch.

## Global Web modal flows deployed — 2026-12-22
- Main: `f4a805517fdeacbb8d0ee89cc34080b2bd3c0c61`; PR #6 merged.
- Pages deployment: run `51049359490` SUCCESS (build + deploy).
- Production: `https://anhvanphongmaster.github.io/avp-ai-office/`.
- Deployed modal flows: Boss/Agent detail, Boss mode chooser, Admin, Reports/Knowledge, workstation and task-cancel confirmation; backdrop dismiss returns to prior underlying screen.
- 3D scene untouched. Manual iPhone visual QA remains pending.
- Codex Web is a target remote Desktop mode through an authenticated paired bridge. Bridge/pairing/task API/shared Desktop task service are not implemented; keep Web Codex blocked until security and runtime tests pass.
- Current Codex concurrency is one active turn; pool cap 3 is not concurrency 3. Normal remains unavailable.
- Immutable checkpoint: `docs/checkpoints/2026-12-22-global-web-modal-deployed.md`.
- Rollback baseline: `c256274241bcbf90468287d440f2ea6f57d3d19f`.

## Global Web modal flow build pass — 2026-12-22
- Branch: `feature/global-dialog-flows-codex-web-audit`; PR #6 Draft, not merged.
- Verified code HEAD: `d231b22e2529532695888b7d53e4642ba40676c7`; frontend build PASS in Actions run `51049056587` (job `157616229760`).
- Modal surfaces: selected office/Boss detail, Boss runtime chooser, Admin, Reports/Knowledge, workstation and task cancellation confirmation.
- All converted dialog surfaces use centered responsive overlays with backdrop dismissal; no close/back controls on converted Admin/workstation dialogs.
- No 3D scene source changed. Manual mobile/desktop visual QA remains pending.
- Codex Web requirement: allowed only through authenticated paired Desktop bridge. Bridge/task API/remote dispatch are not implemented; Web Codex remains blocked.
- Current Codex runtime remains one active turn; pool cap 3 is not concurrency 3. Normal remains unavailable.
- Immutable checkpoint: `docs/checkpoints/2026-12-22-global-web-modal-build-pass.md`.
- Not deployed. Rollback baseline: `c256274241bcbf90468287d440f2ea6f57d3d19f`.

## Full Web modal and Codex audit — 2026-12-22
- Working branch: `feature/global-dialog-flows-codex-web-audit`; PR #6 draft: `https://github.com/anhvanphongmaster/avp-ai-office/pull/6`.
- Audit: `docs/audits/2026-12-22-full-web-dialog-and-codex-audit.md`.
- Checkpoint: `docs/checkpoints/2026-12-22-full-web-dialog-codex-audit.md`.
- Boss runtime picker, Admin, Reports/Knowledge, Workstation and task cancellation have been moved toward centered backdrop-dismissable dialogs; visible Admin/Workstation close controls removed.
- Build status pending at checkpoint time; no production deployment and no physical-phone visual validation.
- Codex product direction updated: Web can request Codex only through paired/authenticated Desktop bridge when it advertises availability. Codex process remains on Desktop; do not expose raw app-server JSON-RPC.
- Bridge/pairing/task API/native authoritative queue are still not implemented. Do not enable Web Codex execution yet.
- Current Codex execution is one active turn; pool cap 3 is not concurrency 3. Normal runtime remains unavailable.
- Base/rollback: `c256274241bcbf90468287d440f2ea6f57d3d19f`.

## Boss Core UI deployed — 2026-12-22
- Main commit: `b9282553a1d9f248d1bba966abb3b1572916bf4c`; PR #5 merged.
- GitHub Pages deployment workflow run `51046989231`: SUCCESS (build + deploy).
- Production URL: `https://anhvanphongmaster.github.io/avp-ai-office/`.
- Deployed Boss Core changes stay inside the existing panel; no 3D scene/camera/agent geometry changes.
- Normal remains unavailable and blocked. Codex is Desktop-only and serialized; 3 is a pool intake limit, not concurrent execution.
- Pool enforcement is still renderer/local only; native authoritative Task Service and remote phone bridge are not implemented.
- Manual physical-phone visual check remains outstanding.
- Immutable deployment checkpoint: `docs/checkpoints/2026-12-22-boss-core-ui-deployed.md`.
- Rollback baseline: `d8b6d1362637e87fa216165eebb3a31885d4face`.

## Boss Core in-place UI — build verified
- Branch: `feature/boss-core-capacity-ui`; feature HEAD at validation: `5a9b8ba76168efb718845388c86c4f030b7c1a6e`.
- Draft PR #5: `https://github.com/anhvanphongmaster/avp-ai-office/pull/5`; not merged.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-boss-core-in-place-ui-build-pass.md`.
- GitHub Actions PR run `51046174231`: PASS (`npm install`, `npm run build`). Earlier TypeScript errors were fixed before this successful run.
- UI changes remain inside existing Boss Core detail panel; no modal/full-screen redesign or 3D scene changes.
- Normal remains unavailable/blocked. Codex is Desktop-only and serialized; 3 is a task pool cap, not three concurrent executions.
- Capacity checks remain renderer/local only, not native authoritative Task Service enforcement.
- No production deployment and no manual phone-browser visual verification yet.
- Rollback reference: `main` base `d8b6d1362637e87fa216165eebb3a31885d4face`.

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
- Boss AI Core Normal/Codex mode alignment is on main: `d50b2fd98cfe25d5e0b84c0c058cd8de376de348`. Web shows Normal only; Desktop shows Normal + Codex; Normal submission remains blocked until an approved real runtime is integrated. This is a UI/guard change, not a completed Normal runtime. No Actions run was returned for this commit. See `docs/checkpoints/2026-12-22-boss-ai-core-normal-runtime.md`.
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
1. Resolve the approved Normal AI runtime and licensing/authorization basis before integrating any provider. SIWC DevKit's noncommercial license is a hard gate; no paid API fallback.
2. Define a provider-neutral Rust runtime/status contract, then move task queue dispatch and state transitions into the Desktop-owned durable task service. Integrate/test Codex on Desktop first.
3. Keep Web Normal routed only through the authenticated Desktop bridge; keep Codex blocked in Web at both UI and native dispatch layers.
4. Continue the phone-first path: authenticated read-only health/state endpoints and Desktop-side pairing approval/session lifecycle on a feature branch. Do not enable remote task mutations until native task service and security tests pass.
5. When the home laptop becomes available, validate Tailscale auto-start, loopback bridge, Tailscale Serve HTTPS and iPhone Safari pairing. No real connection is currently verified.
6. Review Phase 1 DPAPI/recovery/migration and Phase 2 service design before merging Desktop changes. Create a new immutable checkpoint after each milestone.

## Boss Core in-place capacity UI — 2026-12-22
- Feature branch: `feature/boss-core-capacity-ui`.
- Latest implementation/checkpoint commit before handoff update: `bb84348c67bfd4f7e5d915b8f9b1a6e162604eaa` (checkpoint file: `docs/checkpoints/2026-12-22-boss-core-in-place-capacity-ui.md`).
- UI edits are in-place inside the existing Boss Core panel; no separate Boss screen, modal overlay, or 3D scene changes.
- Normal 5 + Codex 3 are currently UI/renderer-level pool limits only. Normal runtime is unavailable; Codex is Desktop-only and currently serialized to one active turn. No 3-way Codex execution claim.
- Queue remains React/localStorage-backed on main; native authoritative task service, safe runtime pause, and remote task mutation are not implemented.
- No CI run/build/manual verification or deployment for this branch. Pages workflow currently triggers on main pushes only.
- Rollback: `main` baseline `d8b6d1362637e87fa216165eebb3a31885d4face`.

## Latest checkpoint
- Boss AI Core Normal Runtime: `docs/checkpoints/2026-12-22-boss-ai-core-normal-runtime.md`
- Phone Control UI PR: `docs/checkpoints/2026-12-22-phone-control-ui-pr.md`
- Phone Control UI initial checkpoint: `docs/checkpoints/2026-12-22-phone-control-ui.md`
- Task Service Phase 2 contract: `docs/checkpoints/2026-12-22-task-service-phase2-contract.md`
- Task Store Phase 1 CI pass: `docs/checkpoints/2026-12-22-task-store-phase1-ci-pass.md`
- Handoff protocol checkpoint: `docs/checkpoints/2026-12-22-handoff-protocol.md`
- Checkpoint template: `docs/checkpoints/CHECKPOINT-TEMPLATE.md`
