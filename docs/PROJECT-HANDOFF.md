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

## Current approved two-PC hardware deployment (user-confirmed, 2026-12-22)
- Tuấn (PC 2 — Lenovo 20Q1S3RK00): normal primary AVP runtime and Codex machine. Screenshot-observed: Intel Core i5-8365U, 16 GB DDR4-2667, Intel UHD 620, Toshiba M.2 256 GB SSD (238 GB shown; 74 GB used), Windows 10.
- Doãn (PC 1 — ASUS K45VD): standby/failover machine. Screenshot-observed: Intel Core i5-3210M, 8 GB DDR3, NVIDIA GeForce 610M 2 GB + Intel HD 4000, PNY CS900 120 GB SSD (112 GB shown; 56 GB used), Windows 10.
- Tuấn is primary during normal operation. Doãn may take over only after Tuấn is verified unavailable, Doãn passes readiness checks and the user explicitly approves.
- No automatic failover, no automatic failback, and no failover merely from one missed heartbeat. No response to the prompt means remain paused.
- Exactly one logical global task queue and one active writer/coordinator. Require an exclusive lease and fencing epoch/token so a recovered Tuấn cannot write concurrently after Doãn takes over.
- Reconcile durable task state before takeover; uncertain in-flight work becomes interrupted/needs_review and is not automatically replayed.
- Doãn's AVP runtime/Codex installation, sign-in, compatibility and readiness are not yet verified. Do not offer it as an executable fallback until checks pass.
- Display aliases are Tuấn / Doãn; technical IDs are primary_pc / standby_pc. See docs/architecture/TWO-PC-NAMING-CONVENTION.md.
- Private Tailscale only; no public ingress, Funnel, port forwarding, public RDP, arbitrary shell/filesystem endpoint or raw Codex app-server proxy. Credentials remain local to each machine.
- The older normal-coordinator/Codex-worker topology is historical; the current approved design is primary + consent-based standby failover.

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
1. Continue isolated Task Store Rust syntax/formatting repair on feature/task-service-rust-syntax-fix. Run 51077266519 failed at rustfmt after frontend build passed. Correct the two exact formatter diffs, then require frontend build, rustfmt and Windows Rust tests to pass before review/merge. Draft PR #7 targets a temporary base at the exact Phase 2 implementation commit.
2. Replace complete-record desktop_tasks_update with field-specific native intents and runtime-authoritative state transitions.
3. Implement safe cancellation, runtime claim/result authority and restart recovery.
4. Design and test single-writer lease/fencing and durable state replication before any failover implementation.
5. Add verified failure detection and explicit user consent prompt; Doãn takeover only after readiness checks.
6. Add authenticated Web/iPhone bridge only after pairing, session lifecycle, origin validation, revocation and negative tests pass.
7. Validate local runtime/Codex lifecycle on Tuấn and fallback readiness on Doãn; physical failover tests are separate from CI.
8. Resolve Normal runtime provider eligibility/licensing before integrating any provider.

## Machine naming
- Tuấn = PC 2 primary in normal operation (Lenovo i5-8365U / 16 GB).
- Doãn = PC 1 standby/failover only after verified outage, readiness checks and explicit user approval (ASUS i5-3210M / 8 GB).
- Technical IDs: primary_pc and standby_pc. See docs/architecture/TWO-PC-NAMING-CONVENTION.md.

## Latest audit
- Desktop Task Service shared-load audit: `docs/audits/2026-12-22-desktop-task-service-shared-load-audit.md`.

