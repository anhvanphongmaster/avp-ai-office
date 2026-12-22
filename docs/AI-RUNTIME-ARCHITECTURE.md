# AVP AI OFFICE — AI Runtime Architecture

**Status:** Approved architecture decision  
**Scope:** Personal AVP AI OFFICE deployment; Web UI + Windows Tauri Desktop runtime + phone control  
**Decision date:** 2026-12-22

## 1. Product behaviour

AVP has two task execution surfaces:

| Surface | Normal mode | Codex mode |
|---|---|---|
| Web on phone or browser | Available only while paired Desktop runtime is reachable | Not available |
| Desktop (Tauri) | Intended to run through the local Sign in with ChatGPT runtime | Runs through the existing Codex app-server connection |

The Web application is a remote control surface only. It does not become an AI runtime, does not store SIWC tokens, and does not call a paid API as a fallback.

If the Desktop runtime is closed, unpaired, disconnected, not signed in, lacks the ChatGPT Plan permission, or has reached a usage limit, Web must show a precise unavailable/error state. It must not mark work as running or completed without runtime evidence.

Codex remains Desktop-only. Both modes must be gated at the task-dispatch and native-command layers, not merely hidden in the UI.

## 2. Request flow

    PHONE / WEB (GitHub Pages)
      └─ user signs in to the private device network (Tailscale)
          └─ user pairs this browser with Desktop inside AVP
              └─ HTTPS over the private tailnet (Tailscale Serve)
                  └─ DESKTOP (Tauri / this user's device)
                      ├─ authenticated local bridge
                      │   └─ authoritative task queue
                      └─ AI runtime
                          ├─ SIWC local runtime (planned; subject to license/eligibility)
                          └─ existing Codex app-server (Desktop only)

Desktop-originated Normal tasks and Web-originated Normal tasks must use the same authoritative Desktop queue and execution path. The Web client never receives access tokens, refresh tokens, client secrets, or raw credential-store content.

**Important:** A browser on a phone cannot reach the Desktop's 127.0.0.1 address. Loopback-only access is suitable only for a browser running on the same computer. Phone control therefore requires a private network path; it must not be implemented by pointing the phone at localhost.

## 3. Private phone-to-Desktop connectivity

The initial implementation should evaluate Tailscale Serve as the private transport:

- Install and sign in to Tailscale on both the Windows Desktop and the phone; both devices must be members of the same private tailnet.
- The AVP bridge listens only on Desktop loopback.
- Tailscale Serve proxies an HTTPS endpoint available only to tailnet devices to that loopback service. Do not use Tailscale Funnel or expose a public endpoint.
- Enable HTTPS certificates and appropriate tailnet access controls.
- The phone browser accesses the Desktop's Tailscale HTTPS hostname while Tailscale is connected.
- AVP still performs its own pairing, authorization, origin validation, request validation, rate limiting, and revocation. Tailnet membership is an additional network boundary, not a replacement for application authorization.
- If Tailscale is disconnected, Desktop is off, or the bridge is unavailable, show Desktop Offline and do not dispatch work.

This transport is a design choice to validate with a Windows + iOS proof of concept before production implementation. Confirm browser CORS/preflight behaviour, HTTPS certificate access, app lifecycle, and reconnection on the actual devices. If this path proves unreliable, stop and evaluate another private VPN/relay design rather than opening a public port.

## 4. Runtime and credential boundaries

- SIWC sign-in, token refresh, model discovery, and Responses API requests run in a trusted local process on the user's computer.
- Credentials must be encrypted at rest using a real OS-backed credential provider. No plaintext fallback, hardcoded encryption key, browser storage, logs, task records, Supabase rows, or remote storage may contain SIWC tokens.
- The SIWC session permission named sharing must be checked before every plan-usage request. Identity sign-in alone is not sufficient.
- The OpenAI DevKit currently provides a local Node.js SDK named @siwc/local requiring Node.js 22 or later. AVP's current Tauri backend is Rust; integration therefore requires a packaged local Node runtime/sidecar or a separately reviewed implementation of the documented protocol. A renderer-only integration is not acceptable.
- The Node sidecar must communicate with Tauri through a narrowly scoped private IPC channel. The renderer must never handle credentials or encryption keys.
- The Desktop runtime must be packaged so the end user is not required to install a separate Node.js toolchain just to use the released app.
- SIWC plan usage must not be implemented until the applicable OpenAI integration terms, DevKit license, and eligibility for this exact distribution/use case are confirmed. Do not assume remote/hosted usage approval.

## 5. Bridge security

1. Keep the bridge bound to Desktop loopback; only Tailscale Serve may proxy it to the private tailnet.
2. Never bind the bridge to 0.0.0.0 or a general LAN interface. Never enable Tailscale Funnel or public port forwarding.
3. Allow only the exact production Web origin and explicitly configured development origins. Validate Origin on every state-changing request; CORS alone is not authorization.
4. Pair through a short-lived, one-time code explicitly shown by Desktop and entered by the user in Web. Exchange it for a revocable, session-scoped capability. Do not put credentials in URLs.
5. Keep the Web capability separate from SIWC tokens. Scope it only to AVP task submission/status/result/cancellation operations.
6. Use bounded request bodies, strict schemas, rate limits, expiry, replay protection, and task IDs for idempotency.
7. Reject unpaired, expired, malformed, cross-origin, and unauthorized requests. Never silently fall back to a public AI endpoint.
8. Provide explicit disconnect/revoke actions and show paired-device state in both clients.
9. Do not trust client-supplied task status, progress, agent identity, or completion. Only Desktop runtime evidence may advance authoritative task state.
10. If the private network, bridge, or browser request is unavailable, show a clear error and retain the last confirmed task state.

## 6. Task-state integrity

- Web submission is not proof that an AI request has started. The task remains queued until Desktop acknowledges acceptance.
- Running, streamed progress, completion, failure, and cancellation must come from the local runtime.
- If the connection drops, preserve the last confirmed state and show that execution status is unknown until Desktop reconnects and reconciles the task. Do not manufacture a completion.
- The shared task queue limit remains five active tasks. Web and Desktop must coordinate against one authoritative Desktop queue for Normal tasks to avoid duplicate execution.
- A user action in Web may trigger only that user's own connected SIWC account. No other user's activity may trigger requests against that account.
- Background or automated requests require explicit user authorization; do not infer blanket consent from the initial sign-in.

## 7. Mode and interface rules

- Web task composer: Normal mode only.
- Desktop task composer: Normal and Codex modes.
- Simulation remains a clearly labelled testing feature; it must not be presented as a real AI response or as the Normal mode.
- Keep existing 3D office geometry, room layout, agent locations/scales, camera, and movement system unchanged while implementing this architecture.
- Do not expose a Local task as successful while the SIWC runtime is not implemented and connected.

## 8. Implementation sequence

1. Build a minimal Windows Desktop bridge proof of concept bound to loopback.
2. Validate Tailscale Serve from the actual Windows Desktop to the actual iPhone browser, including pairing, HTTPS, CORS/preflight, disconnect, and reconnect. Confirm the phone can reach the bridge only while on the private tailnet.
3. Add scoped pairing, capability issuance/revocation, strict request validation, and bridge health/status.
4. Implement a single authoritative Desktop task queue used by both Desktop and Web.
5. Confirm SIWC license, terms, and eligibility for the intended use. If not eligible, leave Normal AI runtime unavailable; do not substitute an API key or paid API.
6. If eligible, package the local SIWC runtime for Windows Desktop, including OS-backed credential protection and a narrow Tauri IPC contract.
7. Add Desktop account controls: sign in/out, session state, plan-sharing consent state, model availability, usage management, and sanitized errors.
8. Enforce Codex-only-on-Desktop in React dispatch and Rust native commands.
9. Run Windows build/type checks and manual end-to-end tests for pairing, consent denied, no eligible plan, usage limit, duplicate submissions, cancellation, disconnect/reconnect, and Codex rejection from Web.

## 9. Non-goals and prohibited fallbacks

- No API key or paid API fallback.
- No SIWC credentials in the Web app, browser storage, database, logs, or analytics.
- No access to ChatGPT conversations or ChatGPT Memory; SIWC does not grant either.
- No sharing, pooling, transferring, or reselling one account's plan usage or tokens.
- No public/LAN runtime endpoint; Tailscale Serve is private-tailnet-only.
- No redesign or scaling changes to the 3D office scene.
