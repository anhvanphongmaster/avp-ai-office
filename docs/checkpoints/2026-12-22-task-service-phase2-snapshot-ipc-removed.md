# Checkpoint — Snapshot-save IPC removed; per-task native persistence

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/desktop-task-service-phase2`
- Code HEAD: `a74c08c7c267e3520faa6aef05e82d6cac6bb575`
- `desktop_tasks_save(tasks)` has been removed from the Tauri command registry, and the `DesktopTaskStore::save_tasks` full-snapshot method has been deleted.
- React Desktop persistence now calls `desktop_tasks_create` for new records and `desktop_tasks_update` for changed records, then reloads the authoritative store projection.
- Native create operation applies Normal/local=5 and Codex=3 admission limits under the Task Store mutex. Over-capacity records are persisted as `waiting_capacity`; wait-list records do not count as admitted pool slots.
- Native update operation enforces legal transitions, one global priority, immutable terminal records, and a whitelist of known task fields. Prompt/mode/identity fields remain immutable.
- Admin task UI now reports separate Normal/Codex pool counts and shows the capacity wait list. The Boss queue header reports Normal 5 / Codex 3 separately. No 3D scene changes.
- CI: frontend build passed on the predecessor run `51057391813`; that run failed at Rust formatting, so Rust tests were skipped. Later formatting corrections and removal of snapshot-save method are in this HEAD. Latest run `51057596816` is queued; `51057528529` is still running for a predecessor. No passing CI for this exact HEAD yet.
- Important limitation: update IPC still receives a complete individual task object (not a narrow field patch); the runtime can still be told status changes by the renderer. Runtime-result authority, claim/scheduler, safe pause/checkpoint orchestration, dependency/handoff graph, idempotency key handling, and authenticated phone bridge remain unimplemented.
- No production deployment. Production `main` remains unchanged.
- Next: obtain a passing Windows CI for this HEAD; then narrow update IPC to specific status/progress/priority/cancel intents and move Codex runtime event authority into Rust before bridge work.
- Rollback: pre-native-service code baseline `087ab9078c6cacba2661dd9704032cbb8998992f`; preceding code checkpoint commit `321fb2821dc4be67971fe5fe98050a0d558c5ac9`.
