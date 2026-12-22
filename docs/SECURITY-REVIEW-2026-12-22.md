# AVP AI OFFICE — Initial Security Review

**Date:** 2026-12-22  
**Review type:** Static repository review; no executable tests performed  
**Scope:** Current `main` branch, React task orchestration, Tauri Rust bridge, Tauri configuration, and the approved phone/Desktop architecture.

## Executive decision

**Remote task-control endpoints must remain disabled.** The current repository is not ready to expose task operations to an iPhone. The existing Tailscale loopback proof of concept is read-only and must stay read-only until the controls below are implemented and tested.

This review does not claim that the application has been penetrated or that a vulnerability is exploitable from the public Internet. It records concrete design and configuration gaps that must be closed before remote control is enabled.

## Confirmed observations

| Area | Current repository evidence | Security implication |
|---|---|---|
| Task authority | `src/App.tsx` initializes `tasks` from `localStorage` key `avp-boss-tasks-v1` and writes updates back to localStorage. | Browser storage is not an authoritative, shared, durable Desktop queue. It cannot safely coordinate Desktop and multiple remote clients. |
| Agent brain | `src/App.tsx` stores `agentBrain` in browser localStorage. | This state is client-controlled and must not be trusted as authoritative task evidence. |
| Codex dispatch | React invokes `codex_send_prompt`; Rust starts a local `codex app-server` child process and writes JSON-RPC to its stdin. | This local process boundary must remain private. Never expose the child process, stdin/stdout, or raw JSON-RPC over the network. |
| Native command surface | `src-tauri/src/lib.rs` registers `codex_connect`, `codex_status`, `codex_send_prompt`, and `codex_poll`. | Commands need narrow input validation and explicit runtime/mode policy. UI hiding is not a security boundary. |
| Tauri CSP | `src-tauri/tauri.conf.json` currently sets `app.security.csp` to `null`. | There is no configured Tauri Content Security Policy in this file. A reviewed CSP is required before release; its directives must be tested against Three.js/WebGL and all actual assets rather than guessed. |
| Remote bridge | `scripts/phone-bridge-poc.ps1` is a loopback-only read-only health POC; the bridge contract explicitly says pairing and task APIs are not implemented. | Do not add task mutation endpoints to the POC or expose it through Tailscale Serve as a production control plane. |

## Threats to defend against

1. **Compromised public frontend:** malicious JavaScript served by a compromised deployment attempts to use an existing phone session.
2. **Stolen or replayed pairing/session credential:** an attacker tries to impersonate the paired phone.
3. **Cross-origin request abuse:** an unrelated site attempts to trigger authenticated actions in the phone browser.
4. **Unauthorized task escalation:** a client attempts to read another task, bypass the separate Normal-5 / Codex-3 admission limits, change task ownership, or invoke a forbidden runtime.
5. **Command injection / confused deputy:** a task prompt or remote request is treated as a shell command, filesystem path, executable name, or raw Codex protocol message.
6. **Host/network exposure:** the bridge accidentally binds to a LAN/public interface, or Tailscale Funnel/port forwarding is enabled.
7. **Crash and replay:** network retries or a Desktop restart create duplicate work or falsely report an interrupted task as completed.
8. **Secret disclosure:** session tokens or AI provider credentials enter frontend bundles, localStorage, URLs, logs, task records, analytics, or Git history.

## Mandatory security gates before remote control

### Gate A — Desktop authority

- Move task creation, state transitions, five-active-task enforcement, priority, cancellation, and result records into one Desktop-owned service.
- Use durable storage with atomic writes/transactions and schema versioning. Select the persistence technology only after reviewing packaging, migration, backup, and recovery requirements.
- The React renderer becomes a view/controller and must not be the authority for task status or queue capacity.
- On restart, reconcile interrupted tasks. Never mark them completed without runtime evidence; never automatically replay non-idempotent work.

### Gate B — Phone identity and authorization

- Pairing must be initiated and approved locally on Desktop.
- Use cryptographically secure, short-lived, single-use pairing codes with attempt limits.
- Issue per-device, scoped, revocable sessions; store only a verifier on Desktop.
- Require authorization on every protected request. Never place tokens in URLs.
- Validate exact allowed Origin on state-changing requests, strict content type/schema, body size, timeouts, and rate limits. CORS is not authentication.
- Use idempotency keys for task creation and verify task ownership on read, priority, and cancel operations.

