# Checkpoint — Native lifecycle boundary, formatting pass 2

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Code HEAD: `356db6a55283cda21fdda922dd265dd2abf52b23`
- Base: `9ad296b688de617e96f05f098f33b7186b69f863`
- Draft PR #11: https://github.com/anhvanphongmaster/avp-ai-office/pull/11
- Validation base: `feature/unified-control-plane-validation-base-v4`
- Windows CI run #121: `51093529896`, in progress when this checkpoint was created.
- Run #118 failed rustfmt on earlier HEAD `fa44c4ec990d821b5c6ccdcf549bc08375ec80ae`; current commit applies the exact remaining formatting diffs from that run.
- PR #10 closed as superseded; PR #11 is the active draft. No merge or deployment.

## Implementation retained
- Renderer full-record `desktop_tasks_update(task)` IPC and native store method removed.
- Renderer task patching is restricted to simulation mode by `desktop_tasks_patch_simulation`; native code rejects Codex/Local task IDs on that command.
- Native `codex_send_prompt` owns Codex queued-to-running transition.
- Native Codex event reader owns correlated turn completion and start-error transitions, storing result text; React reloads Task Store instead of authoring Codex terminal state.
- Native Task Store owns simulation cancellation and running external task `cancel_requested` semantics.
- Native startup recovery persists `running` and `cancel_requested` as `interrupted`.
- Regression tests cover recovery, simulation cancellation, rejection of renderer patches for Codex tasks, and native Codex start/finish.

## Verification
- Run #115: frontend build passed; rustfmt failed on first set of formatting differences.
- Run #118: frontend build passed; rustfmt failed on additional formatting differences.
- Run #121 is the first run against exact HEAD `356db6a55283cda21fdda922dd265dd2abf52b23`; final result pending.
- No local Rust toolchain available; no local Rust test/format result claimed.
- No production deployment, merge, bridge, Tailscale Serve/Funnel, Supabase replication, failover or 3D changes.

## Known limitations
- Codex cancellation only records `cancel_requested`; native `turn/interrupt` correlated to the active Codex turn is not yet sent.
- Task creation still accepts a full renderer-provided record and renderer-provided ID/time; next step is native-generated identity/time and idempotency.
- Local runtime not implemented.
- Authenticated loopback bridge, pairing/approval, expiring/revocable sessions, origin validation, rate limits and remote endpoints not implemented.
- No authoritative Supabase shared queue, Tailscale Serve, PC replication, lease/fencing or failover.
- PhoneControl is still UI/client only and not end-to-end operational.

## Next
1. Verify run #121 for exact HEAD; fix any remaining CI failures.
2. Implement correlated Codex `turn/interrupt`, with a test proving an unrelated task cannot be interrupted.
3. Replace full-record create with a narrow native create intent, native ID/timestamp and idempotency key.
4. Proceed to authenticated loopback bridge only after native authority is complete.

## Rollback
- Previous checkpoint HEAD: `0128415811f23ead78691673bd9d05690c463151`.
- Current code HEAD: `356db6a55283cda21fdda922dd265dd2abf52b23`.
