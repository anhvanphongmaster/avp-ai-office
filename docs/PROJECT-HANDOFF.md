> **Documentation cleanup — 2026-12-24:** At the owner's request, the detailed architecture/specification documents were removed from the current `main` tree. Historical checkpoint files and the project handoff are intentionally retained. References below to removed documents describe past work only; do not recreate or treat them as active specifications. No application code, runtime, database, or production deployment was changed by this cleanup.

## Main — cockpit leadership agents and six specialist roles (2026-12-24)
- Target branch: `main`.
- Implementation commits: `31f1489bd54ed672434042415a4d4d85692c122d` (App workflow and roles), `fac3a4721187edc95fb42574af87d9e6b899a2f2` (cockpit avatars and room labels).
- Added three interactive cockpit role avatars mapped to left, centre and right workstation selection: Executive & Planning, CEO, Research & Data.
- Renamed six specialist rooms while preserving stable room IDs, room coordinates and movement/navigation contracts: Content & Education, Media Production, Social & Communications, Web & Technology, Client & Projects, Quality Assurance.
- Updated role selection, workflow labels, specialist briefs, admin roster and Agent counts.
- Checkpoint: `docs/checkpoints/2026-12-24-main-cockpit-leadership-six-specialists.md`.
- CI for the App commit was in progress when recorded; verify a successful run for the final main HEAD before claiming validation.
- No cockpit geometry, room positions or camera values changed. Cockpit avatars are UI role representations, not separate verified AI runtimes.
- Do not merge PR #22: its feature branch diverged from main and includes unrelated commits. Close that draft PR. Rollback: revert implementation commits above; prior main HEAD `25b5e80b7681ecc047a6c8afdd54e543adc01f00`.

## Web NORMAL stale pairing poll fix — exact-head CI PASS — 2026-12-23
- Active branch: `feature/web-normal-chatgpt-runtime`.
- Validated code commit: `d39d25c53cfed237d91105ba5f117d3e315c5ee2`.
- Windows workflow run #254 / `51148768671`: SUCCESS. Frontend install/build, Rust setup/formatting, and Windows Desktop Task Store tests all passed.
- Immutable CI checkpoint: `docs/checkpoints/2026-12-23-web-normal-stale-pair-poll-ci-pass.md`.
- Previous code-fix checkpoint: `docs/checkpoints/2026-12-23-web-normal-stale-pair-poll-fix.md`.
- This is CI/build verification only; no ChatGPT OAuth/inference runtime or credentials are implemented. PR #19 remains Draft/unmerged. Main and production remain unchanged; no Pages deployment.
- Next: continue with the authorized Web NORMAL runtime path; do not fake account connection or store ChatGPT tokens in a managed remote vault.
- Rollback: revert `d39d25c53cfed237d91105ba5f117d3e315c5ee2`.

## Web NORMAL stale Desktop pairing poll fix — 2026-12-23
- Active branch: `feature/web-normal-chatgpt-runtime`.
- Code commit: `d39d25c53cfed237d91105ba5f117d3e315c5ee2`.
- Root cause of failed CI: an orphaned Desktop remote-pairing polling effect still referenced the removed setters `setRemotePendingPair` and `setRuntimeActionMessage`.
- Removed only that obsolete effect; it had no remaining state consumer. Boss task queue, task flow, and 3D office are unchanged.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-web-normal-stale-pair-poll-fix.md` (commit `6c636865a93a1e7598a427567d278369efd72b85`).
- Fresh exact-head Windows + frontend CI must pass; no build success claimed yet.
- No merge, main/production deployment, OAuth client, credentials, or Supabase changes.
- Rollback: revert `d39d25c53cfed237d91105ba5f117d3e315c5ee2`.

- Active branch: `feature/web-normal-chatgpt-runtime`.
- Code commit: `76f1d153569cb6553d2ab4cba7fa89fe837a8521`.
- Diagnosed Windows CI run `51147574266`: frontend TypeScript build failed on eight unused state declarations left after removing the old PC1/PC2 + CODEX settings UI.
- Removed those obsolete declarations only; retained remaining Codex Desktop implementation.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-web-normal-unused-state-fix.md` (commit `8cb5e7a624ed503bca9270debc80d2a9ea91d75b`).
- Exact-head CI is required; do not claim build success yet.
- No main/production deployment, OAuth client, credentials, or Supabase changes.
- Rollback: revert `76f1d153569cb6553d2ab4cba7fa89fe837a8521`.
 