## Latest checkpoint
- Consent-based two-PC failover decision: docs/checkpoints/2026-12-22-consent-based-two-pc-failover.md.
- Task Store Rust syntax repair: `docs/checkpoints/2026-12-22-task-store-rust-syntax-repair.md`.
- Tuấn Codex / Doãn ordinary-chat-only role: `docs/checkpoints/2026-12-22-tuan-codex-doan-chat-only.md`.
- Machine aliases Tuấn / Doãn: `docs/checkpoints/2026-12-22-machine-aliases-tuan-doan.md`.
- Task Service shared-load audit: `docs/checkpoints/2026-12-22-task-service-shared-load-audit.md`.
- Two-PC shared-load topology: `docs/checkpoints/2026-12-22-two-pc-shared-load.md`
- Previous two-PC topology (historical): `docs/checkpoints/2026-12-22-two-pc-runtime-topology.md`
- Boss AI Core Normal Runtime: `docs/checkpoints/2026-12-22-boss-ai-core-normal-runtime.md`
- Phone Control UI PR: `docs/checkpoints/2026-12-22-phone-control-ui-pr.md`
- Task Service Phase 2 contract: `docs/checkpoints/2026-12-22-task-service-phase2-contract.md`
- Task Store Phase 1 CI pass: `docs/checkpoints/2026-12-22-task-store-phase1-ci-pass.md`
- Checkpoint template: `docs/checkpoints/CHECKPOINT-TEMPLATE.md`


## Latest update — Tailscale and Task Store (2026-12-22)
- User-confirmed: Tuấn / PC 2 and Doãn / PC 1 successfully ping each other's Tailscale IP in both directions. This proves reported tailnet IP reachability only; it does not prove an AVP bridge, application authentication, heartbeat, task synchronization or failover.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-tailscale-bidirectional-connectivity-task-store-compile-fix.md`, commit `08bec0337216b7856df661e9bad6c8c424691e73`.
- Task Store isolated code branch: `feature/task-service-rust-syntax-fix`.
- Latest code commit: `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a`; fixed one Rust E0277 comparison error after run `51081222797` showed frontend build PASS and rustfmt PASS but Windows Rust tests failed to compile.
- CI for the latest code commit has not yet been observed; do not claim the Task Store fix is green or merge PR #7.
- No production deployment, merge, UI, 3D scene, or Tailscale Serve exposure was performed.
- Next action: obtain a Windows CI run for `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a` and require frontend build, rustfmt and Windows Rust tests to pass. Then finish Task Store state/intent semantics before implementing authenticated, read-only machine health over Tailscale.
- Security remains unchanged: Tailscale private network only; no Funnel, public port forwarding, public RDP, arbitrary shell/filesystem endpoint, or raw Codex app-server exposure. Primary/standby consent, single-writer lease/fencing and no automatic failover/failback remain mandatory.
- Rollback: revert code commit `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a` on the isolated code branch; checkpoint/handoff changes are documentation-only.


## Latest update — Task Store Windows CI PASS (2026-12-22)
- Windows validation run #61: `51086324533`, job `windows`, conclusion SUCCESS.
- Verified steps: frontend dependencies PASS; frontend build PASS; Rust setup PASS; Rust formatting PASS; Windows Desktop Task Store tests PASS.
- Tested code commit: `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a` on `feature/task-service-rust-syntax-fix`.
- Immutable checkpoint: `docs/checkpoints/2026-12-22-task-store-windows-ci-pass-and-intent-api-next.md`, commit `2869adbacb450c20c1c120bac9c91bae0f3bd4b1` on `feature/two-pc-shared-load`.
- Important limitation: CI validates the current Task Store tests only. `desktop_tasks_update(task: Value)` still permits complete-record replacement; native runtime is not yet authoritative for field-level task transitions.
- Next: design and implement field-specific native task intents with transition guards, then test cancellation, stale updates, restart/recovery and duplicate claims. Only after that proceed to authenticated read-only health/heartbeat over Tailscale, then lease/fencing and consent-based failover.
- No merge, deployment, production change, UI change, 3D scene change, Tailscale Serve or public exposure.
- Security/failover rules remain unchanged: PC2 Tuấn primary; PC1 Doãn standby only after verified failure, readiness and explicit user approval; no automatic failover/failback; one writer with lease/fencing.