### Gate C — Network boundary

- Bridge binds only to `127.0.0.1`.
- Tailscale Serve is the only approved remote transport and must remain tailnet-only.
- No Funnel, router port forwarding, public listener, public RDP, or exposed Codex app-server.
- Verify the actual tailnet ACL/grants so only the intended iPhone identity can reach the bridge.

### Gate D — Least privilege and AI execution

- Phone API accepts structured task requests only. It must never accept shell commands, arbitrary paths, executable names, or raw Codex JSON-RPC.
- Keep Codex commands Desktop-only and enforce policy in native/backend dispatch, not just React controls.
- Keep AI provider credentials in an OS-backed credential store; never pass them to the renderer or phone.
- Destructive or system-level operations require explicit local Desktop confirmation and a narrow allowlist.

### Gate E — WebView and frontend hardening

- Replace `csp: null` with a reviewed CSP appropriate to the actual app. First inventory network origins, inline styles/scripts, WebGL, workers, blob/data usage, and asset loading; then test the policy in both GitHub Pages and Tauri.
- Review Tauri capabilities/permissions and expose only commands needed by each window.
- Keep dependencies updated and run dependency/audit checks.
- Ensure production frontend bundles contain no credentials, private keys, or privileged bridge secrets.

### Gate F — Recovery and operations

- Provide a local emergency action to revoke all phone sessions and stop the bridge.
- Log security events without recording secrets or full sensitive prompts.
- Show Desktop, bridge, network, and AI runtime readiness as separate states.
- Test phone loss, token revocation, expired sessions, bad origins, repeated idempotency keys, Normal-5 / Codex-3 pool limits, Desktop restart, Wi-Fi outage, Tailscale disconnect, and runtime failure.

## Required negative tests

Remote control must not be enabled until all of these tests pass:

- Unpaired phone cannot read state or tasks.
- Expired, revoked, malformed, or replayed credentials are rejected.
- Requests from an unapproved Origin are rejected.
- A stolen/revoked device cannot submit, read, reprioritize, or cancel tasks.
- Duplicate submissions with one idempotency key create exactly one task.
- A sixth admitted Normal task and a fourth admitted Codex task are rejected by Desktop even when requests come from multiple clients; admission and execution concurrency are checked separately.
- A client cannot change task owner, status, progress, agent assignment, or completion evidence.
- No phone request can invoke shell, arbitrary file access, or raw Codex JSON-RPC.
- Codex mode is rejected from Web/mobile and remains available only through the approved Desktop path.
- Desktop/network/runtime offline states never produce a false success.
- Bridge cannot be reached from public Internet or ordinary LAN; only the intended tailnet device can reach it.

## Work sequencing

1. Keep the current health POC read-only.
2. Design and implement the Desktop-owned task service and durable state model.
3. Review Tauri capabilities, native command policies, and CSP.
4. Implement local pairing/session management and authenticated read-only bridge.
5. Test on the actual Windows laptop and iPhone with Tailscale.
6. Only after read-only security tests pass, implement task submission, priority, and cancellation.
7. Perform a security regression test before enabling production remote control.

## Explicit non-claims

- No penetration test has been performed.
- No Windows build or iPhone test has been run as part of this review.
- Pairing, session tokens, authorization middleware, durable task storage, and production remote task APIs are **not implemented** by this document.
- SIWC integration remains blocked pending confirmation of applicable terms, license, and eligibility.


## Capacity policy update — 2026-12-22

The user-confirmed target is 5 admitted Normal tasks plus 3 admitted Codex tasks. Do not implement this as one undifferentiated eight-task pool:
- Normal pool admission limit: 5; current execution limit 0 because no approved Normal runtime is connected.
- Codex pool admission limit: 3; current execution limit 1 because the current app-server integration is serialized.
- A separate bounded `waiting_capacity` list is not admitted and must not auto-run without an explicit Desktop admission event.
- Required negative tests: reject Normal admission #6, reject Codex admission #4, reject a second Codex execution while runningLimit=1, and verify cross-client concurrency cannot race past either admission limit.