## Web NORMAL connection-center UI — 2026-12-23
- Active branch: `feature/web-normal-chatgpt-runtime`.
- UI commit: `4f8719c480011885146deed2bcbc2996b35083f3`.
- Replaced the web Settings panel's PC1/PC2 + CODEX runtime lanes with one Web NORMAL · ChatGPT Account panel. It shows the exact missing prerequisites and links to official SIWC client registration.
- Boss NORMAL submission remains blocked/fail-closed until a supported authenticated runtime exists; no fake Connected or Running state.
- Preserved the 3D office, Boss queue and Desktop CODEX code. No production deployment, OAuth client, secrets, Supabase changes, or real inference.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-web-normal-connection-center-ui.md` (checkpoint commit `ca70a98afed0f531adff5a1a477bd146df8ce91a`).
- CI for the exact UI commit must be verified before claiming build success.
- Next: obtain the OpenAI client registration/eligibility and clarify whether AVP qualifies for the open-source local ChatGPT plan-usage flow or approved hosted web plan usage; then implement only the authorized runtime.
- Rollback: revert `4f8719c480011885146deed2bcbc2996b35083f3`; main remains unchanged.
 
## Web NORMAL ChatGPT runtime architecture — 2026-12-23
- Active branch: `feature/web-normal-chatgpt-runtime`, based on `main` at `68c051ca88ffa2889996b313a69322e45cfcffa6`.
- Added architecture: `docs/WEB-NORMAL-CHATGPT-RUNTIME.md`.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-web-normal-chatgpt-runtime-architecture.md`; checkpoint commit `fcbc2aab8f0d2dad39e2c9e617065d0abd9b0203`.
- Requirement: web NORMAL, user connects their own ChatGPT account, no Doãn PC1/Tuấn PC2 dependency.
- Inspected AVP Supabase project `qqfjfqykdiiwxznlaspg`: ACTIVE_HEALTHY, zero Edge Functions, zero public tables.
- Blocker: no SIWC OAuth client/callback or approval for hosted ChatGPT plan usage. Official SIWC website integration is currently limited to selected commercial partners; remotely hosted plan-usage apps require approval. Terms restrict persistent token storage to local/user-controlled storage.
- No credentials or tokens were created/stored. No Supabase function or schema deployed. No production code/main/Pages deployment changed.
- CI: not run; documentation-only.
- Next: obtain OpenAI eligibility and exact OAuth registration/runtime authorization, then implement the approved adapter and real Responses API acceptance test. Never add a managed token vault or fake Connected state as a workaround.
- Rollback: branch is isolated; close its draft PR or revert branch commits. Main remains unchanged.

