# Checkpoint — Correlated Codex interrupt, rustfmt pass 2

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Exact code HEAD: `e481314e6af7633008643076655137b1615667b4`
- Draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12
- Validation base: `feature/unified-control-plane-validation-base-v7`
- Windows CI run #140: `51095352643`, running against exact HEAD when checkpointed.
- Run #138 on previous HEAD `ff4ecff43f4b66904c141cc14bca44a27ee0aaac` passed frontend build but failed rustfmt on two final import-order / response-line formatting differences. Those exact changes are applied here.
- Run #135 on earlier HEAD failed rustfmt; no Rust tests ran on #135 or #138.

## Implementation
- Native active Codex state is one mutex-protected pair of task ID and turn ID.
- Captures turn ID from `turn/start` response and `turn/started`.
- A pending JSON-RPC response dispatcher routes the `turn/interrupt` acknowledgement back to the waiting native command.
- Cancellation persists `cancel_requested`, then sends `turn/interrupt` only if the requested task ID matches the task ID in the same atomic active-turn snapshot.
- Waits up to 10 seconds for interrupt acknowledgement; final terminal status still comes from the matching `turn/completed` event.
- No fallback to thread-wide interrupt. Unknown turn ID or failed acknowledgement leaves task `cancel_requested` and UI allows retry.
- Corrected Codex cancellation test fixture to use mode `codex`; simulation immediate cancellation is covered separately.
- Added tests for mismatched task rejection and missing turn ID.

## Verification
- Run #138: frontend build passed; rustfmt failed on import ordering and one response pointer line; Rust tests skipped.
- Run #140 is the first check against exact HEAD `e481314e6af7633008643076655137b1615667b4`; pending.
- No local Rust toolchain/test result claimed.

## Remaining
- Full-record renderer task creation still exists. Next replace it with narrow native intent, native-generated task ID/time and persistent idempotency.
- Authenticated loopback bridge/pairing/session revoke/origin validation/rate limits not implemented.
- No Tailscale Serve/Funnel, Supabase shared queue, PC replication, lease/fencing or PC1 failover.
- No merge, production deployment or 3D changes.

## Next
1. Verify run #140 against exact SHA.
2. Implement native task creation intent and remove renderer full-record create IPC.
3. Only then proceed to authenticated loopback bridge.

## Rollback
- Previous rustfmt retry HEAD: `ff4ecff43f4b66904c141cc14bca44a27ee0aaac`.
- Previous lifecycle checkpoint: `5a99a7501d99091c5b9f811d1d11ddee9f285269`.