## Latest update — Native Task Intent API contract (2026-12-22)
- Windows CI run #61 `51086324533` completed SUCCESS for code commit `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a`: frontend build, Rust formatting and Windows Task Store tests all PASS.
- PR #7 remains open and unmerged. Do not merge without explicit approval.
- Source audit confirms `desktop_tasks_update(task: Value)` remains renderer-facing and replaces complete records. `src/App.tsx` currently calls it for startup recovery and state-diff persistence; startup recovery must move to native code.
- New contract: `docs/DESKTOP-TASK-INTENT-API-CONTRACT.md`, commit `9ad296b688de617e96f05f098f33b7186b69f863` on `feature/task-service-rust-syntax-fix`.
- Contract-only checkpoint: `docs/checkpoints/2026-12-22-native-task-intent-api-contract.md`, commit `0fe254f32562f14753ed7e0c08ee2f76f637e002` on `feature/two-pc-shared-load`.
- Next implementation: native field-specific intents; private scheduler/runtime claim and result operations; startup recovery moved out of React; renderer full-record update IPC removed; Codex turn correlation; Windows CI and Desktop regression tests.
- No bridge, network listener, Tailscale Serve, Funnel, queue replication, failover implementation, merge or production deployment. UI and 3D scene remain untouched.


## Latest update — Unified task intents v1 implementation (2026-12-22)
- Implementation branch: `feature/unified-control-plane-v1`; base `9ad296b688de617e96f05f098f33b7186b69f863`.
- Latest implementation HEAD: `9160e8d7537d0e29e0109b260b6972c9ee913a71`.
- Added native task prioritization and cancellation intent APIs, including `cancel_requested` semantics for running tasks; wired Desktop task controls to these native intents.
- Added cancellation-state validation and tests.
- Windows CI for latest HEAD run `51089111212` was queued when recorded; do not claim green until this exact SHA passes frontend build, rustfmt and Windows tests.
- The unified Web/iPhone/Desktop control plane is NOT complete yet: existing phone UI remains separate, authenticated Desktop bridge/pairing/remote endpoints are not implemented, and renderer full-record update remains for other lifecycle paths.
- No merge, deployment, Tailscale Serve, Supabase task replication, two-PC replication or failover.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-unified-task-intents-v1.md`.
- Next: verify CI on latest HEAD; then complete native runtime lifecycle and integrate the existing phone control UI through the authenticated Desktop bridge so Web/iPhone/Desktop operate the same queue.


## Latest update — Unified control surface + Codex task correlation (2026-12-22)
- Implementation branch: `feature/unified-control-plane-v1`; base `9ad296b688de617e96f05f098f33b7186b69f863`.
- Current implementation HEAD: `21e8011e9186e968e89aea9be4aabffe820cbb5f`.
- Integrated the existing PhoneControl UI/client and styles into this implementation branch and added the Web app entry point; Web PC and iPhone now share the same client surface, pending the Desktop bridge.
- Added native task priority/cancel intent APIs; running cancellation requires `cancel_requested` before terminal cancellation.
- Codex events are now tagged with the active AVP task ID; frontend completion/failure updates only the correlated task rather than every running Codex task.
- Windows validation run #83 (`51090106797`) is in progress for current HEAD. Prior CI failures were formatting/JSX syntax and were corrected; do not claim current HEAD green until run #83 passes.
- Critical: Desktop bridge/pairing/auth/revocation/HTTP endpoints are still NOT implemented. Phone client is integrated but cannot pair/control end-to-end yet. Full-record renderer update and renderer-driven recovery also remain.
- No Tailscale Serve/Funnel, Supabase task replication, PC-to-PC replication/failover, merge, or production deployment.
- New checkpoint: `docs/checkpoints/2026-12-22-unified-control-surface-codex-correlation.md`.
- Next: validate CI; finish native lifecycle; implement secure loopback bridge and pairing; then validate one shared queue from Web PC/iPhone to PC2.


## Follow-up — Unified control plane implementation (2026-12-22)
- Code branch `feature/unified-control-plane-v1`, current HEAD `4a9e27c267a381e67b0bae5d91d32f6b95867446`.
- Integrated PhoneControl UI/client into the Web app; same control surface is now present in the Web PC and iPhone browser builds, pending the Desktop bridge.
- Native priority/cancel intent commands are wired into Desktop task controls. Running cancellation requires `cancel_requested` before terminal cancellation.
- Codex turn events carry the AVP task ID; frontend lifecycle updates now target only the correlated task.
- Windows CI for current HEAD run `51090430306` was queued. Previous run `51090106797` built the frontend successfully but failed rustfmt; subsequent formatting fixes were committed. Do not claim green until the exact current HEAD passes.
- Bridge, pairing/approval, session/revocation, remote HTTP endpoints, native startup recovery, renderer full-record update removal, Supabase shared projection and Tailscale Serve are still outstanding. The integrated remote UI is not yet operational end-to-end.
- No deployment, merge, Funnel, PC-to-PC replication or failover.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-unified-control-plane-implementation-followup.md`.
- Next: validate CI, implement the authenticated loopback bridge, then connect Web PC/iPhone to PC2's one authoritative queue.


