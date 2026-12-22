# AVP Desktop Task Intent API — Contract

**Status:** Design contract for the next implementation milestone. Not implemented by this document.
**Code branch:** `feature/task-service-rust-syntax-fix`
**Prerequisite:** Windows Task Store validation run #61 passed on commit `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a`.
**Scope:** Local Desktop/native boundary only. No network listener, phone bridge, Tailscale Serve, or production deployment.

## 1. Objective

Replace renderer-supplied full-record updates with narrow user intents and native-runtime-owned execution transitions. React is a command-and-view client. The native service owns durable task state, validates every mutation, and persists before acknowledging it.

A Tauri command being callable from the renderer does not make its caller trusted. Therefore execution-result transitions must not be exposed as general renderer IPC commands.

## 2. Command surface

### Renderer-facing Tauri IPC

| Command | Input | Semantics |
|---|---|---|
| `desktop_tasks_load` | none | Return authoritative task list plus revision (revision should be added to the response envelope). |
| `desktop_tasks_create` | `prompt`, `mode`, idempotency key, optional title/selection metadata | Validate and create only as `queued` or `waiting_capacity`; server/native-generated timestamps and initial state. |
| `desktop_tasks_prioritize` | `task_id` | Atomically set this active task as the single global priority task; reject if another active priority exists unless explicitly replacing it through one atomic operation. |
| `desktop_tasks_cancel` | `task_id` | Queued/waiting task can become `cancelled` immediately. Running task becomes `cancel_requested`; do not claim cancellation until runtime confirms stop. |
| `desktop_tasks_retry` | `task_id`, new idempotency key | Create a new task linked to the prior task; never reset or mutate a terminal/interrupted record. |

The renderer must not send a replacement task JSON object, status, progress, completion result, runtime owner, execution token, or revision-controlled state.

### Private native/runtime operations (not Tauri renderer IPC)

| Operation | Authority | Semantics |
|---|---|---|
| `claim_next_task` | Native scheduler | Claim one eligible task for a ready runtime; serialize claims; persist running state and a unique execution/turn correlation before dispatch. |
| `report_progress` | Authenticated in-process runtime callback | Only the active claim may update monotonic progress and bounded checkpoint data. |
| `report_completed` | Runtime event handler | Complete only when a correlated runtime completion is observed for the active claim. |
| `report_failed` | Runtime event handler | Fail only when a correlated runtime failure is observed; persist a bounded, redacted error summary. |
| `confirm_cancelled` | Runtime event handler | Move `cancel_requested` to `cancelled` only after the runtime confirms the work stopped. |
| `recover_after_restart` | Native startup path | Convert persisted `running` and `cancel_requested` work to `interrupted` / review-required; never replay automatically. |

These operations must not be callable by arbitrary renderer JavaScript. They belong behind the native scheduler/runtime module boundary.

## 3. State machine

- New task: `queued` only, unless admission is full and it is recorded as `waiting_capacity`.
- `waiting_capacity` -> `queued` only when native admission succeeds; or -> `cancelled` by explicit cancellation.
- `queued` -> `running` only through a native scheduler claim for a runtime that reports ready.
- `queued` -> `cancelled` through explicit cancellation.
- `running` -> `cancel_requested` when cancellation is requested; no premature `cancelled`.
- `running` -> `completed` only from the correlated runtime completion event.
- `running` -> `failed` only from the correlated runtime failure event.
- `cancel_requested` -> `cancelled` only after a runtime stop confirmation.
- `running` or `cancel_requested` -> `interrupted` during confirmed runtime loss or startup recovery; mark for review and do not auto-resubmit.
- Terminal states (`completed`, `failed`, `cancelled`, `interrupted`) are immutable. Retry creates a new task with a `retryOf` reference.

## 4. Data ownership and immutable fields

Native creation owns: task ID, accepted/created timestamp, initial status, admission decision, idempotency record, and store revision.

Immutable after creation: task ID, original prompt, mode, created timestamp, and retry parent.

Renderer-owned mutable fields: none. The renderer may request priority or cancellation through dedicated commands.

Native scheduler/runtime-owned fields: status, progress, summary/result, error summary, runtime/turn correlation, execution claim, timestamps, checkpoint, and recovery disposition.

User-editable display title or selected agents, if required, must be separate validated intents with explicit policy; they must not ride along with execution-state updates.

## 5. Concurrency, idempotency and persistence

- Serialize all state mutations through one native service lock/transaction.
- Every accepted mutation must persist before success is returned or an event is emitted.
- A persistence error leaves the previous durable state authoritative.
- Create requests require an idempotency key so a UI retry cannot create duplicate tasks.
- Claim must be atomic: two scheduler ticks or runtime callbacks cannot claim the same task.
- Runtime callbacks must carry an opaque execution claim/correlation generated by native code. Stale or duplicate callbacks are rejected.
- Terminal completion/failure/cancel confirmation is idempotent only for the exact same claim and terminal result; conflicting late events are rejected.
- Never hold the store lock while awaiting Codex or another external runtime.
- Revision should be returned with the task list and mutation response; stale renderer projections must refresh rather than overwrite state.

## 6. Runtime constraints

- Codex execution remains local to Desktop. Correlate each active task with its Codex thread/turn before dispatch and consume only matching events.
- Existing Codex integration supports one active turn; Codex admission capacity of three does not imply three simultaneous executions.
- Normal runtime availability remains zero until a real approved provider is integrated. A Normal task must not be represented as running or completed through a fake path.
- Simulation remains explicitly labelled and separate from Normal/Codex runtime state.
- The native service must not expose Codex stdin/stdout, app-server protocol, arbitrary process commands, or shell access to the renderer or network.

## 7. Required tests before bridge work

1. Renderer-facing command surface contains no arbitrary `desktop_tasks_update(task)`.
2. A renderer cannot mark a task running/completed/failed or alter progress/result by submitting JSON.
3. Duplicate create with the same idempotency key returns the original task; a different key creates a distinct task.
4. Concurrent claim attempts yield exactly one execution claim.
5. Stale claim and duplicate runtime callbacks are rejected.
6. Progress is monotonic and bounded; result/error payloads are bounded and secrets are redacted.
7. Running cancellation becomes `cancel_requested`, not `cancelled`, until stop confirmation.
8. Restart recovery marks in-flight tasks interrupted/review-required and never replays them.
9. Terminal task metadata cannot be mutated; retry creates a new linked task.
10. Snapshot persistence failure does not publish a new state.
11. Windows CI passes frontend build, Rust formatting and Windows Task Store tests.

## 8. Explicit exclusions

- No HTTP/TCP listener, Tailscale Serve, Funnel, public ingress, or phone bridge.
- No two-PC queue replication or failover implementation yet.
- No automatic failover/failback. PC 2 remains primary; PC 1 is consent-based standby after verified outage and readiness checks.
- No changes to the web UI, 3D office scene, camera, agent positions, or movement.
- No production deployment or merge authorization is implied by this contract.
