# AVP AI OFFICE — AI Runtime Architecture

**Status:** Approved architecture decision  
**Scope:** Personal AVP AI OFFICE deployment; Web UI + Windows Tauri Desktop runtime  
**Decision date:** 2026-12-22

## 1. Product behaviour

AVP has two task execution surfaces:

| Surface | Normal mode | Codex mode |
|---|---|---|
| Web (GitHub Pages) | Available only while paired Desktop runtime is reachable | Not available |
| Desktop (Tauri) | Runs through the local Sign in with ChatGPT runtime | Runs through the existing Codex app-server connection |

The Web application is a remote interface only. It does not become an AI runtime, does not store SIWC tokens, and does not call a paid API as a fallback.

If the Desktop runtime is closed, unpaired, disconnected, not signed in, lacks the ChatGPT Plan permission, or has reached a usage limit, Web must show a precise unavailable/error state. It must not mark work as running or completed without runtime evidence.

Codex remains Desktop-only. Both modes must be gated at the task-dispatch and native-command layers, not merely hidden in the UI.

## 2. Request flow

    WEB (GitHub Pages)
      └─ user explicitly submits a task
          └─ authenticated loopback bridge
              └─ DESKTOP (Tauri / this user's device)
                  ├─ SIWC local runtime
                  │   ├─ user signs in with ChatGPT
                  │   ├─ user separately grants ChatGPT Plan usage
                  │   ├─ credentials stay in protected local storage
                  │   └─ request goes to the Responses API
                  └─ result/status returned to Web

Desktop-originated Normal tasks and Web-originated Normal tasks use the same local SIWC runtime and task execution path. The Web client never receives access tokens, refresh tokens, client secrets, or raw credential-store content.

## 3. Runtime and credential boundaries

- SIWC sign-in, token refresh, model discovery, and Responses API requests run in a trusted local process on the user's computer.
- Credentials must be encrypted at rest using a real OS-backed credential provider. No plaintext fallback, hardcoded encryption key, browser storage, logs, task records, Supabase rows, or remote storage may contain SIWC tokens.
- The SIWC session permission named sharing must be checked before every plan-usage request. Identity sign-in alone is not sufficient.
- The SIWC SDK currently provided by OpenAI is a local Node.js SDK named @siwc/local requiring Node.js 22 or later. AVP's current Tauri backend is Rust; integration therefore requires a packaged local Node runtime/sidecar or a separately reviewed implementation of the documented protocol. A renderer-only integration is not acceptable.
- The Node sidecar must communicate with Tauri through a narrowly scoped private IPC channel. The renderer must never handle credentials or encryption keys.
- The Desktop runtime must be packaged so the end user is not required to install a separate Node.js toolchain just to use the released app.

## 4. Web-to-Desktop bridge security

The Web bridge must be local-device-only and must not expose the runtime to the LAN or public Internet.

Required controls:

1. Bind only to loopback (127.0.0.1), never 0.0.0.0 or a LAN interface.
2. Allow only the exact production Web origin and explicitly configured development origins. Validate Origin on every state-changing request; CORS alone is not authorization.
3. Pair through a short-lived, one-time code explicitly shown by the Desktop app and entered by the user in Web. Exchange it for a revocable, session-scoped capability. Do not put credentials in URLs.
4. Keep the Web capability separate from SIWC tokens. Scope it only to AVP task submission/status/result operations.
5. Use bounded request bodies, strict schemas, rate limits, expiry, replay protection, and task IDs for idempotency.
6. Reject unpaired, expired, malformed, cross-origin, and unauthorized requests. Never silently fall back to a public AI endpoint.
7. Provide an explicit disconnect/revoke action and show the current paired-device state in both clients.
8. If browser local-network permission or loopback access is blocked, show “Desktop runtime unavailable” and explain the connection requirement.

## 5. Task-state integrity

- Web submission is not proof that an AI request has started. The task remains queued until Desktop acknowledges acceptance.
- Running, streamed progress, completion, failure, and cancellation must come from the local runtime.
- If the connection drops, preserve the last confirmed state and show that execution status is unknown until Desktop reconnects and reconciles the task. Do not manufacture a completion.
- The shared task queue limit remains five active tasks. Web and Desktop must coordinate against one authoritative Desktop queue for Normal tasks to avoid duplicate execution.
- A user action in Web may trigger only that user's own connected SIWC account. No other user's activity may trigger requests against that account.
- Background or automated requests require explicit user authorization; do not infer blanket consent from the initial sign-in.

## 6. Mode and interface rules

- Web task composer: Normal mode only.
- Desktop task composer: Normal and Codex modes.
- Simulation remains a clearly labelled testing feature; it must not be presented as a real AI response or as the Normal mode.
- Keep existing 3D office geometry, room layout, agent locations/scales, camera, and movement system unchanged while implementing this architecture.
- Do not expose a Local task as successful while the SIWC runtime is not implemented and connected.

## 7. Implementation sequence

1. Build and package the SIWC local runtime for Windows Desktop, including OS-backed credential encryption and a narrow Tauri IPC contract.
2. Add Desktop account controls: sign in/out, session state, plan-sharing consent state, model availability, usage management, and sanitized errors.
3. Add the loopback Web bridge with explicit pairing, origin validation, revocation, and task/result reconciliation.
4. Route Normal tasks from both Web and Desktop through the same authoritative Desktop queue and SIWC execution pipeline.
5. Enforce Codex-only-on-Desktop in React dispatch and Rust native commands.
6. Run Windows build/type checks and manual end-to-end tests for sign-in, consent denied, no eligible plan, usage limit, bridge pairing, disconnect/reconnect, duplicate submissions, cancellation, and Codex rejection from Web.

## 8. Non-goals and prohibited fallbacks

- No API key or paid API fallback.
- No SIWC credentials in the Web app, browser storage, database, logs, or analytics.
- No access to ChatGPT conversations or ChatGPT Memory; SIWC does not grant either.
- No sharing, pooling, transferring, or reselling one account's plan usage or tokens.
- No public/LAN runtime endpoint.
- No redesign or scaling changes to the 3D office scene.
