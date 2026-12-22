# Checkpoint — Correlated Codex interrupt

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Code HEAD: `8d1f42f1c61cb063991f6092fb0f6f1d66c25b54`
- Validation PR #12 remains draft: https://github.com/anhvanphongmaster/avp-ai-office/pull/12
- Validation base: `feature/unified-control-plane-validation-base-v5`
- Windows CI push run #135: `51094732704`, running against the exact current code HEAD when checkpointed.
- Previous runs #124 (`51093809087`) and #125 (`51093818992`) passed frontend build and rustfmt but failed one Task Store test: `running_task_must_request_cancellation_before_cancelled` used the simulation helper, while the assertion tested the Codex/local cancellation handshake. The test fixture is now explicitly `mode=codex`; immediate simulation cancellation remains covered by its own regression test.
- No merge or production deployment.

## Implemented
- Added a single atomic native active-turn record containing both AVP task ID and Codex turn ID. This avoids a race where separate task/turn mutexes could be read from different turns.
- Native Codex event reader records turn ID from both the `turn/start` response and `turn/started` notification.
- Added a pending JSON-RPC response dispatcher so the reader thread can resolve the `turn/interrupt` acknowledgement without competing with the stream reader.
- Added `interrupt_codex_turn`: it snapshots the active task/turn pair, verifies exact task-ID correlation, sends `turn/interrupt` with the matching thread and turn IDs, and waits up to 10 seconds for the server acknowledgement.
- `desktop_tasks_cancel` now persists `cancel_requested` first, then interrupts only when the matching Codex task is the active turn. If the turn ID is not yet known or acknowledgement fails, the task remains `cancel_requested`; the UI refreshes the native snapshot and permits a safe retry.
- Added unit tests rejecting interruption of a different task and requiring a confirmed turn ID.
- Updated cancellation UI to allow retry while status is `cancel_requested`, without asking for confirmation repeatedly.

## Verification
- Runs #124 and #125: frontend build success; rustfmt success; Task Store test suite failed 1/23 because a pre-existing test used a simulation fixture for the Codex cancellation assertion. All other 22 tests passed, including startup recovery, simulation cancellation and native Codex lifecycle.
- Corrected that test fixture to use `mode=codex`.
- Run #135 is the first CI validation for the current HEAD `8d1f42f1c61cb063991f6092fb0f6f1d66c25b54`; result pending. It includes the interrupt implementation and test correction.
- No local Rust toolchain/test result is claimed.

## Safety / limitations
- The interrupt command refuses unless the requested task ID exactly matches the task ID stored in the same atomic active-turn record as the Codex turn ID.
- A missing turn ID never falls back to a thread-wide or uncorrelated interrupt.
- The command waits for the JSON-RPC acknowledgement; final task status still comes only from the subsequent `turn/completed` event.
- This does not terminate detached/background terminals; it interrupts only the active Codex turn.
- Task creation still accepts a full renderer-supplied record; native-generated ID/time and idempotency are next.
- Authenticated loopback bridge, pairing, session expiry/revocation, origin validation, rate limits, Tailscale Serve, Supabase shared queue, PC replication/lease/fencing/failover remain unimplemented.
- No production deployment, merge, or 3D scene/camera/agent movement changes.

## Next
1. Confirm run #135 on exact HEAD; fix any frontend, rustfmt or Rust compile/test failures.
2. Replace full-record task creation with a narrow native intent, native-generated ID/timestamp and persistent idempotency key.
3. Then implement authenticated loopback bridge; do not expose remote mutation before pairing/auth/revocation are complete.

## Rollback
- Previous lifecycle checkpoint: `5a99a7501d99091c5b9f811d1d11ddee9f285269`.
- Current interrupt checkpoint: `8d1f42f1c61cb063991f6092fb0f6f1d66c25b54`.
