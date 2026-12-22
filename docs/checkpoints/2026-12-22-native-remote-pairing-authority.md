# Checkpoint — Native remote pairing authority (bridge not yet exposed)

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Exact code HEAD: `87352bd53f84544ef34b289edd4396ed2b2bfe66`
- Draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12
- Prior milestone exact SHA `ee584a3be5422816d563f3c0af5826d4f08afd5e` passed Windows PR CI run #154 `51097082325`: frontend build, rustfmt and Windows Task Store tests all succeeded.
- New Windows CI push run #161 `51098459286` is in progress against this exact SHA. Run #159 was triggered on the immediately preceding intermediate commit and is not the final validation target.
- No merge or production deployment.

## Implemented
- Added `src-tauri/src/remote_access.rs` as an in-memory Native authority for remote pairing and sessions.
- Six-digit pairing codes are generated from OS cryptographic randomness (Windows CNG / system RNG; `/dev/urandom` fallback), expire after 90 seconds and are single-use.
- Failed code attempts are limited to five; after the fifth failure the code is invalidated.
- A valid exchange creates a pending request only. It does not issue a session until the Desktop explicitly approves that request.
- Approval issues a 256-bit random bearer token; the token is released to the pairing client once, with an eight-hour session lifetime.
- Session validation, individual session revocation and global revoke are implemented in the Native authority.
- Pending request expires after 120 seconds; max active sessions are limited to five.
- Added Windows-runnable unit tests for local approval gating, one-time token delivery, code single-use/attempt lockout, session revocation and global revoke.
- Added Tauri commands and a local Desktop Settings panel to generate pairing code, inspect pending device, approve/deny and revoke all sessions.
- Added a test correction to avoid the random generated pairing code accidentally matching the test's fixed wrong-code value.
- No HTTP listener, no task mutation API, no CORS surface, no Tailscale Serve/Funnel. PhoneControl remains unable to pair end-to-end until the bridge is implemented.

## Verification
- Previous native task-intent milestone: run #154 passed all three Windows checks on SHA `ee584a3be5422816d563f3c0af5826d4f08afd5e`.
- Current exact SHA `87352bd53f84544ef34b289edd4396ed2b2bfe66`: Windows CI run #161 `51098459286` pending. Do not claim the new pairing module is validated until frontend build, rustfmt and Windows tests all pass.
- Run #159 on intermediate SHA `fac82ea70d8faaa1a8480015137325651f2c8ac3` is not a substitute for final SHA validation.
- No local Rust toolchain/test result is claimed.

## Security boundary / limitations
- This commit is only the Native pairing/session state machine and local approval UI. It does not open a TCP listener.
- Session tokens are held in Native process memory and are not persisted.
- No HTTP origin checks, CORS preflight, request-size limits, rate limiting at transport level, replay/idempotency enforcement at HTTP boundary, TLS termination or Tailscale Serve.
- No remote task create/state/priority/cancel endpoints.
- No Supabase authoritative shared queue, PC replication, lease/fencing or PC1 failover.
- No production deployment, merge, or 3D office/camera/agent movement changes.

## Next
1. Validate exact SHA `87352bd53f84544ef34b289edd4396ed2b2bfe66` via run #161; fix all failures and checkpoint the exact green SHA.
2. Implement a loopback-only HTTP bridge on Desktop with strict request parsing, origin allowlist, no wildcard CORS, no redirects, bounded body size, per-IP throttling and authenticated session validation before any private route.
3. Expose only health and pairing exchange/poll first; keep task mutation routes absent until transport, authentication, revocation and replay/idempotency tests pass.
4. Then add read-only task snapshot; only later task create/priority/cancel.

## Rollback
- Previous validated native task-create checkpoint: `ee584a3be5422816d563f3c0af5826d4f08afd5e` (run #154 passed).
- Current pairing state-machine checkpoint: `87352bd53f84544ef34b289edd4396ed2b2bfe66`.
