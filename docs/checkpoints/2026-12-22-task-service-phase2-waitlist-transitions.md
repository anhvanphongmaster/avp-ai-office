# Checkpoint — Capacity wait-list transition validation

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/desktop-task-service-phase2`
- HEAD: `333ccb0c3cd2aa549af9ac15333d1fa03e78bf31`
- Updated `src-tauri/src/task_store.rs` so a newly persisted task may enter `waiting_capacity` directly; a wait-listed task may later be admitted to `queued` or explicitly cancelled.
- Added unit tests for new wait-list admission and wait-list promotion/cancellation transitions.
- This remains validation inside the snapshot store, not atomic native task creation. The renderer still writes complete snapshots through `desktop_tasks_save(tasks)`.
- CI run `51055825480` was started for the prior formatting-only commit `0ebb78e7743ae5aa336690dd700726d37c6cc2c4`; it does not validate this checkpoint's new transition code. A fresh run is required.
- No production deployment. No UI/3D scene changes. No remote bridge or Web Codex dispatch.
- Next: confirm fresh Windows CI, then implement atomic native task intent commands and migrate React off full-snapshot writes.
- Rollback: previous code commit `0ebb78e7743ae5aa336690dd700726d37c6cc2c4`.