## Latest update — Native Task Store startup recovery (2026-12-22)
- Code branch: `feature/unified-control-plane-v1`.
- New code HEAD: `0128415811f23ead78691673bd9d05690c463151`.
- Moved recovery of persisted `running` and `cancel_requested` tasks into native `DesktopTaskStore::open`. Recovery marks them `interrupted`, appends a recovery note and persists a new snapshot revision before exposing tasks to React.
- Removed renderer-owned startup recovery and the startup-path call to `desktop_tasks_update`.
- Added a Windows-only regression test for both in-flight states, durable reopen and idempotent recovery.
- Windows CI run #86 `51090430306` passed frontend build, Rust formatting and Windows Task Store tests on previous HEAD `4a9e27c267a381e67b0bae5d91d32f6b95867446`; it does NOT validate the new HEAD. New HEAD CI has not yet been observed.
- Immutable checkpoint: `docs/checkpoints/2026-12-22-native-startup-recovery.md`, commit `40e6c8c9dd28e1a221c3af665d5636cf538e754d`.
- Remaining: renderer full-record `desktop_tasks_update(task)` still exists for other lifecycle paths; task creation is still full-record; runtime claim/result authority and narrow native callback boundary are incomplete.
- No bridge, pairing, Tailscale Serve/Funnel, Supabase shared queue, PC-to-PC replication, lease/fencing, failover, merge or production deployment.
- Next: obtain Windows CI for exact HEAD `0128415811f23ead78691673bd9d05690c463151`; then remove renderer full-record lifecycle mutation and move runtime transitions into private native operations before any remote bridge.
- Rollback reference: previous code HEAD `4a9e27c267a381e67b0bae5d91d32f6b95867446`.


## Validation tracking — Draft PR #8 (2026-12-22)
- Created isolated validation base `feature/unified-control-plane-validation-base` at `9ad296b688de617e96f05f098f33b7186b69f863`.
- Draft PR #8: https://github.com/anhvanphongmaster/avp-ai-office/pull/8
- PR #8 head is `feature/unified-control-plane-v1` at `0128415811f23ead78691673bd9d05690c463151`; base is the isolated validation branch, not `main`.
- PR #8 is draft and must not be merged without explicit approval.
- The previous run #86 `51090430306` is SUCCESS only for prior HEAD `4a9e27c267a381e67b0bae5d91d32f6b95867446`.
- No CI run/checks for PR #8's exact head were visible at the time of this update. Recheck PR #8 checks before claiming validation.


## Latest update — Native-owned task lifecycle boundary (2026-12-22)
- Code branch `feature/unified-control-plane-v1`; exact code HEAD `4c7c0b154661374babc05a2314bd352030419f24`.
- Removed renderer-facing full-record `desktop_tasks_update(task)` IPC and the matching Task Store update method.
- Replaced it with `desktop_tasks_patch_simulation`, which is rejected by native code for every non-simulation task.
- Codex task start is now marked running by native `codex_send_prompt`; correlated Codex turn completion/start errors are persisted by native Task Store. React only reloads the authoritative task snapshot.
- Native Task Store owns simulation cancellation semantics; running simulation tasks can become cancelled immediately, while running Codex/local tasks enter `cancel_requested`.
- Added Windows-only tests for non-simulation patch rejection, simulation cancellation, Codex start/finish and recovery.
- Draft PR #9: https://github.com/anhvanphongmaster/avp-ai-office/pull/9; isolated validation base `feature/unified-control-plane-validation-base-v2` at `9ad296b688de617e96f05f098f33b7186b69f863`. PR #9 must not be merged without explicit approval.
- PR #8 was closed as superseded. Its CI run #110 failed the frontend build on the older merge snapshot due to unused helpers; those helpers have been removed on the current branch.
- Windows CI run #115 `51092829048` is running against the exact code HEAD `4c7c0b154661374babc05a2314bd352030419f24`; do not claim green until complete.
- Immutable checkpoint: `docs/checkpoints/2026-12-22-native-task-lifecycle-boundary.md`, commit `5acb857918fba16ddb740e7bb3001c6b826834cf`.
- Remaining: Codex cancellation still records `cancel_requested` but does not yet send correlated `turn/interrupt`; task creation still accepts renderer-supplied full records; local runtime and authenticated loopback bridge are not implemented.
- No Tailscale Serve/Funnel, Supabase shared queue, PC replication/lease/failover, merge or production deployment. 3D office untouched.
- Next: validate exact HEAD; implement safe correlated Codex interrupt; replace full-record create with native-generated identity/time and idempotency; then implement authenticated loopback bridge.
- Rollback reference: previous code checkpoint HEAD `0128415811f23ead78691673bd9d05690c463151`.


