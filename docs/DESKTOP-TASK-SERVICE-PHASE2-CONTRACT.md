# AVP AI OFFICE — Desktop Task Service Phase 2 Contract

**Status:** Design contract; not yet implemented.
**Branch:** `feature/desktop-task-store-phase1`
**Predecessor:** Phase 1 Task Store; Windows CI passed in run 51030576415.

## Objective

Move task ownership and legal state transitions out of React. The Desktop native service becomes the authority for task creation, queue ordering, cancellation, recovery and execution-state changes. React becomes a command-and-view client.

This phase is a prerequisite for a future authenticated phone bridge. It does not add network listeners or expose any native command to the network.

## Security boundary

- Keep `DesktopTaskStore` as a private persistence implementation detail.
- Remove renderer access to arbitrary full-snapshot save operations after the service API is integrated.
- Never forward `desktop_tasks_save`, full task snapshots, Codex stdin/stdout, or arbitrary shell/process commands to a phone.
- Expose only narrow intent commands through Tauri IPC: list tasks, create task, reprioritize task, cancel task, and request an allowed execution transition.
- Validate every command again in Rust. Frontend validation is convenience only.
- Codex dispatch remains Desktop-only. A Web build must never be able to invoke Codex.
- Do not create an HTTP endpoint in this phase.

## Proposed command contract

| Command | Input | Required native validation |
|---|---|---|
| `task_list` | none | Return authoritative task records and store revision |
| `task_create` | prompt, mode | Prompt non-empty and bounded; mode allowed on this platform; active count below 5; create only as queued |
| `task_prioritize` | task ID | Task exists and is active; priority mutation is explicit |
| `task_cancel` | task ID | Task exists and is active; terminal tasks cannot be cancelled |
| `task_mark_running` | task ID, execution owner | Task is queued; only one eligible task can be claimed for the relevant runtime |
| `task_update_progress` | task ID, progress, checkpoint | Task is running; progress monotonic and bounded; payload bounded |
| `task_complete` | task ID, result metadata | Task is running; completion requires an explicit runtime result |
| `task_fail` | task ID, safe error summary | Task is running; error data bounded; secrets must not be persisted |
| `task_recover_startup` | none | Convert persisted running tasks to interrupted; never auto-resubmit |

Names are proposed; final Rust names may differ while preserving these semantics.

## State machine

- New task: `queued` only.
- `queued` -> `running` only when claimed by the appropriate Desktop runtime.
- `queued` -> `cancelled` only through explicit cancel.
- `running` -> `completed` only after runtime completion is observed.
- `running` -> `failed` only after runtime failure is observed.
- `running` -> `cancelled` only after cancellation is confirmed or the service can safely stop the work.
- `running` -> `interrupted` during startup recovery or confirmed runtime loss.
- Terminal states are immutable. Retrying creates a new task linked to the prior task; it does not silently reset the old record.
- The five-active-task limit is enforced inside the service under one lock/transaction, not by React state.

## Concurrency and durability

- Serialize mutations inside the native service.
- Each accepted mutation persists before returning success to React.
- If persistence fails, return an error and do not publish a successful new state.
- Return the new store revision with each mutation; reject stale expected revisions if optimistic concurrency is used.
- Preserve append-only history and the existing bounded snapshot recovery policy.
- Avoid holding a native lock while waiting for Codex or another external runtime.

## React integration requirements

- Replace direct task-array writes with intent calls to the native service in Tauri Desktop.
- React may keep a read-only in-memory projection for rendering, refreshed from service responses/events.
- Web remains a separate demo path; no Codex mode and no calls to Desktop-only commands.
- Show explicit persistence/runtime errors. Do not display queued/running/completed unless the service confirms the state.
- Keep existing 3D scene, geometry, camera, agent placements and movement unchanged.

## Acceptance criteria

1. Unit tests cover all allowed and rejected state transitions.
2. Concurrent create requests cannot exceed five active tasks.
3. A task cannot be completed by the renderer without a native runtime result/authority check.
4. Cancellation cannot mark work cancelled before the service has confirmed the operation.
5. Store write failure leaves the previous durable state authoritative.
6. Restart converts running tasks to interrupted without automatic resubmission.
7. No arbitrary full-snapshot save command remains exposed to the renderer.
8. Frontend build, Rust formatting and Windows Rust tests pass in CI.
9. No phone/network endpoint is introduced in Phase 2.

## Explicit exclusions

- No phone pairing or remote control.
- No Tailscale Serve setup or HTTP bridge.
- No SIWC/ChatGPT authentication integration.
- No public API, paid API fallback, or Codex app-server exposure.
- No production web deployment or 3D office redesign.

## Review note

Phase 1 currently exposes `desktop_tasks_save(tasks)` as a Tauri renderer command and React writes whole task arrays. That is acceptable only as an intermediate local persistence step; it is not the desired service boundary for remote control. Phase 2 must replace it with narrow native operations before any phone-facing bridge is considered.
