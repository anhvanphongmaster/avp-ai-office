# AVP AI OFFICE — Mobile/Desktop Bridge Contract

Status: design contract; phase 1 loopback health and pairing endpoints are implemented, but not manually validated or exposed through Tailscale Serve.
Scope: phone browser as a remote control for the Windows Desktop runtime.
Network assumption: Desktop and phone are signed in to the same private Tailscale tailnet. Tailscale Serve may proxy to the loopback bridge over tailnet HTTPS after separate manual setup; Serve is not configured by this implementation. Never use Funnel, public port forwarding, or a public unauthenticated endpoint.

## 1. Authority and operating rules

- The Windows Desktop app is the sole authority for task execution, Codex sessions, task status, agent dispatch, and result records.
- The phone is a control client. It may submit, list, reprioritize, cancel, and inspect tasks; it must not execute AI work itself.
- A phone action is accepted only by a paired, authenticated Desktop bridge.
- Desktop unavailable, bridge stopped, tailnet disconnected, or session expired means the UI reports Offline/Disconnected. Do not queue work silently on the phone and do not fall back to a paid API.
- Simulation must be labelled as simulation. It must never be represented as real AI execution.
- Preserve the existing 5-active-task limit and Desktop scheduler semantics. Do not create a second independent scheduler on the phone.

## 2. Pairing and session lifecycle

Pairing must be initiated and approved on the Desktop, not by an unauthenticated phone request.

1. Desktop generates a cryptographically random, single-use six-digit pairing code with a 90-second expiry.
2. Phone submits the code to POST /api/v1/pair/exchange with a client name and client-generated idempotency ID. The bridge returns HTTP 202 with a short-lived pending request ID; this does not issue a session.
3. Desktop displays the requesting client and requires explicit local approval or denial. The bridge includes the authenticated Tailscale login in the displayed client label.
4. Pending approval expires after 120 seconds. Pairing codes are single-use and five failed attempts invalidate the current code.
5. Phone polls POST /api/v1/pair/poll with the pending request ID in the JSON body (never in the URL). It receives HTTP 202 while pending, or HTTP 200 with the 256-bit session token after Desktop approval. The token is delivered once.
6. The session is created when the approved token is retrieved. Session lifetime is eight hours; at most five active sessions are allowed. Desktop can revoke all sessions. Individual remote-session revocation is not exposed yet.
7. Pairing codes and session tokens must never be written to logs, analytics, Supabase, task prompts, or Git.

Current implementation policy: pairing code TTL 90 seconds; pending approval TTL 120 seconds; five failed attempts invalidate the code; session absolute lifetime eight hours; maximum five active sessions. There is no idle timeout yet. The Native process holds session tokens in memory only; they are not persisted. The phone keeps its token in React memory only, not secure browser storage, so reloading the page requires pairing again.

## 3. Transport and request security

- Bridge binds only to 127.0.0.1 on Desktop. Tailscale Serve is the only intended remote transport.
- Require HTTPS at the phone-facing endpoint.
- Validate the exact allowed web origin(s); reject unknown origins. CORS is not authentication.
- Require the session token on every protected request, using an Authorization bearer header.
- Enforce request size limits, strict JSON schemas, content-type checks, rate limits, and bounded timeouts.
- Use cryptographically secure random values. Compare token verifiers in constant time.
- Use an idempotency key for task creation so retries cannot create duplicate tasks.
- Validate task IDs and ownership before cancel/reprioritize/read operations.
- Do not accept arbitrary filesystem paths, shell commands, executable names, or raw Codex JSON-RPC from the phone.
- Do not expose the Codex app-server port or stdin/stdout to the network.
- Treat disconnects and timeouts as unknown outcomes until Desktop state is queried; do not report success based only on a client timeout.

## 4. Proposed API v1