## Preview 3 Windows installer build — 2026-12-23
- Actions run `51138904462` SUCCESS on source commit `0c3b1f9be1e8a461785f50933620537023dcc757`; both installer assets uploaded.
- Release `desktop-preview-3`: https://github.com/anhvanphongmaster/avp-ai-office/releases/tag/desktop-preview-3 (GitHub metadata says published prerelease, `draft=false`).
- EXE `AVP.AI.OFFICE_0.1.0_x64-setup.exe` (3,537,287 bytes), SHA-256 `ded16d10de5cbfa365d3943c10400c5af6c59f8a1cd38c1a08f3fde54fc0827d`.
- MSI `AVP.AI.OFFICE_0.1.0_x64_en-US.msi` (4,562,944 bytes), SHA-256 `3d659c637e0bf6d43269506ddc0052f51c93193f63ae3450e31c1d36c9c8f915`.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-preview3-installer-build-success.md` (commit `e111700c4fe02ac48fda001d2ca589ea488a65a6`).
- Note: actual release is published despite intended Draft default; correct expression before next build. Do not delete this prerelease without approval.
- Next: user installs and smoke-tests both Doãn PC1 and Tuấn PC2. Build success does not prove runtime connection or two-PC task execution.

## Desktop installer draft-input fix — 2026-12-23
- Failed run `51138509757` was diagnosed from its job log: Tauri Action rejected `releaseDraft` because push-triggered workflow runs have no `inputs.draft` value (null), not a boolean.
- Fixed `.github/workflows/desktop-windows-installer.yml`: `releaseDraft: ${{ inputs.draft != false }}`. Push builds now default to Draft; manual dispatch can explicitly choose false.
- Fix commit: `0c3b1f9be1e8a461785f50933620537023dcc757`.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-desktop-installer-draft-input-fix.md` (commit `872c1a24116f45f447de294e284361ed07ff8980`).
- New push-triggered Actions run is expected from the checkpoint/handoff commits; check live run state before claiming success.
- Installer assets are not yet verified. Do not share a download link until EXE/MSI assets exist and are inspected. Both physical PCs still require smoke tests.
- Rollback: revert fix commit `0c3b1f9be1e8a461785f50933620537023dcc757`.

## Runtime Connection Center UI — merged to main (2026-12-23)
- PR #16: https://github.com/anhvanphongmaster/avp-ai-office/pull/16 — merged (squash).
- Validated PR head: `868dd9b3a5687b7ed379ea6a6de895823da305db`; merge commit: `7705bbfbdb37f475544b36aa605f42514cf8627d`.
- Exact-head CI PASS: Windows Desktop run `51123976089`; Boss Core UI/frontend build run `51123976002`.
- Runtime Connection Center is now on main. Settings shows NORMAL Doãn PC1 primary / Tuấn PC2 contingency and CODEX Tuấn PC2 primary / Doãn PC1 contingency, confirmation dialog, machine identity/status, Desktop pairing code and explicit approval controls.
- Preserves Boss task flow and 3D office scene.
- Not yet proven/implemented: authenticated cross-PC heartbeat, remote task dispatch, distributed leases/fencing, physical two-PC/Tailscale operation. NORMAL remains blocked pending supported signed-in ChatGPT adapter. CODEX connect opens only local Desktop session; it does not prove peer-PC connectivity. No automatic failover.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-runtime-connection-center-merged.md` (checkpoint commit `67ae8cf8c5c8dfc101558a14c422b71c56b8520a`).
- Deployment: merge verified; GitHub Pages deployment still requires separate verification. Do not claim production web updated until Pages workflow succeeds.
- Rollback: revert merge commit `7705bbfbdb37f475544b36aa605f42514cf8627d`; pre-merge main `d752b5e3e9b7a7c9f0c2c2ca70071558ffeb5823`.
- Next: verify Pages deployment workflow for main push, then hard-refresh and visually verify production URL.

## Runtime Connection Center UI — validation pending (2026-12-23)
- Branch: `feature/runtime-connection-center-main`, based on production main after PR #15 merge.
- App commit: `ee24816296222c2eb19d5399cce2dedea184088c`; styles commit: `acf919731384c46d4d3450f7ba7d2976327da437`.
- Settings page now focuses on runtime connection: NORMAL Doãn PC1 primary / Tuấn PC2 contingency; CODEX Tuấn PC2 primary / Doãn PC1 contingency; explicit confirmation modal; machine identities; one-time pairing code and approval UI.
- Preserves Boss task flow and 3D office scene. No auto failover. Machine status stays unverified without real heartbeat. NORMAL remains blocked pending supported signed-in adapter; CODEX connect only opens local session on the current Desktop.
- Checkpoint: `docs/checkpoints/2026-12-23-runtime-connection-center-ui.md` (commit `54524db8b8a22691d1fdfdbbca0cb0bb2b4f1127`).
- Validation: no push workflow run returned; PR exact-head Windows CI/frontend build must pass before merge.
- Next: open focused PR to main, run CI, fix failures, then merge only after exact-head validation.

## Latest production integration — PR #15 merged (2026-12-23)
- PR #15 merged to `main`: https://github.com/anhvanphongmaster/avp-ai-office/pull/15.
- Merge commit: `bcedbbbac0d4c5785c0683536ed4976bb1a2e69d`; validated PR head: `4c7da23abf957b09cbc27e024d23b703f80f3989`.
- Exact-head Windows CI run `51121916793` SUCCESS: frontend install/build, Rust formatting and Windows Desktop Task Store tests all passed.
- Immutable post-merge checkpoint: `docs/checkpoints/2026-12-23-pr15-merged-to-main.md`, committed as `2ff1be77bc6b5db53e877f56184ab8108524c8b0`.
- Integrated runtime foundation while preserving production App/styles and 3D scene. This is not proof of two physical PCs, authenticated cross-PC execution, an approved ChatGPT Normal adapter, remote task API, or failover. Remote task API remains disabled; Normal unavailable; no automatic failover.
- Rollback: revert merge commit `bcedbbbac0d4c5785c0683536ed4976bb1a2e69d` (pre-merge main `2ab682bd901fe8b7faf05a54f7842efd7ca4511c`).
- Next action: port Runtime Connection Center UI as a focused change on current main without replacing `src/App.tsx`, `src/styles.css`, or the 3D scene wholesale; then implement authenticated pairing/heartbeat and supported runtime integration.

## Focused production integration PR #15 — 2026-12-23
- PR #15: https://github.com/anhvanphongmaster/avp-ai-office/pull/15, base `main`, head `integration/runtime-foundation-from-main`, integration commit `d0d05a785dcc940a41cbde2a7b377e737d0e2e88`.
- Based directly on main SHA `2ab682bd901fe8b7faf05a54f7842efd7ca4511c`; preserves current 3D office scene and production UI. Staging App.tsx/styles.css intentionally excluded because they overlap newer production UI.
- Includes desktop task-service native foundation, bridge/remote access/runtime orchestrator/task store, contracts, PhoneControl component, Windows CI workflow and security notes.
- Real two-PC pairing, ChatGPT runtime, cross-PC execution, leases and failover are not yet proven. Remote task control remains disabled; NORMAL unavailable until approved signed-in adapter; no automatic failover.
- Await exact-head Windows/frontend/Rust CI before merge.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-focused-main-integration-pr15.md` (commit `ea25b55125ac1436a695c3aeff03c65b393930ca`).
 
