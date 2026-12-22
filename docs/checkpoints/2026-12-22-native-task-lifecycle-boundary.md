# Checkpoint — Native-owned task lifecycle boundary

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Code HEAD: `4c7c0b154661374babc05a2314bd352030419f24`
- Base: `9ad296b688de617e96f05f098f33b7186b69f863`
- Draft validation PR #9: https://github.com/anhvanphongmaster/avp-ai-office/pull/9
- PR #9 head SHA: `4c7c0b154661374babc05a2314bd352030419f24`
- Windows CI run #115: `51092829048`, in progress when checkpoint created.
- Earlier run #110 (`51092569146`) failed frontend build on the earlier PR #8 merge snapshot because two parsing helpers became unused after moving Codex result processing native-side. Those helpers were removed on the current head. Run #110 does not validate this checkpoint.
- PR #8 closed as superseded by PR #9. No merge or deployment.

## Implemented
- Removed renderer-facing full-record `desktop_tasks_update(task)` IPC and the matching native store method.
- Replaced generic renderer patch with `desktop_tasks_patch_simulation`; native Task Store rejects attempts to use this path for non-simulation tasks.
- Simulation lifecycle updates now use a narrow patch containing only status/progress/summary/result/selected-agent/workflow/completion metadata; immutable task identity, prompt, mode and creation time are not exposed by this patch.
- Codex task start now transitions to `running` in native `codex_send_prompt`, after validating the task mode and queued state.
- Codex `turn/completed` and turn-start error events now update the correlated task in native Task Store. React refreshes the authoritative snapshot instead of deciding Codex completion/failure.
- Codex completion records the result text and sets progress to 6.
- Native cancellation routes all Desktop task cancellation through Task Store. Simulation tasks can be cancelled immediately; running Codex/local tasks become `cancel_requested`.
- Startup recovery from the previous checkpoint remains native and durable.
- Added Windows-only regression tests for renderer patch rejection on Codex tasks, simulation cancellation, native Codex start/finish, and crash recovery.

## Verification
- Re-fetched current App, Rust library and Task Store files.
- Confirmed no `desktop_tasks_update` IPC or `update_task(Value)` store method remains.
- Confirmed the renderer patch command is simulation-only and native code owns Codex task start/finish.
- Previous run #110 failed before Rust checks due unused TypeScript helpers; those helpers were removed.
- Current exact-head Windows CI run #115 is still in progress; do not claim green until all steps pass.
- No local Rust toolchain is available in the current environment, so no local cargo/rustfmt result is claimed.

## Remaining limitations
- Codex cancellation currently records `cancel_requested`, but the native bridge does not yet send a correlated `turn/interrupt` to the Codex app-server. This must be implemented before claiming operational cancellation for Codex.
- `desktop_tasks_create(task)` still accepts a renderer-supplied full task record, including ID and timestamps. Next step is a narrow native create request with native-generated identity/time and idempotency.
- Local execution runtime is not implemented.
- Authenticated loopback Desktop bridge, pairing approval, expiring/revocable sessions, origin validation, rate limiting and remote task endpoints are not implemented.
- No Supabase shared queue, Tailscale Serve/Funnel, PC-to-PC replication, lease/fencing or failover.
- PhoneControl remains UI/client only; no end-to-end remote control.
- No changes to 3D office, camera, rooms, agent placement/movement or production deployment.

## Next
1. Confirm run #115 against this exact SHA; fix failures before continuing.
2. Implement native Codex interrupt with task/turn correlation and test that an unrelated task cannot be interrupted.
3. Replace renderer full-record task creation with a narrow native create intent, native ID/time, and idempotency key.
4. Then implement authenticated loopback bridge and only later Tailscale Serve.

## Rollback
- Previous implementation checkpoint HEAD: `0128415811f23ead78691673bd9d05690c463151`.
- Current HEAD: `4c7c0b154661374babc05a2314bd352030419f24`.
- If lifecycle-boundary changes fail, revert code branch to the previous checkpoint SHA; keep this document as immutable history.