## Validation retry — Native lifecycle boundary (2026-12-22)
- Current code HEAD: `fa44c4ec990d821b5c6ccdcf549bc08375ec80ae`.
- Draft PR #10: https://github.com/anhvanphongmaster/avp-ai-office/pull/10, base `feature/unified-control-plane-validation-base-v3`; do not merge without explicit approval.
- Previous PR #9 was closed after run #115 failed only Rust formatting. Frontend build passed on that earlier head. Rust formatting was corrected in current HEAD.
- Windows CI run #118 `51093222660` is running against the exact current HEAD. Do not claim green until frontend build, rustfmt and Windows Task Store tests all pass.
- PR #8 and #9 are closed, unmerged; PR #10 is the active validation PR.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-native-lifecycle-validation-revision.md`, commit `60ee69d913f91cf836056b81b37e0baadd1be7a2`.
- No new production changes. 3D office remains untouched.


## Validation retry — Native lifecycle formatting pass 2 (2026-12-22)
- Current code HEAD: `356db6a55283cda21fdda922dd265dd2abf52b23`.
- Active Draft PR #11: https://github.com/anhvanphongmaster/avp-ai-office/pull/11, validation base `feature/unified-control-plane-validation-base-v4`; do not merge.
- PR #10 closed as superseded. Run #118 passed frontend build but failed Rust formatting on remaining style differences; those exact differences were corrected in current HEAD.
- Windows CI run #121 `51093529896` is running against the exact current HEAD. Do not claim green until frontend build, rustfmt and Windows Task Store tests pass.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-native-lifecycle-validation-pass2.md`, commit `1d21c1884e57c2a14eb060ebec7d0bbc702d5503`.
- No merge, production deployment, bridge or 3D changes.


## Validation retry — Native lifecycle formatting pass 3 (2026-12-22)
- Current code HEAD: `5a99a7501d99091c5b9f811d1d11ddee9f285269`.
- Active Draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12; base `feature/unified-control-plane-validation-base-v5`; do not merge.
- PR #11 closed as superseded. Run #121 passed frontend build but failed rustfmt on two remaining `lib.rs` formatting differences; current HEAD applies those changes.
- Windows CI runs #124 `51093809087` and #125 `51093818992` were both in progress for current HEAD. Verify exact-head results before claiming validation.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-native-lifecycle-validation-pass3.md`, commit `dd253ed126f35c05f3ce5b325a4621d3d9855139`.
- No merge, deployment, bridge, or 3D scene changes.


