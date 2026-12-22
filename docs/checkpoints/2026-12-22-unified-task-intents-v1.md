# Checkpoint — Unified task intents v1 implementation

## Metadata
- Date: 2026-12-22
- Implementation branch: `feature/unified-control-plane-v1`
- Base: `9ad296b688de617e96f05f098f33b7186b69f863`
- Latest implementation commit: `9160e8d7537d0e29e0109b260b6972c9ee913a71`
- Documentation branch: `feature/two-pc-shared-load`
- Windows CI: runs queued/in progress; no passing result claimed.
- Production deployment: None.

## Implemented in this milestone
- Added native Task Store intent methods for prioritization and cancellation.
- Added Tauri commands `desktop_tasks_prioritize` and `desktop_tasks_cancel`.
- Cancellation semantics: queued/waiting-capacity tasks become cancelled; running tasks become `cancel_requested` and remain active until runtime stop/completion is confirmed.
- Added validation for `cancel_requested`, including rejection of resuming a cancellation-requested task to queued.
- Updated the Desktop React task controls to call native prioritize/cancel intents instead of directly replacing those task records.
- Added visible pending-cancellation status and kept cancellation-requested tasks in the active count.

## Not implemented / limitations
- This does NOT complete the unified Web/iPhone/Desktop control plane.
- The existing phone-control UI remains on `feature/phone-control-ui`; its Desktop HTTP bridge, pairing approval, session verification, remote task endpoints and revocation are not implemented.
- The renderer-facing full-record `desktop_tasks_update(task)` command still exists for other lifecycle writers. It has not been removed.
- Codex turn correlation and native runtime cancellation/confirmation are not complete. A running Codex task may remain `cancel_requested` until the runtime lifecycle is wired.
- No Tailscale Serve listener, public ingress, Supabase task replication, PC-to-PC replication, lease/fencing or failover was added.
- No production web, 3D scene, camera, room or agent movement changes.

## CI
- Runs were triggered by source commits on `feature/unified-control-plane-v1`.
- Latest run for HEAD: `51089111212`; status was queued when this checkpoint was written.
- Earlier runs for intermediate commits are not substitutes for validating HEAD.
- Required: frontend build, Rust formatting and Windows Task Store tests all pass on the latest implementation SHA.

## Next implementation
1. Fix any Windows CI failures and rerun on latest HEAD.
2. Finish native lifecycle authority: correlated Codex turn, stop confirmation, startup recovery, and remove renderer full-record update.
3. Integrate the existing Phone Control UI into the same task-service contract.
4. Implement authenticated Desktop bridge: pairing approval, short-lived sessions, origin validation, rate limits, revoke and read-only state first; then idempotent create/priority/cancel.
5. Verify Web PC and iPhone control the same authoritative queue while PC 2 executes; then add PC 1 standby only after the single-writer lease/fencing path is proven.

## Rollback
- Implementation branch can be reset/reverted to base `9ad296b688de617e96f05f098f33b7186b69f863`.
- Latest implementation commit: `9160e8d7537d0e29e0109b260b6972c9ee913a71`.
- No merge or deployment has occurred.
