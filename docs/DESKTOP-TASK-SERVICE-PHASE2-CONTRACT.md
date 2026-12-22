# AVP AI OFFICE — Desktop Task Service Phase 2 Contract

**Status:** Revised design contract; not yet implemented. This revision supersedes the earlier five-task-only draft.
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
- Codex execution remains Desktop-only. A paired Web client may submit typed Codex task intents to the authenticated Desktop bridge only after the bridge milestone is implemented. The browser must never launch Codex or access its app-server protocol.
- Do not create an HTTP endpoint in this phase.

## Proposed command contract

| Command | Input | Required native validation |
|---|---|---|
| `task_list` | none | Return authoritative task records and store revision |
| `task_create` | prompt, mode, idempotency key, optional dependency metadata | Prompt non-empty and bounded; mode allowed on this platform; admission capacity available in the selected pool; create only as queued |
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
- Pool admission limits are enforced inside the service under one lock/transaction, not by React state: Normal admits at most 5 active tasks; Codex admits at most 3 active tasks. The theoretical total is 8, but runtime availability can reduce actual execution slots.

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
2. Concurrent create requests cannot exceed 5 admitted Normal tasks or 3 admitted Codex tasks; mixed requests cannot bypass either pool.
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


## 10. Capacity, admission and execution slots — user-confirmed

The target configuration is **5 Normal + 3 Codex = 8 admitted active tasks**. This is not a promise of eight simultaneous executions.

### 10.1 Two separate limits

- Normal admission pool: maximum 5 active tasks.
- Codex admission pool: maximum 3 active tasks.
- A task belongs to exactly one pool based on its immutable runtime mode.
- Active for admission accounting means `queued`, `planned`, `running`, `pausing`, or `paused`. Terminal states do not consume a slot.
- A task rejected because its pool is full is retained in a bounded **capacity-wait list** with `waiting_capacity` status and a reason. It is not counted as admitted, queued for execution, or running. It must not silently auto-start until the service admits it and emits an explicit admission event.
- Capacity-wait records have a separate bounded retention policy; the service must return overload details and the existing admitted tasks occupying the pool.

### 10.2 Runtime execution concurrency

- Admission capacity and execution concurrency are distinct.
- Current Codex app-server integration supports one active turn in the existing implementation. Therefore Codex execution concurrency is **1**, even though the Codex admission pool is 3.
- Do not set Codex execution concurrency to 3 until the app-server lifecycle, independent thread/turn handling, cancellation, event correlation and scheduler tests prove it.
- Normal runtime is currently unavailable. Its execution concurrency is 0 until an approved runtime is integrated and reports readiness.
- The scheduler advertises `admissionLimit`, `runningLimit`, `admittedCount`, `runningCount`, and `availability` separately for each pool.

### 10.3 Fair scheduling and priority

- One Desktop-owned scheduler coordinates both pools; each pool retains its own admission and execution limits.
- Default task order is FIFO by accepted timestamp, subject to dependency readiness.
- At most one global priority task may exist. A second priority request is rejected while another priority task is queued, running, pausing or paused.
- Priority preemption is a checkpoint-and-park workflow, not an assumed process freeze. Persist the current stage, intermediate result references, assigned agent, dependency state and next step before parking.
- If the runtime cannot safely pause a turn, stop only at a supported control boundary and resume later from the persisted business checkpoint. Never claim the underlying process was frozen.
- Agent-level execution locks prevent two subtasks from running on the same agent simultaneously. Independent subtasks may run in parallel on different available agents; dependent subtasks wait for their prerequisites.
- Handoffs are durable, idempotent events with unique IDs and bounded retries. A failed handoff is surfaced to Boss for reassignment or explicit failure; it must not be duplicated silently.

### 10.4 Required task and orchestration data

The native model must distinguish:
- User task: the top-level request.
- Subtask: a unit assigned by Boss to an agent/department.
- Dependency: prerequisite links between subtasks; independent work may execute concurrently.
- Handoff: durable transfer of a completed subtask result to another agent.
- Checkpoint: resumable business state, not a claim that an OS process is suspended.
- ETA: initial range and confidence, recalculated from measured duration, complexity, subtask count, agent load, dependencies, queue wait and handoff time. Without history, confidence must be low and the UI must not show false precision.

### 10.5 Runtime-mode guardrails

- Web may select Codex only when paired to an authenticated Desktop bridge and Desktop advertises Codex available. The browser sends typed task intents; Codex continues to execute on Desktop.
- A Web browser without a valid paired Desktop session cannot submit Codex tasks.
- Desktop-local Codex remains available through native commands only.
- Normal remains unavailable until an approved real runtime exists. Do not accept Normal tasks into a fake execution path.
- Simulation remains explicitly labelled and must never be counted as Normal or Codex execution.