## Latest implementation — Correlated Codex interrupt (2026-12-22)
- Code branch `feature/unified-control-plane-v1`; exact HEAD `8d1f42f1c61cb063991f6092fb0f6f1d66c25b54`.
- Added an atomic active-turn record pairing AVP task ID with Codex turn ID; no separate-lock task/turn correlation race.
- Captures turn ID from the `turn/start` response and `turn/started` event.
- Added a pending JSON-RPC response dispatcher and a 10-second acknowledgement wait for `turn/interrupt`.
- Desktop cancellation persists `cancel_requested` then interrupts only if requested task ID exactly matches the active task in the same atomic record. No thread-wide fallback. Final terminal state still waits for `turn/completed`.
- If turn ID is not yet available or interrupt acknowledgement fails, task remains `cancel_requested`; UI refreshes native state and allows retry.
- Added tests for wrong-task rejection and missing turn ID; corrected a prior test fixture that incorrectly used simulation mode when testing Codex cancellation semantics.
- Runs #124/#125 passed frontend build and rustfmt but failed 1 test out of 23 due that test fixture mismatch. Current exact HEAD is being validated by Windows CI push run #135 `51094732704`; do not claim green until it completes.
- Draft PR #12 remains unmerged; no production deployment.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-correlated-codex-interrupt.md`, commit `b8b7ea93a19f22196dc0eb26aefaaba78e6c1dc7`.
- Remaining: renderer full-record task creation; authenticated loopback bridge and pairing; Tailscale Serve; Supabase shared queue; PC replication, lease/fencing and failover.
- Next: validate exact HEAD, then implement native task creation intent with native ID/time and persistent idempotency.
- Rollback: previous lifecycle HEAD `5a99a7501d99091c5b9f811d1d11ddee9f285269`.


## Validation retry — Correlated Codex interrupt, rustfmt pass (2026-12-22)
- Exact current code HEAD: `ff4ecff43f4b66904c141cc14bca44a27ee0aaac`.
- Draft PR #12 remains open/unmerged; validation base retargeted to `feature/unified-control-plane-validation-base-v6` at base SHA `9ad296b688de617e96f05f098f33b7186b69f863`.
- Run #135 on prior HEAD `8d1f42f1c61cb063991f6092fb0f6f1d66c25b54` passed frontend build but failed rustfmt; exact diff was applied in current HEAD.
- Windows CI run #138 `51095022479` is the first check against exact HEAD `ff4ecff43f4b66904c141cc14bca44a27ee0aaac`; result pending. Do not claim green until frontend, rustfmt and Rust tests pass.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-correlated-codex-interrupt-rustfmt-retry.md`, commit `35ef5cf0e5980e53fe9cf3d23276df982db2a9ef`.
- Correlated interrupt design: task ID and turn ID share one atomic state; interrupt uses exact pair; final status comes from turn/completed; no thread-wide fallback.
- Next: validate exact HEAD, then native task creation intent with native-generated ID/time and persistent idempotency.
- No merge, production deployment, Tailscale Serve/Funnel, Supabase replication, PC failover or 3D changes.


## Validation retry — Correlated Codex interrupt, rustfmt pass 2 (2026-12-22)
- Current exact code HEAD: `e481314e6af7633008643076655137b1615667b4`.
- Draft PR #12 remains open/unmerged; validation base now `feature/unified-control-plane-validation-base-v7`.
- Run #138 on previous HEAD `ff4ecff43f4b66904c141cc14bca44a27ee0aaac` passed frontend build but failed rustfmt on import order and one response-pointer layout. Exact reported changes applied in current HEAD.
- Windows CI run #140 `51095352643` is the first validation for exact current HEAD; pending. Do not claim green until frontend, rustfmt and Rust tests pass.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-correlated-codex-interrupt-rustfmt-pass2.md`, commit `ba103564397c5bab3f83e93b772c9991b2f066f9`.
- Correlated interrupt remains exact-task/exact-turn only; no thread-wide fallback.
- Next: verify #140, then replace full-record renderer task creation with native-generated identity/time and idempotency.


## Latest implementation — Native task creation intent (2026-12-22)
- Exact code HEAD: `ee584a3be5422816d563f3c0af5826d4f08afd5e`, branch `feature/unified-control-plane-v1`.
- Replaced renderer full-record task creation with narrow native intent (idempotency key, title, prompt, mode, summary, optional simulation agents).
- Native generates task ID and UTC ISO timestamp, sets initial status/priority/progress, validates input and applies admission limits.
- Persistent idempotency key is stored in encrypted Task Store snapshots; same key/same intent returns existing task, key reuse for a different intent is rejected under the store mutex.
- Renderer reuses pending key for retry of same mode/prompt and reloads authoritative native snapshot after creation.
- Runs #151/#152 on previous HEAD `b256148370df7cf0a044999718eff0aa91a3d28b` passed frontend build but failed rustfmt on five exact differences; those have been applied.
- Windows CI runs #153 `51097062966` (push) and #154 `51097082325` (PR) are pending against exact current HEAD. Do not claim green until all three checks pass.
- Previous validated lifecycle + correlated interrupt HEAD `e481314e6af7633008643076655137b1615667b4` passed Windows CI run #140.
- Draft PR #12 remains open and unmerged; no deployment.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-native-task-create-intent.md`, commit `57a13f273b809a3536529046e428a8b64b654295`.
- Next: validate exact HEAD, then design authenticated loopback bridge with pairing, local approval, expiry and revocation before any remote task mutation.
- No Tailscale Serve/Funnel, Supabase shared queue, PC replication/failover or 3D changes.


