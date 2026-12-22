# Checkpoint — Correlated Codex interrupt, rustfmt retry

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Exact code HEAD: `ff4ecff43f4b66904c141cc14bca44a27ee0aaac`
- Draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12
- Validation base: `feature/unified-control-plane-validation-base-v6`
- Windows CI run #138: `51095022479`, running against exact HEAD `ff4ecff43f4b66904c141cc14bca44a27ee0aaac` when checkpointed.
- Run #135 on previous HEAD `8d1f42f1c61cb063991f6092fb0f6f1d66c25b54` passed frontend build but failed Rust formatting. Exact rustfmt differences were applied in this revision.
- Runs #124/#125 on older HEAD passed frontend build and formatting but failed one test because the Codex cancel handshake test accidentally used a simulation task fixture. The fixture was corrected to `mode=codex`; immediate simulation cancellation is separately tested.
- No merge or deployment.

## Implemented
- Atomic `ActiveCodexTurn` state holds task ID and turn ID together to avoid cross-turn races.
- Captures Codex turn ID from `turn/start` response and `turn/started` event.
- Reader thread dispatches pending JSON-RPC responses to waiting requests.
- `turn/interrupt` sends exact `threadId` and `turnId`, with 10-second acknowledgement timeout.
- Native cancellation first persists `cancel_requested`; it interrupts only if the requested task ID matches the task ID paired with the active turn in one atomic snapshot.
- No uncorrelated thread-wide interrupt or fallback if turn ID is unknown.
- Final task status still depends on the correlated `turn/completed` event, not the interrupt acknowledgement alone.
- If interrupt cannot be confirmed, the task remains `cancel_requested`; renderer reloads native state and permits retry.
- Tests cover rejecting another task and requiring a confirmed turn ID.
- Updated Rust formatting per the exact diff from run #135.

## Verification
- Run #135: frontend build passed; rustfmt failed on formatting in `src-tauri/src/lib.rs`; Rust tests were skipped.
- Current run #138 is the first CI against exact HEAD `ff4ecff43f4b66904c141cc14bca44a27ee0aaac`; frontend build was in progress at checkpoint time.
- No local Rust toolchain/test result is claimed.

## Remaining limitations
- Task creation still accepts a renderer-supplied full record; replace with narrow native intent, native-generated ID/time and persistent idempotency key.
- Authenticated loopback bridge, pairing approval, expiring/revocable sessions, origin validation and rate limiting not implemented.
- Tailscale Serve/Funnel, Supabase shared queue, PC replication, lease/fencing and PC1 failover not implemented.
- PhoneControl remains UI/client only; it is not end-to-end operational.
- No production deployment, merge, or 3D office/camera/agent movement changes.

## Next
1. Confirm run #138 against this exact SHA; fix any remaining frontend, rustfmt, compile or test issue.
2. Replace renderer full-record task creation with native-generated identity/time and idempotency.
3. Implement authenticated loopback bridge only after the native task API boundary is complete.

## Rollback
- Previous interrupt implementation before rustfmt retry: `8d1f42f1c61cb063991f6092fb0f6f1d66c25b54`.
- Previous lifecycle checkpoint: `5a99a7501d99091c5b9f811d1d11ddee9f285269`.