All protected session/task endpoints require a valid paired session. Health is available to authenticated tailnet clients. Pair exchange and pair poll use short-lived pairing capabilities and local Desktop approval; pair poll is not session-authenticated.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/v1/health | Read-only Desktop/bridge status and protocol version |
| POST | /api/v1/pair/exchange | Submit a one-time code and create a pending approval request |
| POST | /api/v1/pair/poll | Poll pending approval and receive the one-time session token |
| GET | /api/v1/session | Verify session and return capabilities |
| DELETE | /api/v1/session | Revoke current phone session |
| GET | /api/v1/state | Snapshot: Desktop status, runtime status, active tasks, queue capacity |
| GET | /api/v1/tasks | List task summaries with cursor pagination |
| POST | /api/v1/tasks | Submit a task with idempotency key |
| GET | /api/v1/tasks/{taskId} | Read task details, progress, timeline, result |
| POST | /api/v1/tasks/{taskId}/priority | Mark/reorder task using Desktop scheduler rules |
| POST | /api/v1/tasks/{taskId}/cancel | Request cancellation through Desktop scheduler |
| GET | /api/v1/events | Server-sent events for task/runtime updates (optional phase 2) |

### Task submission body

\`\`\`json
{
  "prompt": "User's task description",
  "mode": "codex",
  "clientRequestId": "random-client-generated-id"
}
\`\`\`

For the approved architecture, the phone may request only modes explicitly enabled by Desktop. Web/mobile must not select or invoke Codex directly. Desktop policy chooses and validates the actual runtime. The initial implementation should expose only the normal approved task path; Simulation is a visibly separate test mode.

### Task status vocabulary

Use the Desktop's authoritative states, normalizing only for transport:
- queued
- running
- completed
- failed
- cancelled

Include timestamps, progress, current stage, concise summary, and result reference when available. Never synthesize progress or completion on the phone.

## 5. Error contract

Return a stable JSON error shape:

\`\`\`json
{
  "error": {
    "code": "DESKTOP_OFFLINE",
    "message": "Desktop runtime is not reachable.",
    "retryable": true,
    "requestId": "server-generated-id"
  }
}
\`\`\`

Initial codes: PAIRING_CODE_INVALID, PAIRING_CODE_EXPIRED, PAIRING_APPROVAL_REQUIRED, SESSION_INVALID, SESSION_EXPIRED, SESSION_REVOKED, ORIGIN_NOT_ALLOWED, DESKTOP_OFFLINE, RUNTIME_UNAVAILABLE, TASK_LIMIT_REACHED, TASK_NOT_FOUND, TASK_STATE_CONFLICT, IDEMPOTENCY_CONFLICT, INVALID_REQUEST, RATE_LIMITED.

## 6. Frontend behavior

- Show a persistent connection state: Not paired, Connecting, Online, Offline, Session expired.
- Show which Desktop instance is paired, without exposing secrets.
- Disable task actions while Offline or session-invalid.
- On reconnect, fetch the authoritative snapshot and reconcile task state; never assume a previous timed-out request failed or succeeded.
- Provide explicit actions to Pair, Reconnect, and Disconnect/Revoke.
- Phone UI must remain a control surface; do not redesign the 3D office scene as part of this work.

## 7. Implementation sequence and acceptance criteria

1. Review current task model and scheduler; define a single shared Desktop task service rather than duplicating localStorage state.
2. Implement Desktop-owned pairing, session storage, revocation, and loopback bridge.
3. Add read-only state/task endpoints first.
4. Add task creation with idempotency, then priority and cancellation.
5. Add phone UI and reconnect reconciliation.
6. Add event streaming only after polling and authorization are stable.

Acceptance:
- An unpaired phone cannot read tasks or submit commands.
- An expired/revoked token is rejected.
- A non-allowlisted origin is rejected.
- Repeated task submission with the same idempotency key creates exactly one task.
- Five-active-task limit is enforced by Desktop, even with multiple phones.
- Desktop shutdown produces Offline; no task is falsely reported as running or completed.
- No Codex app-server interface is exposed over the network.
- No paid API fallback occurs.
- All security and lifecycle tests pass before enabling task-control endpoints.

## 8. Current repository observations

The current frontend stores task records in browser localStorage. The current Tauri Rust layer registers Codex commands (codex_connect, codex_status, codex_poll, codex_send_prompt) and communicates with the local Codex app-server over child-process stdin/stdout. The phone bridge must not expose these commands or transport directly. A Desktop-owned task service and explicit bridge authorization layer are required before remote control can be considered safe.

This document is a design contract with a partial implementation status recorded in section 9. It does not claim that remote task control, session validation endpoints, or Tailscale Serve connectivity have been implemented.

## 9. Current implementation status — 2026-12-22

Code branch: feature/unified-control-plane-v1
Validated code SHA: 3918b264bc0585fce7b4553c42f21074e578d72c
Draft PR #12: https://github.com/anhvanphongmaster/avp-ai-office/pull/12
Windows PR CI run #51105834891: SUCCESS (frontend build, Rust formatting, Windows Rust tests; 36 tests passed).

### Implemented in phase 1
- Desktop starts a Hyper HTTP/1.1 bridge on 127.0.0.1:39741. It is not bound to LAN interfaces.
- GET /api/v1/health returns bridge online status, Desktop display name and protocol version.
- POST /api/v1/pair/exchange accepts the expected pairing fields and returns a pending request ID with HTTP 202.
- POST /api/v1/pair/poll accepts the request ID in the JSON body (not URL), returns HTTP 202 while waiting or HTTP 200 with the approved one-time token.
- Native pairing authority requires Desktop approval, expires pending requests, rejects repeated approval, does not create a session until token retrieval, and prevents a denied/unclaimed request from leaving an active session.
- PhoneControl waits for Desktop approval and polls the pairing endpoint. The token remains in page memory only.
- Remote task creation and task mutation controls are deliberately disabled. No task snapshot endpoint exists yet.

### Transport guardrails currently implemented
- Bind only to IPv4 loopback 127.0.0.1, port 39741.
- Require Origin exactly https://anhvanphongmaster.github.io; no wildcard CORS and no credentialed CORS.
- Require a syntactically valid Tailscale Serve Host ending in .ts.net and a non-empty Tailscale-User-Login identity header.
- CORS preflight allowlists GET/POST/DELETE and Authorization/Content-Type/Idempotency-Key.
- HTTP/1 parser limits: 32 headers, 16 KiB header size/buffer, five-second header read timeout, ten-second request timeout, no keep-alive.
- Pairing request body limit: 2 KiB; concurrent connections capped at 32; loopback-peer request rate capped at 120 per minute.
- Pair exchange retries are idempotent for the same client request ID and client label during the pending-request cache window. Poll request IDs are sent in a JSON body, not a URL.
- Pairing tokens are not written to persistent storage or logs by this bridge.

### Explicit limitations — not yet accepted for production remote access
- Tailscale Serve has NOT been configured. No Funnel, port forwarding or public ingress was created. The bridge is not remotely reachable until Serve is separately configured and manually tested.
- Host validation currently checks a valid .ts.net hostname pattern, not an exact pinned machine FQDN. Rate limiting sees the loopback proxy peer address, not the original remote client IP; per-Tailscale-identity throttling is not implemented.
- There are no HTTP endpoints yet for GET /api/v1/session, DELETE /api/v1/session, GET /api/v1/state, task list/create/detail/priority/cancel, or event streaming. Native session validation and revocation primitives exist, but they are not exposed over HTTP.
- The phone cannot verify a revoked/expired session until a protected endpoint is implemented. Its local Disconnect action clears the page token; actual revocation currently requires Desktop's revoke-all control.
- If the one-time token response is lost after the bridge has created the session, the client may need to pair again and an unreachable token-backed session can remain until expiry or Desktop global revocation.
- Unit tests cover host/login validation, CORS header allowlisting, rate limiting and pairing lifecycle. There is not yet a Windows loopback HTTP integration test or a manual iPhone-to-Desktop test.
- The 36 passing Windows tests and frontend build validate compilation/unit behavior only; they do not prove a live Tailscale Serve route or remote phone connectivity.
- No Supabase authoritative shared queue, PC replication, single-writer lease/fencing or PC1 failover.

### Next implementation gates
1. Add exact Desktop FQDN pinning and per-Tailscale-login throttling; test hostile Host/Origin, malformed/duplicate JSON fields, oversized bodies, timeouts and request replay over a real loopback socket.
2. Add a robust pairing-token acknowledgement/retry contract so a lost HTTP response cannot strand an active session.
3. Expose authenticated session validation and revocation, then read-only task snapshot.
4. Only after those tests pass, add task creation, priority and cancellation endpoints.
5. Configure Tailscale Serve manually only after the local bridge and negative security tests pass; keep Funnel disabled.
