# AVP AI OFFICE — Mobile/Desktop Bridge Contract

Status: design specification; phone Web UI/client partially implemented on `feature/phone-control-ui`; Desktop bridge and pairing server are NOT implemented
Scope: phone browser as a remote control for the Windows Desktop runtime.
Network assumption: Desktop and phone are signed in to the same private Tailscale tailnet. Tailscale Serve exposes the loopback bridge over tailnet HTTPS only. Never use Funnel, public port forwarding, or a public unauthenticated endpoint.

## 1. Authority and operating rules

- The Windows Desktop app is the sole authority for task execution, Codex sessions, task status, agent dispatch, and result records.
- The phone is a control client. It may submit, list, reprioritize, cancel, and inspect tasks; it must not execute AI work itself.
- A phone action is accepted only by a paired, authenticated Desktop bridge.
- Desktop unavailable, bridge stopped, tailnet disconnected, or session expired means the UI reports Offline/Disconnected. Do not queue work silently on the phone and do not fall back to a paid API.
- Simulation must be labelled as simulation. It must never be represented as real AI execution.
- Preserve the existing 5-active-task limit and Desktop scheduler semantics. Do not create a second independent scheduler on the phone.

## 2. Pairing and session lifecycle

Pairing must be initiated and approved on the Desktop, not by an unauthenticated phone request.

1. Desktop generates a cryptographically random, single-use numeric pairing code with a short expiry (recommended: 6–8 digits, 2 minutes).
2. Desktop displays the code and a confirmation prompt naming the requesting phone/client.
3. Phone submits the code to the bridge over the private HTTPS tailnet address.
4. Desktop validates expiry, one-time use, attempt limits, and explicit local approval.
5. The current Web client sends `POST /api/v1/pair/exchange` with `{ code, clientName, clientRequestId }` and expects `{ sessionToken, expiresAt, desktop }`. The response token is held in React memory only; it is not written to localStorage, IndexedDB, URL, or logs. A page reload therefore requires pairing again.
6. All subsequent protected calls send `Authorization: Bearer <sessionToken>`. `GET /api/v1/state` supplies the current snapshot. The token must be opaque, high entropy, scoped to this bridge/device, and revocable.
7. Token is scoped to this AVP bridge, expires, and can be revoked from Desktop. Re-pairing is required after revocation.
8. Pairing codes and session tokens must never be written to logs, analytics, Supabase, task prompts, or Git.

Suggested initial policy: pairing code TTL 120 seconds; session idle timeout 12 hours; absolute lifetime 7 days. These are defaults to review, not immutable requirements.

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

All endpoints except health and pairing-code exchange require a valid paired session.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/v1/health | Read-only Desktop/bridge status and protocol version |
| POST | /api/v1/pair/exchange | Exchange a one-time pairing code after Desktop approval |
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

## 9. Current Web client implementation (feature branch)

`src/PhoneControl.tsx` and its styles provide a mobile-first control surface, Tailscale hostname validation, health check, pairing-code entry, in-memory session handling, task snapshot view, submit/priority/cancel client calls, and explicit offline/error states. The public GitHub Pages build remains unchanged until a reviewed merge. The UI cannot connect successfully until the Desktop bridge implements this contract. No task is queued offline. The client does not persist the session token; refreshing the page requires pairing again.

The Desktop bridge, actual pairing approval UI, session verifier storage, endpoint authorization, CORS/preflight handling, rate limiting, and remote task APIs are NOT implemented by this UI-only phase.