## Latest implementation — Native remote pairing authority (2026-12-22)
- Exact code HEAD: `87352bd53f84544ef34b289edd4396ed2b2bfe66`, branch `feature/unified-control-plane-v1`.
- Prior task-create SHA `ee584a3be5422816d563f3c0af5826d4f08afd5e` passed Windows PR CI run #154 `51097082325` (frontend, rustfmt, Windows Task Store tests).
- Added Native in-memory pairing/session authority: six-digit OS-CSPRNG pairing code, 90s expiry, one-time use, five-attempt lockout, 120s pending approval, explicit Desktop approval, 256-bit session token delivered once, 8h expiry, max five active sessions, individual/global revocation.
- Added Tauri commands and Desktop Settings UI to generate code, review pending device, approve/deny and revoke all sessions.
- No HTTP listener or remote task endpoint is exposed yet; PhoneControl cannot pair end-to-end yet.
- Exact current SHA validation is pending Windows CI run #161 `51098459286`; do not claim green until frontend build, rustfmt and Windows tests all pass.
- Immutable checkpoint: `docs/checkpoints/2026-12-22-native-remote-pairing-authority.md`, docs commit `392302658c935990da10891012c1c1c81a0158f1`.
- Next: validate exact SHA, then loopback-only HTTP bridge; start with health + pairing only, no task mutation endpoints.
- No Tailscale Serve/Funnel, Supabase shared queue, PC replication/failover, production deploy, merge or 3D changes.

## Latest update — Native remote pairing Windows CI PASS (2026-12-22)
- Code branch: `feature/unified-control-plane-v1`.
- Exact validated code HEAD: `113b1a0133405bb1b170f6e81f8184eb89829663`.
- Windows CI push run #166 `51099554107`, job `157790754559`: SUCCESS. Frontend dependencies, frontend build, Rust setup, rustfmt and Windows Desktop Task Store tests all passed on this exact SHA.
- Draft PR #12 remains open/unmerged; no merge or production deployment.
- New immutable checkpoint: `docs/checkpoints/2026-12-22-native-remote-pairing-windows-ci-pass.md`, docs commit `dce066cc4e9c06361fa7232b08750244f17219e7`.
- Native pairing/session state machine and Desktop approval UI are validated. This does NOT mean phone pairing works end-to-end: no HTTP listener or transport endpoint exists yet; PhoneControl still cannot connect to the pairing authority.
- Next: implement a strictly loopback-bound Desktop HTTP bridge (`127.0.0.1` only), initially exposing health and pairing exchange/poll only. Apply strict HTTP parsing, bounded headers/body, origin/host allowlists, explicit CORS policy without wildcard, no redirects, throttling, replay/idempotency controls and session revocation; add negative security tests. Do not add task mutation endpoints yet.
- No Tailscale Serve/Funnel, Supabase shared queue, PC replication, lease/fencing, failover, merge, production deployment or 3D scene changes.
- Rollback reference: previous validated task-create milestone `ee584a3be5422816d563f3c0af5826d4f08afd5e`; current validated pairing code SHA `113b1a0133405bb1b170f6e81f8184eb89829663`.

