# Two-PC Runtime Topology — Normal Coordinator + Protected Codex Worker

Date: 2026-12-22
Status: Architecture approved; implementation not yet deployed.
Repository: anhvanphongmaster/avp-ai-office

## Decision
- Normal PC = Coordinator + Normal Runtime. It receives AVP Web/iPhone control requests, owns the authoritative task queue, routes tasks, tracks worker health, and aggregates results.
- Codex PC = protected Codex Worker. It runs Codex Desktop and accepts only narrowly scoped, authenticated assignments. It does not own the global queue and never exposes the Codex app-server.
- No third PC is required.

## Network topology
- Both PCs join the same private Tailscale tailnet.
- iPhone/Web connects only to the Normal PC authenticated bridge.
- Normal PC connects to Codex PC worker bridge over the private tailnet.
- Bridges bind to loopback; Tailscale Serve is private HTTPS ingress. No Funnel, public port forwarding, public listener, or direct LAN listener.
- App-level device identity, explicit pairing, short-lived sessions, authorization, replay protection, and revocation are required in addition to tailnet membership.
- Codex PC never accepts arbitrary commands, shell strings, arbitrary filesystem paths, or raw app-server protocol from Coordinator.

## Trust boundaries
1. Coordinator may dispatch typed task envelopes, not administer Codex PC.
2. Codex Worker accepts typed operations, fixed workspace IDs, bounded prompts, and explicit capabilities.
3. Worker uses a dedicated least-privilege Windows account where practical; workspace access is allowlisted.
4. Codex app-server remains local to Codex PC and is never proxied to Web or Coordinator.
5. Worker rejects tasks when offline, busy, unauthorized, outside workspace scope, or requiring approval.
6. Revoke one worker identity/session without changing the other runtime credentials.
7. Codex credentials remain on Codex PC.

## Task flow
1. iPhone/Web submits to Normal PC Coordinator.
2. Coordinator durably persists task before acknowledging; enforces global max 5 active tasks and idempotency.
3. Coordinator routes Normal or Codex; user may override.
4. Coordinator sends a typed assignment to selected worker.
5. Worker acknowledges accepted/rejected with stable assignment ID.
6. Worker reports progress/result; Coordinator persists confirmed transitions and exposes unified status.
7. On disconnect, worker is Offline and assignment becomes interrupted/unknown until reconciled. Never auto-replay non-idempotent work without evidence or explicit retry.
8. Coordinator remains source of truth for queue, priority, cancellation, and final task state.

## Initial worker protocol
- GET /health: worker/runtime status, version, heartbeat.
- Explicit local Desktop approval for pairing; never remote silent pairing.
- Authenticated session issue, rotate, revoke, and expiry.
- POST /v1/assignments: typed envelope with idempotency key, task ID, workspace ID, bounded prompt, allowed operation class, expiry, correlation ID.
- GET /v1/assignments/{id}: confirmed state/progress/result metadata.
- POST /v1/assignments/{id}/cancel: cooperative cancellation; distinguish accepted from completed cancellation.
- No arbitrary shell, generic filesystem, raw Codex transport, or unauthenticated mutation endpoints.

## Availability model
- Coordinator host: Online / Offline.
- Normal runtime: Ready / Signed out / Consent required / Usage limited / Error / Unavailable.
- Codex worker: Online / Offline / Busy / Needs approval / Runtime unavailable.
- Bridge reachable does not mean Codex is authenticated or ready.
- Show last-seen timestamps and stale cached state. No silent offline dispatch.

## Failure handling
- Coordinator restart: restore durable queue; reconcile assignments; preserve interrupted/unknown states.
- Codex PC restart: report Online only after bridge and Codex runtime are separately healthy; no automatic resubmit.
- Network split: coordinator retains queue ownership and marks worker unreachable.
- Coordinator unavailable: Codex worker does not accept direct iPhone/Web commands; no split-brain queue.
- Worker compromise: revoke worker identity and tailnet access; do not expose Coordinator credentials or Normal runtime secrets.

## Implementation order
A. Freeze topology and define typed protocol/security tests.
B. Complete Desktop-owned durable task service on Normal PC and coordinator APIs.
C. Implement Codex Worker bridge on Codex PC with local pairing approval, authentication, allowlisted workspace, and typed task adapter.
D. Integrate Normal runtime only after provider eligibility/licensing is resolved; no paid API fallback.
E. Integrate Web/iPhone with Normal Coordinator only.
F. Test dual-PC online/offline, restart, revocation, replay, cancellation, duplicate submission, workspace denial, and runtime-not-ready before remote execution.

## Current limitations
- This is an architecture document, not working dual-PC connectivity.
- Windows/Tailscale physical validation has not been performed.
- Worker bridge, pairing/session service, coordinator routing, and dual-PC execution are not yet implemented.
- Preserve existing 3D office geometry and camera.