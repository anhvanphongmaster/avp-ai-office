# Checkpoint — Native lifecycle boundary, formatting pass 3

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Code HEAD: `5a99a7501d99091c5b9f811d1d11ddee9f285269`
- Base: `9ad296b688de617e96f05f098f33b7186b69f863`
- Active draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12
- Validation base: `feature/unified-control-plane-validation-base-v5`
- Windows CI runs #124 (`51093809087`) and #125 (`51093818992`) were both in progress when checkpoint was created.
- Run #121 tested previous HEAD `356db6a55283cda21fdda922dd265dd2abf52b23`: frontend build passed; rustfmt failed only on two remaining formatting differences in `src-tauri/src/lib.rs`. Those exact changes were applied in current HEAD.
- PR #11 closed as superseded. No merge or deployment.

## Implementation
- Renderer full-record task update IPC and Task Store method removed.
- Renderer patch endpoint is simulation-only and native code checks task mode.
- Native Task Store owns crash recovery and simulation cancellation.
- Native Codex runtime owns queued-to-running and correlated terminal transitions; React reloads the native snapshot rather than writing Codex lifecycle status.
- Windows regression tests cover recovery, simulation cancellation, renderer patch rejection for Codex tasks and native Codex start/finish.

## Verification
- Run #121: frontend build success; rustfmt failure on two remaining `lib.rs` formatting differences.
- Current exact HEAD is being checked by runs #124 and #125. Do not claim green until the run(s) complete and Windows Task Store tests pass.
- No local Rust toolchain is available; no local cargo/rustfmt result claimed.
- No merge, production deployment, bridge, Tailscale Serve/Funnel, Supabase replication, failover or 3D changes.

## Remaining limitations
- Codex cancellation currently persists `cancel_requested` but does not yet send correlated `turn/interrupt`.
- Task creation still accepts a full renderer-provided record, including ID and timestamps.
- Local runtime not implemented.
- Authenticated loopback bridge, pairing, session expiry/revocation, origin validation, rate limits and remote task endpoints not implemented.
- No Supabase shared queue, Tailscale Serve, PC replication, lease/fencing or failover. PhoneControl remains client UI only.

## Next
1. Confirm exact HEAD CI and fix any remaining issues.
2. Implement correlated Codex `turn/interrupt`.
3. Replace full-record task creation with native-generated identity/time and idempotency.
4. Implement authenticated loopback bridge only after native authority is complete.

## Rollback
- Previous checkpoint: `0128415811f23ead78691673bd9d05690c463151`.
- Current HEAD: `5a99a7501d99091c5b9f811d1d11ddee9f285269`.
