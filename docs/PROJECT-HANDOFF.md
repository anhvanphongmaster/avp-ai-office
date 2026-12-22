## Correct Boss/Agent focus framing and fixed-size 3D labels — 2026-12-22
- Follow-up to the failed close-up fix. The prior `minDistance={9.5}` change only constrained OrbitControls input; it did not constrain CameraRig's programmatic focus destinations.
- Confirmed focus destinations were still too close: Boss `[7.3,7.5,8.1]` and Agents at offsets `[5.2,7.5,±6.2]`.
- Corrected focus destinations: Boss `[12,12,14]`; Agents offset `[9.5,11.5,±11]`. Existing default camera `[20,21,23]`, room geometry, robot scale/positions, and camera target points remain unchanged.
- Removed distanceFactor scaling from Boss/Agent Html labels so text remains at authored CSS size instead of expanding as the camera approaches. CSS font sizes and label content are unchanged.
- This directly addresses the giant/cropped Boss and Agent labels in the user's screenshot. Verify build/deploy on exact SHA; mobile Safari QA still required.
- Checkpoint: `docs/checkpoints/2026-12-22-boss-agent-focus-framing-fix.md`.

## 3D camera zoom clamp + Boss/Agent overlay stacking correction — 2026-12-22
- User screenshot showed the 3D scene zoomed extremely close, clipping the office and enlarging Html labels.
- Root cause confirmed in `src/office/OfficeScene.tsx`: OrbitControls allowed `minDistance={1}`, far below the intended room-view camera distances.
- Raised minimum camera distance to 9.5. This preserves the existing default camera, selected Boss/Agent camera destinations, room geometry, and agent transforms while preventing extreme close zoom.
- Corrected Boss/Agent detail stacking: `.detail-backdrop` z-index 35, selected detail panel z-index 60, and active Menu button z-index 20 with pointer events disabled and reduced opacity. This puts the Menu control behind the dim/blur veil.
- No visual redesign, scene geometry changes, or agent movement changes.
- Checkpoint: `docs/checkpoints/2026-12-22-camera-zoom-and-detail-overlay-fix.md`.
- Verify exact-SHA GitHub Pages build and deploy; physical iPhone Safari QA remains pending.

## Menu toggle moves behind modal/tab overlay — 2026-12-22
- Corrected the previous mistake: the menu toggle had been set to z-index 130, which placed it ABOVE the shared modal layers (120–126).
- New rule: while `.avp-dialog-backdrop` exists, `.office-menu-button` uses z-index 100, below the global/admin/workspace/terminal overlays, with `pointer-events:none` and reduced opacity. It can no longer be tapped through the modal.
- Its top offset remains 88px desktop / 76px mobile, but the overlay covers it; after the tab closes, the normal menu button returns.
- No menu behavior, content layout, or 3D scene changes.
- Checkpoint: `docs/checkpoints/2026-12-22-menu-toggle-behind-dialog-overlay.md`.
- GitHub Pages deploy must be verified against the exact commit SHA before confirming production.

## Codex selection + Boss/Agent detail blur + lounge zoom removal — 2026-12-22
- Applied as one atomic multi-file commit on `main`.
- Web Codex option is selectable. Actual submission remains blocked with `CHỜ KẾT NỐI DESKTOP` until an authenticated Desktop bridge exists; no browser-side fake execution.
- Boss Core and Agent detail panels mount a dedicated dim/blur backdrop. Menu mode stays clear because the backdrop exists only while `selected` is non-null and the Menu toggle clears selection.
- Menu toggle shifts to 88px desktop / 76px mobile while Boss/Agent detail is open, then returns to the standard position.
- Removed the `Sảnh giải trí` label, Lounge click handler, Lounge detail panel branch and Lounge camera-focus destination. Physical lounge space and autonomous Agent leisure routing remain.
- No 3D room geometry, Agent transforms, office layout or default camera changes.
- Checkpoint: `docs/checkpoints/2026-12-22-codex-agent-backdrop-lounge-removal.md`.
- Verify exact-commit GitHub Pages build and deployment before confirming production.

## Menu toggle modal offset — 2026-12-22
- Code commit: `05ea30500b59730eb9747a6dc0bf591e65f2c011`; checkpoint: `docs/checkpoints/2026-12-22-menu-toggle-modal-offset.md`.
- When `.avp-dialog-backdrop` is present, move `.office-menu-button` down to 88px desktop / 76px mobile and raise its z-index to 130 so it remains visible and usable above the modal layer.
- Shared rule covers Boss runtime picker, cancel confirmation and other dialogs using the common backdrop. No modal layout, office scene or blur rules changed.
- Verify Pages deployment for the final handoff SHA and manually inspect on mobile.

## Remove global scene blur veil — 2026-12-22
- Code commit: `bba5be478925ed07f41729af1d055c52fc01cbc1`; checkpoint: `docs/checkpoints/2026-12-22-remove-global-scene-blur.md`.
- Root cause was `.office-app:has(.detail-panel)::before` in `src/styles.css`: a full-screen fixed pseudo-element dimmed the office and applied `backdrop-filter: blur(8px)` whenever a detail panel existed.
- Removed the full-screen veil; detail panels keep their own local contrast. Menu toggle no-blur rules remain.
- No 3D geometry/camera/agent layout changes. Verify exact-SHA Pages deployment and manually inspect on iPhone Safari.

## Production menu clarity correction — 2026-12-22
- Applied directly to `main`; code HEAD before docs: `2d702569abdf6bf554b8b1b9b49e544b6ba380c0`.
- Menu toggle backdrop blur disabled in closed/open states; office root and canvas explicitly remain unfiltered and opaque.
- Compact camera pullback set to [25,26,29]. Canvas DPR [1,1.2], antialias on; monitor mobile GPU load.
- No 3D geometry, agent transform, layout, or default camera changes.
- Checkpoint: `docs/checkpoints/2026-12-22-production-menu-clarity.md`.
- GitHub Pages workflow triggers on main push. Exact final-SHA deployment must be verified; manual iPhone Safari QA remains outstanding.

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

- Deployment note: earlier Pages runs for the global blur fix were cancelled because consecutive pushes superseded each other. Re-trigger Pages once from the final handoff commit and verify build + deploy success for its exact SHA.
