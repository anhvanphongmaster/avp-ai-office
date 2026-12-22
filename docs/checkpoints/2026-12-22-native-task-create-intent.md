# Checkpoint — Native task creation intent and idempotency

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Exact code HEAD: `ee584a3be5422816d563f3c0af5826d4f08afd5e`
- Draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12
- Validation base: `feature/unified-control-plane-validation-base-v7`
- Windows CI push run #153: `51097062966`; PR run #154: `51097082325`; both are for the exact HEAD and pending at checkpoint time.
- Previous run #140 on `e481314e6af7633008643076655137b1615667b4` passed frontend build, Rust formatting and Windows Task Store tests.
- Runs #151/#152 on prior HEAD `b256148370df7cf0a044999718eff0aa91a3d28b` passed frontend build but failed rustfmt. The exact reported formatting diffs were applied in this HEAD.
- No merge or production deployment.

## Implemented
- Replaced the Tauri `desktop_tasks_create(task: Value)` full-record API with a narrow native intent: `idempotencyKey`, `title`, `prompt`, `mode`, `summary`, and optional `selectedAgents` for simulation only.
- Native Task Store now generates task ID, UTC ISO-8601 `createdAt`, initial `queued` status, default priority and progress.
- Native validates key length, title, prompt, summary, supported mode and selected-agent constraints before creating the task.
- Persistent `idempotencyKey` is stored inside the encrypted task snapshot. Repeating the same key and same intent returns the original task; reusing a key with different intent is rejected.
- Idempotency is checked while holding the Task Store mutex, so concurrent duplicate requests cannot create duplicate records.
- Renderer no longer submits a complete task record to native create. It reloads the authoritative native snapshot after creation.
- Renderer retains a pending idempotency key for retries of the same mode/prompt and replaces it when the intent changes.
- Existing renderer simulation patch remains limited to simulation tasks; task identity and creation time are immutable.
- Added tests for native ID/timestamp creation, repeated idempotent create, conflicting key reuse, and UTC timestamp formatting.

## Verification
- Runs #151/#152 on previous HEAD `b256148370df7cf0a044999718eff0aa91a3d28b`: frontend build passed; rustfmt failed on five formatting differences in `task_store.rs`; exact differences corrected.
- Runs #153/#154 on exact HEAD `ee584a3be5422816d563f3c0af5826d4f08afd5e`: pending at checkpoint time. Do not claim green until frontend, rustfmt and Windows Task Store tests all pass.
- No local Rust toolchain/test result is claimed.

## Remaining limitations
- Authenticated loopback bridge, pairing approval, expiring/revocable sessions, origin validation, CORS preflight and rate limiting are not implemented.
- PhoneControl remains UI/client only and cannot control Desktop end-to-end.
- Tailscale Serve/Funnel, Supabase authoritative shared queue, PC replication, lease/fencing and PC1 failover remain unimplemented.
- No production deployment, merge, or 3D office/camera/agent movement changes.

## Next
1. Confirm runs #153/#154 against exact HEAD; fix any build, rustfmt or Rust test failure.
2. Design and implement authenticated loopback bridge with pairing and explicit local approval; do not expose task mutation until authentication, authorization and revocation are tested.
3. Later add Tailscale Serve only after local bridge safety is proven.

## Rollback
- Previous fully validated lifecycle + correlated interrupt HEAD: `e481314e6af7633008643076655137b1615667b4` (CI run #140 passed).
- Current native task creation checkpoint: `ee584a3be5422816d563f3c0af5826d4f08afd5e`.
