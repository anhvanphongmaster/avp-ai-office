# Checkpoint — Loopback HTTP bridge phase 1: health and pairing

## Metadata
- Date: 2026-12-22
- Code branch: feature/unified-control-plane-v1
- Exact code HEAD: 3918b264bc0585fce7b4553c42f21074e578d72c
- Draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12 (open, draft, unmerged).
- Windows PR CI run #51105834891: SUCCESS. Job 157812867004; frontend dependency install, frontend build, Rust setup, rustfmt and Windows tests all passed. 36 tests passed.
- No merge, production deployment, Tailscale Serve setup or public exposure.

## Implemented
- Added src-tauri/src/bridge.rs using Hyper/Tokio.
- Desktop starts an HTTP/1.1 listener on 127.0.0.1:39741 only.
- Exposed only GET /api/v1/health, POST /api/v1/pair/exchange and POST /api/v1/pair/poll.
- Pair exchange returns HTTP 202 with pending request ID. Pair polling accepts the request ID in the JSON body, not the URL, and returns a one-time session token only after local Desktop approval.
- PhoneControl now polls for approval and stores the issued token in page memory. Remote task APIs and task controls remain disabled.
- Hardened pairing authority: session is created only when the approved token is retrieved; repeated approval is rejected; denying an approved-but-unclaimed request leaves no active session; successful token retrieval clears the pending request.
- Transport guards: exact GitHub Pages Origin allowlist; .ts.net Host pattern validation and required Tailscale identity header; no wildcard/credentialed CORS; strict allowed CORS methods/headers; 2 KiB pairing body limit; 32 concurrent connections; 32 headers; 16 KiB header limit/buffer; five-second header read timeout; ten-second request timeout; no keep-alive; 120 requests/minute per loopback peer; exchange idempotency cache; one-time poll token delivery.
- Updated docs/MOBILE-DESKTOP-BRIDGE-CONTRACT.md with actual phase 1 behavior and limitations.

## Verification
- Exact code SHA 3918b264bc0585fce7b4553c42f21074e578d72c passed Windows PR CI run #51105834891.
- Frontend build: PASS.
- Rust formatting: PASS.
- Windows Rust tests: PASS, 36 passed, 0 failed.
- CI validates compilation and unit tests only. No live loopback HTTP integration test, manual Desktop startup test, or iPhone/Tailscale test has been performed.
- Push run #51105811901 remained in progress at last check; PR run #51105834891 is the completed green validation for this exact SHA.

## Security boundary / known limitations
- Tailscale Serve is NOT configured. No Funnel, port forwarding, public ingress or deployment was performed. Remote phone access is not yet operational end-to-end.
- Host check accepts a valid .ts.net pattern; exact machine FQDN pinning is not implemented.
- Rate limiter sees the local loopback proxy address; per-Tailscale-identity throttling is not implemented.
- There are no HTTP session validation/revoke endpoints and no task snapshot or task mutation routes. Native session validation/revocation primitives are not yet exposed over HTTP.
- PhoneControl's Disconnect clears its in-memory token only; actual revocation currently uses Desktop revoke-all.
- If the one-time approved token response is lost after the server creates the session, an inaccessible session can remain until expiry or Desktop global revoke. A pairing acknowledgement/retry design is required before production.
- No integration tests yet for hostile Origin/Host, malformed/duplicate JSON, oversized bodies, request timeouts, replay, or live Tailscale Serve behavior.
- No Supabase authoritative queue, PC replication, single-writer lease/fencing or PC1 failover.
- No merge, production deploy, 3D scene/camera/agent movement changes.

## Next
1. Add exact Host pinning and per-Tailscale-identity rate limiting.
2. Add pairing-token acknowledgement/retry semantics and HTTP session validation/revocation.
3. Add loopback HTTP integration tests and negative security tests.
4. Add authenticated read-only task snapshot.
5. Only then add remote task create/priority/cancel routes.
6. Manually test Desktop startup and loopback bridge on Tuấn / PC2; configure Tailscale Serve only after those checks pass, with Funnel disabled.

## Rollback
- Previous validated native pairing code: 113b1a0133405bb1b170f6e81f8184eb89829663.
- Current phase 1 bridge implementation: 3918b264bc0585fce7b4553c42f21074e578d72c.
- PR CI run: 51105834891.