# Checkpoint — Loopback bridge hardening phase 2

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Exact validated code HEAD: `ee239127156752ee4b05fa307cc9210afe61228b`
- Draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12 (open, draft, unmerged).
- Windows CI push run #201: `51111561251`, job `157832972478`: SUCCESS.
- Verified on this exact SHA: frontend dependency install/build, Rust setup, `cargo fmt --check`, Windows Desktop tests.
- No merge, deployment, Tailscale Serve configuration, or public exposure.

## Implemented
- Exact Tailscale Serve Host pinning:
  - Desktop reads `AVP_TAILSCALE_SERVE_HOST` at startup.
  - The configured value must be a valid canonical `.ts.net` FQDN.
  - Incoming Host must match that exact pinned FQDN (DNS case-insensitive comparison); another machine's valid `.ts.net` hostname is rejected.
  - If the variable is absent or invalid, the bridge fails closed with `HOST_PIN_NOT_CONFIGURED`; it does not fall back to suffix-only validation.
- Per-Tailscale-identity throttling:
  - Maximum 60 requests/minute per normalized `Tailscale-User-Login`.
  - Retains a separate loopback-peer ceiling of 120 requests/minute.
  - Rate-limit bucket count is capped at 256 and expired buckets are pruned to bound memory.
- Pairing acknowledgement is now completed by PhoneControl:
  - Phone does not mark itself paired immediately after receiving the one-time token.
  - It sends `POST /api/v1/pair/ack` with the pending request ID in the JSON body and token in the Authorization bearer header.
  - Native acknowledgement is idempotent for the same request ID/token, allowing safe retry if the acknowledgement response is lost.
  - Phone keeps a pending acknowledgement in page memory and exposes a retry action; token is not written to localStorage.
- Added unit coverage for exact Host pinning, fail-closed unconfigured pin, identity-specific rate limits, and independent identities.
- Corrected compile-time ownership of the bearer token before consuming the HTTP request body, and applied exact rustfmt output.

## Verification
- Exact SHA `ee239127156752ee4b05fa307cc9210afe61228b` passed Windows CI run #201 `51111561251`.
- Frontend build: PASS.
- Rust formatting: PASS.
- Windows Desktop tests: PASS.
- Earlier intermediate validation attempts were not accepted as final:
  - Run #192 failed rustfmt.
  - Run #195 passed frontend/rustfmt but exposed a Rust borrow-checker error.
  - Run #197 failed rustfmt on the borrow-fix formatting.
  - Run #199 passed frontend, rustfmt and Windows tests on the immediately preceding SHA `f85fac0732fc20b73e8c6fe7eed93297546bb58c`.
  - Run #201 is the final exact-SHA green validation including the PhoneControl acknowledgement change.
- No local Rust toolchain result is claimed.

## Configuration required before remote use
- The actual PC2 Tailscale DNS FQDN has not been supplied/verified in this checkpoint.
- Set the Windows user environment variable `AVP_TAILSCALE_SERVE_HOST` to the exact PC2 `.ts.net` hostname and fully restart AVP Desktop before the bridge will accept requests.
- Do not guess the hostname. Obtain it from Tailscale on PC2 (for example, `tailscale status`) and verify it matches the phone's configured HTTPS hostname.
- Tailscale Serve is still not configured.

## Security boundary / remaining limitations
- Bridge remains bound only to `127.0.0.1:39741`; no LAN listener.
- Exact Host pinning is implemented but not yet configured with the real PC2 hostname.
- Per-login throttling uses the identity header supplied by Tailscale Serve; the current loopback peer limit remains defense in depth.
- There is still no HTTP session validation or per-session revocation endpoint, no authenticated state/task snapshot, and no task create/priority/cancel route.
- Phone's Disconnect action only clears its in-memory token; server-side revocation still requires Desktop revoke-all.
- No Windows loopback HTTP integration test, hostile Origin/Host end-to-end test, or manual iPhone-to-PC2/Tailscale Serve test has been performed.
- No Supabase authoritative shared queue, PC replication, lease/fencing or PC1 failover.
- No Funnel, port forwarding, production deployment, merge, or 3D scene/camera/agent movement change.

## Next
1. Add Windows loopback HTTP integration and negative security tests (hostile Origin/Host, duplicate headers, malformed/duplicate JSON fields, oversized body, timeouts, replay).
2. Implement authenticated `GET /api/v1/session` and `DELETE /api/v1/session`, including per-session revocation.
3. Add read-only authenticated Desktop state/task snapshot and verify authorization before exposing task data.
4. Manually validate the local bridge on Tuấn / PC2, configure the exact Host pin, then configure Tailscale Serve manually with Funnel disabled.
5. Only after these gates pass, consider remote task mutations. Do not expose task mutation routes yet.

## Rollback
- Previous validated bridge phase 1 SHA: `3918b264bc0585fce7b4553c42f21074e578d72c`.
- Current validated hardening SHA: `ee239127156752ee4b05fa307cc9210afe61228b`.
- Current CI: https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51111561251
