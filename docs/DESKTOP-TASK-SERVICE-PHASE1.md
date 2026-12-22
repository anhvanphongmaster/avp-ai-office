# AVP AI OFFICE — Desktop Task Store Phase 1

**Status:** Implemented on feature branch; Windows CI passed on 2026-12-22 (run 51030576415); code review and real-device verification remain pending  
**Scope:** Local Windows Tauri Desktop persistence only  
**Does not enable:** Phone pairing, network bridge, remote task mutations, SIWC, or a new AI runtime.

## Objective

Stop treating browser `localStorage` as the durable task record for the Windows Desktop app. The Desktop app now loads and persists task snapshots through a native Rust-managed store under the current Windows user's application data directory.

The Web build remains unchanged in this phase and continues to use browser-local demo state. No phone-facing endpoint is added.

## Implementation

### Native store

- New module: `src-tauri/src/task_store.rs`.
- Native Tauri commands:
  - `desktop_tasks_load`
  - `desktop_tasks_save`
  - `desktop_tasks_import_legacy`
- Store path: Tauri `app_data_dir()/task-store`.
- Snapshots are append-only, monotonically versioned files. A write creates a new file with `create_new`, flushes it with `sync_all`, and only then updates the in-memory revision.
- Startup scans snapshots newest-first and loads the newest valid one. An incomplete/corrupt newest snapshot is skipped in favour of the previous valid snapshot. If snapshots exist but none are valid, startup fails closed rather than silently starting with an empty queue.
- Keeps the latest 20 snapshot files for local recovery.
- Windows storage is encrypted/decrypted with the Windows Data Protection API (DPAPI) in the current user's security context. There is no plaintext fallback on non-Windows targets; this phase is explicitly Windows Desktop only.
- The store validates object shape, unique IDs, allowed modes/statuses, required fields, prompt size, monotonic progress, immutable task identity fields, append-only history, legal status transitions, and the five-active-task limit.
- Legacy Desktop task data is imported from `avp-boss-tasks-v1` only when the native store is empty. Repeating the same migration request is idempotent; a different legacy snapshot is rejected once Desktop storage has data. The browser key is not deleted during migration.
- A snapshot is capped at 20 MiB; task count is capped at 10,000 and prompt size at 100 KiB.

### Restart behaviour

Any task recorded as `running` when Desktop starts is changed to `interrupted` and shown in task history. The app does not automatically resubmit it to Codex or restart it as a simulation. The owner must inspect the runtime and explicitly create/retry work.

### Frontend boundary

- In Tauri Desktop, task state is loaded from the native store and saved through the native commands.
- In the ordinary Web build, existing browser-local persistence is retained for the current demo.
- The legacy `avp-boss-tasks-v1` key is intentionally retained after successful import for rollback compatibility. This means an unencrypted legacy copy may still exist in the WebView's local storage until a separate verified cleanup/migration step is designed.
- `agentBrain` remains in browser localStorage and may contain task prompt text copied into agent signals. It is not protected by the DPAPI Task Store in this phase.
- The simulation scheduler and UI still orchestrate state transitions in React in this phase. The native store validates and persists snapshots; this is not yet the final backend-owned scheduler.
- The three-dimensional office scene, geometry, agent placements, camera, and movement code are not modified.

## Security boundary

These Tauri commands are local renderer/native IPC only. **They must never be exposed as HTTP endpoints or forwarded directly to the phone.** A future bridge must call narrow, separately authorized service methods for list/create/priority/cancel; it must not accept arbitrary full snapshots from a phone.

DPAPI protects task snapshots at rest against offline file copying by another Windows user. It does not protect against malware already running as the same Windows user, a compromised Desktop session, or a malicious local process. Windows account protection and device encryption remain necessary.

No AI provider token, Codex credential, or phone session token is stored in these task snapshots.

## Validation

Unit tests in `task_store.rs` cover:
- More than five active tasks rejected.
- Duplicate task IDs rejected.
- Running-to-interrupted recovery allowed.
- Interrupted task cannot silently return to queued under the same ID.
- Historical task deletion rejected.
- Progress regression rejected.
- On Windows, DPAPI round-trip and encrypted snapshot reopen.

A Windows CI workflow is added to run frontend build, Rust formatting, and Rust unit tests. The implementation is not considered validated until that workflow succeeds.

## Explicit remaining work

1. Windows CI passed: frontend build, Rust formatting, and Windows Rust task-store tests. Review the implementation and verify migration/recovery with real legacy Desktop data.
2. Review task history and migration behaviour with real legacy Desktop data.
3. Move queue operations and state transitions behind a Desktop-owned task service API; do not let phone clients submit arbitrary snapshots.
4. Add authenticated read-only phone bridge only after device pairing, revocation, origin validation, request limits, and negative tests.
5. Test on the actual Windows laptop before enabling any remote task control.

## Rollback

This phase is based on the full web baseline recorded in `docs/checkpoints/2026-12-22-full-web-baseline.md`, baseline commit `991d8ddb701151586502343243403b65f9232a3a`.

To compare changes, inspect branch `feature/desktop-task-store-phase1`. Do not merge to `main` until the Windows CI workflow and review gates pass.