## Main integration PR #14 blocked — 2026-12-23
- Draft integration PR: https://github.com/anhvanphongmaster/avp-ai-office/pull/14, base `main`, head `feature/unified-control-plane-validation-base-v7`.
- GitHub reports `mergeable=false`; not merged and no production deployment.
- Main HEAD `2ab682bd901fe8b7faf05a54f7842efd7ca4511c`; staging HEAD `491058d3959f78a7cc105a03a927354de7f8e44c`; merge base `810f8ab04fec8062e5c861f7b7cc266b51f04c2f`.
- Divergence: 73 commits staging-only, 37 commits main-only.
- Five overlapping paths need three-way resolution: `docs/AI-RUNTIME-ARCHITECTURE.md`, `docs/MOBILE-DESKTOP-BRIDGE-CONTRACT.md`, `docs/PROJECT-HANDOFF.md`, `src/App.tsx`, `src/styles.css`.
- Preserve main-only `src/office/OfficeScene.tsx`, Boss UI validation workflow and all production UI checkpoints. Do not replace main tree with staging tree or choose one side wholesale for App/styles.
- No PR #14 CI runs returned at checkpoint. Full Windows + frontend CI required after conflict resolution.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-main-integration-pr14-conflict-analysis.md` (created in commit `545cadf900aa7e3ccc94341699ed2c9fd1dee1aa`).
- Next: create an integration branch from main, three-way merge staging changes while preserving main-only changes, run CI, then update PR #14 to that integration branch. Do not merge/deploy before clean CI.
 