## Latest update — Loopback bridge phase 1: health + pairing (2026-12-22)
- Code branch: feature/unified-control-plane-v1.
- Exact validated code HEAD: 3918b264bc0585fce7b4553c42f21074e578d72c.
- Draft PR #12 remains open, draft and unmerged; head SHA matches the validated code.
- Windows PR CI run #51105834891, job 157812867004: SUCCESS. Frontend install/build, Rust setup, rustfmt and Windows tests passed; 36 Rust tests passed.
- Added a Hyper/Tokio HTTP/1.1 bridge bound only to 127.0.0.1:39741. Exposes only GET /api/v1/health, POST /api/v1/pair/exchange and POST /api/v1/pair/poll.
- Pair exchange creates a pending request (HTTP 202); Desktop local approval is required; phone polls with requestId in the JSON body; approved token is delivered once. Native creates the session only when the token is retrieved.
- PhoneControl now implements the approval-polling flow. Task API is deliberately disabled; there is no HTTP session/state/task endpoint yet.
- Transport guards include exact GitHub Pages Origin, .ts.net Host-pattern validation, required Tailscale-User-Login, no wildcard CORS, bounded headers/body, header/request timeouts, concurrency cap, loopback-peer rate limiting, exchange idempotency and no keep-alive.
- New immutable checkpoint: docs/checkpoints/2026-12-22-loopback-bridge-phase1.md, docs commit 4af4aa1b12e00719964d824eb8e90ea9d4376959.
- Bridge contract updated: docs/MOBILE-DESKTOP-BRIDGE-CONTRACT.md, docs commit be3b033dd8ae062a197ab588f976c962e160f045.
- Important limitations: Tailscale Serve is NOT configured; no remote iPhone-to-Desktop test; exact machine FQDN pinning and per-Tailscale-login rate limits are not implemented; no HTTP session validation/revocation or task snapshot/mutation endpoints; a lost one-time token response can strand an inaccessible session until expiry/global revoke.
- Next: exact Host pinning and per-user throttling; token acknowledgement/retry semantics; real loopback HTTP integration and negative security tests; authenticated session validation/revocation; read-only task snapshot. Only then add task mutation endpoints.
- No Funnel, public port forwarding, deployment, merge, Supabase shared queue, PC replication/failover, or 3D scene changes.

## Latest update — Loopback bridge hardening phase 2 (2026-12-22)
- Code branch: `feature/unified-control-plane-v1`.
- Exact validated code HEAD: `ee239127156752ee4b05fa307cc9210afe61228b`.
- Windows CI push run #201 `51111561251`, job `157832972478`: SUCCESS. Frontend install/build, Rust setup, rustfmt and Windows Desktop tests all passed on this exact SHA.
- Added exact Tailscale Serve Host pinning through Windows user environment variable `AVP_TAILSCALE_SERVE_HOST`. Incoming Host must exactly match the configured PC2 `.ts.net` FQDN; missing/invalid configuration fails closed. Actual PC2 FQDN has not yet been provided or configured.
- Added per-Tailscale-login throttling (60 requests/minute) alongside the loopback-peer limit (120/minute), with a bounded rate-bucket map.
- Completed the PhoneControl pairing acknowledgement step: phone now calls `POST /api/v1/pair/ack` before showing paired status. A pending token is held only in page memory and can be retried; Native acknowledgement is idempotent for the same request ID/token.
- Immutable checkpoint: `docs/checkpoints/2026-12-22-loopback-bridge-hardening-phase2.md`, docs commit `dd1e6c84e76964bd79f427f9aa8c8653a1d3f3cd`.
- Updated bridge contract: `docs/MOBILE-DESKTOP-BRIDGE-CONTRACT.md`, docs commit `019b9fd6245ed774c693784ab9a6d2fbe700be60`.
- Draft PR #12 remains open, draft and unmerged. No production deployment.
- Remaining: no loopback HTTP integration/negative tests, no manual iPhone-to-PC2 test, Tailscale Serve not configured, no HTTP session validation/per-session revoke, no authenticated state/task snapshot, no remote task mutation routes.
- Next: add Windows loopback integration and negative security tests; then expose authenticated session validation/revocation and read-only state/task snapshot. Configure Tailscale Serve manually only after local tests, with Funnel disabled.
- No Supabase shared queue, PC replication, lease/fencing, failover, merge, production deployment, or 3D scene/camera/agent movement changes.
- Rollback reference: validated bridge phase 1 SHA `3918b264bc0585fce7b4553c42f21074e578d72c`; current hardening SHA `ee239127156752ee4b05fa307cc9210afe61228b`.
