# Checkpoint — Native lifecycle boundary, formatted validation revision

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Code HEAD: `fa44c4ec990d821b5c6ccdcf549bc08375ec80ae`
- Base: `9ad296b688de617e96f05f098f33b7186b69f863`
- Draft PR #10: https://github.com/anhvanphongmaster/avp-ai-office/pull/10
- Validation base: `feature/unified-control-plane-validation-base-v3`
- Windows CI run #118: `51093222660`, in progress at checkpoint time.
- Run #115 (`51092829048`) tested prior HEAD `4c7c0b154661374babc05a2314bd352030419f24`: frontend build passed; rustfmt failed on formatting-only differences. Those exact rustfmt changes were applied in this revision.
- PR #9 closed as superseded; PR #8 also closed as superseded. Neither was merged.

## Implemented
- Removed renderer full-record task update IPC and the full-record Task Store update method.
- Replaced renderer lifecycle persistence with `desktop_tasks_patch_simulation`, guarded in native code so it rejects non-simulation tasks.
- Codex task start is now native-owned: `codex_send_prompt` validates and persists queued-to-running.
- Codex turn completion and turn-start errors are persisted by the native event reader against the correlated AVP task ID. React reloads Task Store state rather than deciding Codex completion/failure.
- Native cancellation is used for all Desktop tasks. Running simulation tasks are cancelled immediately; running external-runtime tasks enter `cancel_requested`.
- Startup recovery for in-flight tasks remains native and durable.
- Added Windows-only tests for startup recovery, renderer patch rejection for Codex tasks, immediate simulation cancellation and native Codex start/finish.
- Removed unused frontend parsing helpers after moving Codex result lifecycle handling to native code.

## Verification
- Run #115 frontend build passed but Rust formatting failed. Current code was formatted to match the CI diff.
- Run #118 is the first validation run for exact HEAD `fa44c4ec990d821b5c6ccdcf549bc08375ec80ae`; its result is pending.
- No local Rust toolchain is available in this environment; no local cargo/rustfmt success is claimed.
- No merge, production deployment, network bridge, or 3D scene modification.

## Remaining limitations
- Codex cancellation persists `cancel_requested` but does not yet send a correlated `turn/interrupt` to Codex app-server.
- Task creation still accepts a renderer-supplied full task record, including ID and timestamps.
- Local runtime is not implemented.
- Authenticated loopback bridge, pairing approval, expiring/revocable sessions, origin validation, rate limiting and remote task endpoints are not implemented.
- No Supabase shared queue, Tailscale Serve/Funnel, PC-to-PC replication, lease/fencing or failover.
- PhoneControl remains UI/client only and is not end-to-end operational.

## Next
1. Confirm all run #118 checks pass on this exact SHA.
2. Implement correlated Codex `turn/interrupt` and verify it cannot interrupt a different AVP task.
3. Replace full-record task creation with a narrow native request, native-generated ID/timestamp and idempotency key.
4. Only then proceed to authenticated loopback bridge and later Tailscale Serve.

## Rollback
- Previous implementation checkpoint: `0128415811f23ead78691673bd9d05690c463151`.
- Current formatted lifecycle-boundary HEAD: `fa44c4ec990d821b5c6ccdcf549bc08375ec80ae`.
- Revert code branch to the previous checkpoint if the native lifecycle boundary fails validation.