## PR #13 merged — dual-machine runtime orchestration (2026-12-23)
- PR #13: https://github.com/anhvanphongmaster/avp-ai-office/pull/13 — MERGED by squash into `feature/unified-control-plane-validation-base-v7`, not main.
- Merge commit / current branch HEAD at merge: `62d0d974c83dae9390bcda6647cc05df12560e94`.
- PR head validated: `b80474d554d677dbd1ee2dbdaa21932c255579fd`; Windows CI succeeded on that exact SHA for push run `51119314975` and pull_request run `51119336312`.
- Checkpoint: `docs/checkpoints/2026-12-23-pr13-dual-machine-runtime-merged.md` (checkpoint commit `430de129e695448e84860cc7b67d3a02a01d8496`).
- Implemented/merged: dual NORMAL/CODEX lane routing policy, Runtime Connection Center and confirmation UI, NORMAL default, fail-closed NORMAL submission guard, and related native bridge/task-store changes.
- Not implemented: signed-in ChatGPT runtime adapter; cross-PC authenticated heartbeat/readiness; distributed leases/fencing and shared durable state; peer-PC CODEX execution; real failover/failback; runtime-loss agent freeze/Boss warning; physical two-PC/Tailscale validation.
- Safety: Phone task API remains disabled. NORMAL submission must remain blocked until an approved supported signed-in adapter is implemented and verified. Do not claim real dual-PC runtime execution.
- Production: `main` was unchanged; last verified main HEAD before this merge was `2ab682bd901fe8b7faf05a54f7842efd7ca4511c`. No Pages deployment claimed.
- Integration blocker: staging base `feature/unified-control-plane-validation-base-v7` was divergent from main (70 commits ahead, 37 behind before PR #13 merge). Do not merge this staging branch wholesale into main. Create a dedicated integration branch, reconcile/review dependencies and conflicts, then run CI on the exact resulting SHA and open a separate PR to main.
- Related PRs #12 and #7 remain open Draft. PR #13 head included the PR #12 implementation plus eight later commits; PR #12 was not closed by this merge.
- Rollback: revert squash commit `62d0d974c83dae9390bcda6647cc05df12560e94` on the staging branch; pre-merge branch HEAD was `9ad296b688de617e96f05f098f33b7186b69f863`.
 
## Desktop Task Service Phase 2 — revised split-pool contract (2026-12-22)
- Active work branch: `feature/desktop-task-service-phase2`; based on `feature/desktop-task-store-phase1` at `30d0208f973a54f54dd624109c865ad9fae72d68`.
- Latest code commit: `321fb2821dc4be67971fe5fe98050a0d558c5ac9`; fresh Windows CI required.
- Checkpoints: `docs/checkpoints/2026-12-22-task-service-phase2-capacity-contract.md`; `docs/checkpoints/2026-12-22-task-service-phase2-mode-policy.md`; `docs/checkpoints/2026-12-22-task-service-phase2-split-pool-validation.md`; `docs/checkpoints/2026-12-22-task-service-phase2-rustfmt-correction.md`; `docs/checkpoints/2026-12-22-task-service-phase2-waitlist-transitions.md`; `docs/checkpoints/2026-12-22-task-service-phase2-native-per-task-operations.md`.
- Updated Phase 2 contract, Mobile/Desktop bridge contract, AI runtime architecture and security review.
- User-confirmed admission limits: Normal 5 + Codex 3 = 8 theoretical admitted active tasks. Current execution slots remain Normal 0 (runtime unavailable), Codex 1 (serialized app-server).
- Over-capacity tasks are held in bounded `waiting_capacity`, not admitted/running, and never silently auto-start.
- Scheduler design: one global priority task; checkpoint-and-park rather than assumed process freeze; dependency-aware subtasks; per-agent locks; durable/idempotent handoffs; ETA range/confidence from measured data.
- Web Codex: remote typed task intent through authenticated paired Desktop bridge; process and credentials remain Desktop-local. Pairing/bridge not implemented.
- Native per-task create/update operations added; admission checks execute under the store mutex, overflow becomes `waiting_capacity`, React Desktop now diffs individual tasks, and full-snapshot save IPC is no longer registered. Update still accepts a complete task record; see latest checkpoint for remaining hardening.
- Rust + React code changed in `src-tauri/src/task_store.rs`, `src-tauri/src/lib.rs`, and `src/App.tsx`. CI run `51056571426` targets predecessor `5b5ec140...`, not latest HEAD. No deployment.
- Next: verify CI for latest HEAD; add Windows tests for atomic create/admission; narrow per-task update into field-specific intents; then implement the authenticated phone bridge.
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


## Windows Desktop installer pipeline — 2026-12-23
- Added manual Windows installer release workflow: `.github/workflows/desktop-windows-installer.yml`.
- Workflow commit: `fbbd0ec257cd2b8973bd1199f307748abfbce331`.
- Builds NSIS EXE and MSI from main using Tauri Action; release defaults to draft and prerelease.
- Immutable checkpoint: `docs/checkpoints/2026-12-23-desktop-installer-workflow.md` (checkpoint commit `a2056cf386ccdc8e11aaa681447513fa2188cc74`).
- No Preview 3 built yet. Next: dispatch with tag `desktop-preview-3`, verify assets/checksums, then physical smoke test on both PCs. Do not treat build CI as two-PC validation.


## Preview 3 initial build trigger — 2026-12-23
- Installer workflow updated to trigger on its main-branch workflow-file push and manual dispatch; default tag `desktop-preview-3`, draft prerelease.
- Workflow commit: `a1f9b2f02adac22a17d17eb3abff779d54962e4c`.
- Checkpoint: `docs/checkpoints/2026-12-23-desktop-preview3-build-trigger.md` (commit `1698cacc1fd3c069ea3627adddd379c38a3a94b6`).
- Awaiting Actions result and EXE/MSI asset verification; physical testing on both PCs remains outstanding.


## Architecture and product documentation v0.2 review package — 2026-12-23
- Review branch: docs/avp-architecture-v0.2-review (based on main d12a8ce2bb8d53661fb4d43a9c90346450ed2d1e).
- Added eight reconstructed v0.2 documents under docs/architecture-v0.2/ plus an index and conflict/reconciliation table.
- Status: OWNER REVIEW REQUIRED. Documentation only; no application code, database, runtime, 3D scene or deployment changed.
- Approved logical architecture carried forward: Shared Platform — Isolated Logical Agents — Pluggable Runtimes.
- Runtime baseline in this review package: Codex Desktop and OpenAI API, one runtime per Task, no automatic fallback. Availability, account, model, cost and data policy still require validation.
- Existing statements about Supabase, Normal runtime, bridge, task capacity and department count are explicitly marked for reconciliation; legacy docs have not been deleted or silently rewritten.
- CI/build: not run; documentation-only branch. Production: unchanged.
- Immutable checkpoint: docs/checkpoints/2026-12-23-architecture-v0.2-review-package.md.
- Next: Owner reviews the package and confirms/rejects open decisions. Do not start implementation until review is complete.


## Finalized v0.2 review package — 2026-12-23
- Added formal ADR-001 record at docs/architecture-v0.2/ADR-001-shared-platform-isolated-agents-pluggable-runtimes.md.
- Added the ADR link to the package index and clarified that personal accounts may be used when terms/access permit; enterprise account is not a default prerequisite.
- Latest immutable checkpoint: docs/checkpoints/2026-12-23-architecture-v0.2-review-final.md.
- Review package remains documentation-only and OWNER REVIEW REQUIRED; no application code or deployment changes.

## Main — temporary Agent movement hold and direct avatar selection (2026-12-24)
- Target branch: `main`.
- Implementation commits: `5351e86ca4d7ba649f4ceb248054d8a2fcb32560` and `60eb6f7e72bb0b748a29665dc8b188095374e4e7`.
- All six department Agents are held at the former chair positions, nudged toward their workstations; the Desk chair assembly is removed.
- Quality Assurance, Content & Education, and Media Production face 180 degrees toward their workstations.
- Room-level click selection removed. Agent avatars own selection, with a larger invisible head hit target. This interaction model remains attached to the Agent itself if it is moved later.
- Menu mode hides all Agent labels and omits the Boss globe/Hub.
- Movement frame logic is suspended by a temporary hold. Visual handoffs, roaming, cleaning routes, and movement-driven simulation progression are paused until new movement rules are approved.
- Immutable checkpoint: `docs/checkpoints/2026-12-24-agent-stationary-direct-selection.md` (commit `de03df0845e972671e126a897daa17708f36a69c`).
- CI exact-head: Windows run `51479886426` in progress; Pages deployment run `51479886443` queued at time of recording. Verify both before claiming validation/deployment success.
- Rollback: revert `60eb6f7e72bb0b748a29665dc8b188095374e4e7` then `5351e86ca4d7ba649f4ceb248054d8a2fcb32560`.

## Main — north-wing Agent facing transform correction (2026-12-24)
- Correction commit: `0ac574d2f74e74343421452de3d0a83646efcae8`.
- Removed duplicate parent-group rotation during the stationary hold. The nested Robot now applies the 180-degree north-wing facing exactly once.
- Immutable correction checkpoint: `docs/checkpoints/2026-12-24-agent-facing-transform-correction.md` (commit `cb0e64a9605d8ae0558a4d9cde747c0e3a748ebc`).
- Exact correction-HEAD CI runs: Windows `51479970633` and Pages `51479970327`, queued when recorded. Verify current run state; do not claim deployment/validation until successful.

## Main — stationary Agent UI Pages deployment verified (2026-12-24)
- GitHub Pages deployment run `51480002209`: SUCCESS; build, artifact upload, and deploy completed.
- Deployment source main commit: `7f4d95709afab9dc5ff189210653f4c258772559`.
- Production URL: https://anhvanphongmaster.github.io/avp-ai-office/
- Windows validation run `51479970633` on code commit `0ac574d2f74e74343421452de3d0a83646efcae8`: frontend build, Rust setup and Rust formatting passed; Windows Desktop Task Store tests were still running at checkpoint time.
- Immutable deployment checkpoint: `docs/checkpoints/2026-12-24-agent-ui-pages-deployed.md` (commit `7cc49e4fa66860e5d05e2deb47a41034b3a6c308`).
- Visual browser QA remains pending; verify the deployed scene in a hard refresh before considering the UI visually accepted.

## Main — refine six Agent positions to former chair centres (2026-12-24)
- Code commit: `7efd8d497297583a3d2e322dabc99c175b528855`.
- Refined north/south workstation offsets to +0.31 / -0.41 so each Agent stands at the former chair footprint, only slightly closer to the desk.
- Immutable checkpoint: `docs/checkpoints/2026-12-24-agent-chair-position-refinement.md` (commit `8f560b16eb41519251e46f1e2a0464519b8d58a9`).
- The prior Pages run `51480002209` succeeded for the previous position revision; this small position refinement needs its own Pages deployment before the final live position can be claimed.
- Windows validation for the earlier corrected facing commit remains in progress; check the latest exact-code run after this position change.

## Main — remove cockpit brand title (2026-12-24)
- Code commit: `0f638fb27f4ca87b67a65c9dd6425afcf1d55011`.
- Removed only the visible `AVP · DEEP SPACE OPERATIONS` text from the cockpit. Preserved the empty hidden Drei `Html` node to avoid regressing Robot HTML labels.
- Agent names, labels, role names, Robot components, and click handlers were not edited.
- Immutable checkpoint: `docs/checkpoints/2026-12-24-remove-cockpit-brand-title.md` (checkpoint commit `c063fbda038f9831faf32422ab00ae33770587ac`).
- Exact-commit CI and Pages deployment are pending verification; do not claim live deployment until Pages succeeds. Visual QA remains pending.
- Rollback: revert `0f638fb27f4ca87b67a65c9dd6425afcf1d55011`; previous main HEAD `fbf07e732df26c0264a1f42db0685bced6f11bdc`.