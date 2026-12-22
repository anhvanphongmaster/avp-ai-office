# Checkpoint — Native per-task persistence migration (in progress)

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/desktop-task-service-phase2`
- Code HEAD: `321fb2821dc4be67971fe5fe98050a0d558c5ac9`
- Added native `DesktopTaskStore::create_task` and `update_task` operations. Creation is serialized under the store mutex, rejects duplicate IDs, enforces separate Normal/local and Codex admission limits, and converts overflow to bounded `waiting_capacity` records.
- Added Tauri IPC commands `desktop_tasks_create` and `desktop_tasks_update`; React Desktop persistence now diffs individual task records and calls these per-task commands. The React full-snapshot `desktop_tasks_save` call was removed.
- Removed the `desktop_tasks_save` Tauri command from the registered IPC surface. One-time legacy import remains for migration only.
- Added single-priority enforcement at native store level; React clears the previous priority before setting a new one and persists non-priority updates first.
- Terminal task records are now immutable under transition validation. Added a test that rejects terminal metadata mutation.
- Capacity wait-list creation/promotion/cancellation transitions have tests from the preceding checkpoint.
- Important limitation: `desktop_tasks_update` still accepts a complete individual task record, not a field-specific command schema. It is safer than full-snapshot replacement but remains an intermediate IPC contract. Runtime-result authority, scheduler claim, cancellation handshake, dependency graph, durable handoff and authenticated phone bridge are not implemented.
- CI: run `51056571426` was created for predecessor commit `5b5ec1401b760218b5bcdaaf59f86ea72e5f1883`; it does not include final latest HEAD `321fb2821dc4be67971fe5fe98050a0d558c5ac9`. Latest HEAD requires a fresh passing CI run.
- No production deployment. No web or 3D scene changes.
- Next: verify fresh CI for latest HEAD, add Windows integration tests for atomic create/admission and update semantics, then narrow update IPC into explicit status/progress/priority/cancel commands.
- Rollback: previous code commit `087ab9078c6cacba2661dd9704032cbb8998992f` (before removal of snapshot-save IPC and per-task React migration).
