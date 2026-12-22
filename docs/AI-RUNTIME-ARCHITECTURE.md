# AVP AI OFFICE — AI Runtime Architecture

**Status:** Approved architecture decision  
**Scope:** Personal AVP AI OFFICE deployment; Web UI + Windows Tauri Desktop runtime + phone control  
**Decision date:** 2026-12-22

## 1. Product behaviour

AVP has two task execution surfaces:

| Surface | Normal mode | Codex mode |
|---|---|---|
| Web on phone or browser | Available only while paired Desktop runtime is reachable and Normal is approved | Remote task submission only through paired/authenticated Desktop; Codex executes on Desktop |
| Desktop (Tauri) | Intended to run through the local Sign in with ChatGPT runtime | Runs through the existing Codex app-server connection |

The Web application is a remote control surface only. It does not become an AI runtime, does not store SIWC tokens, and does not call a paid API as a fallback.

If the Desktop runtime is closed, unpaired, disconnected, not signed in, lacks the ChatGPT Plan permission, or has reached a usage limit, Web must show a precise unavailable/error state. It must not mark work as running or completed without runtime evidence.

Codex execution remains Desktop-only. Web may submit a typed Codex task intent only through the authenticated Desktop bridge; the browser cannot launch Codex or access app-server transport. Both modes must be gated at task-dispatch and native-command layers, not merely hidden in the UI.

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
- Desktop owns two admission pools: Normal 5 and Codex 3 (8 theoretical admitted active tasks total). Web and Desktop coordinate against the same authoritative Desktop scheduler. Admission limits are distinct from actual execution concurrency.
- A user action in Web may trigger only that user's own connected SIWC account. No other user's activity may trigger requests against that account.
- Background or automated requests require explicit user authorization; do not infer blanket consent from the initial sign-in.

## 7. Mode and interface rules

- Web task composer: Normal only when an approved Normal runtime is reachable; Codex may be selected as a remote Desktop execution mode only after authenticated pairing and an explicit Desktop capability response.
- Desktop task composer: approved Normal and local Codex modes; Codex process execution remains on Desktop.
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


## 10. Home-host operating profile (user-confirmed)

The intended deployment is a personal Windows laptop kept at home while the user controls AVP AI OFFICE from an iPhone at work. The user confirms that the laptop can remain powered on and connected to home Wi-Fi.

### 10.1 Expected topology

- Home laptop: Windows Tauri Desktop, Tailscale, AVP Desktop bridge, authoritative task service, and the locally approved AI runtime.
- Home network: Wi-Fi router with normal outbound Internet access. No static public IP, router port forwarding, or public DNS record is required for the private-tailnet design.
- iPhone: Tailscale connected to the same private tailnet; Safari opens the AVP Web UI and pairs with the home Desktop.
- The laptop is the execution host. The iPhone is only a remote control and result viewer.

### 10.2 Windows host configuration

For a reliable always-on host, configure and verify these items on the actual laptop:

1. Connect the laptop to its charger and the trusted home Wi-Fi network.
2. Set Windows sleep to **Never while plugged in**. Screen-off is allowed; sleep/hibernate is not. Do not disable thermal protections.
3. If the lid will be closed, configure the plugged-in lid action deliberately and verify temperatures under sustained load. Prefer leaving the lid open with adequate ventilation; never place a running laptop in a bag or enclosed space.
4. Configure Tailscale to start automatically with Windows and confirm the device remains signed in to the intended tailnet.
5. Configure AVP Desktop bridge/task service to start only after the user session and required credential store are available. Do not launch an AI runtime in an insecure pre-login context.
6. Add a health monitor that reports Desktop, bridge, network, and runtime states separately. A reachable bridge does not prove that Codex/SIWC is authenticated or ready.
7. On Windows update/reboot, power loss, Wi-Fi outage, router reboot, or runtime crash, the phone must show Offline/Unavailable until the host recovers and reconciles task state.

### 10.3 Laptop power and reliability boundaries

- “Always on” is an operating target, not a guarantee of 24/7 availability. Wi-Fi, ISP, router, Windows updates, battery/charger, thermal throttling, and process crashes can interrupt service.
- Do not automatically wake the laptop by exposing Wake-on-LAN to the public Internet. A later wake strategy must remain inside the private network and be tested on the actual hardware/router.
- A task accepted before a disconnect remains in the Desktop's durable task store. On restart, recover its last confirmed state; mark interrupted execution as needing reconciliation, not completed.
- Do not automatically re-run a non-idempotent task after a crash. Require runtime evidence or an explicit user retry decision.
- Provide an optional low-power/maintenance state that rejects new work while Windows is updating, overheating, low on battery, or the AI runtime is unavailable.

### 10.4 Phone experience while away

The phone home screen should show:
- Paired host name and last-seen time.
- Connection status: Online, Offline, Reconnecting, or Session expired.
- Runtime status independently: Ready, Signing in, Permission required, Usage limit, or Error.
- Active task count (for example, 2/5), current task, stage, and last confirmed update time.
- A clear warning when the host is reachable but the AI runtime is not ready.

Actions while online and authorized:
- Submit a task to the Desktop-owned queue.
- View queue and task details.
- Reprioritize or cancel according to Desktop scheduler rules.
- View progress, final response, and result links.
- Reconnect and revoke the phone session.

Actions while offline:
- Read only the last confirmed cached snapshot, visibly marked stale with its timestamp.
- Do not claim a task was submitted, queued, started, cancelled, or completed.
- Do not silently save an offline command for later dispatch. If offline drafts are added in a future version, require the user to explicitly press Send again after reconnection.

### 10.5 Remote-access security

- Tailscale Serve only; no Funnel, router port forwarding, or direct public listener.
- The bridge listens on 127.0.0.1 and the phone reaches it only through the private tailnet HTTPS endpoint.
- Pair the phone through explicit Desktop approval; maintain per-device sessions so one lost phone can be revoked without changing the Desktop runtime.
- Require authentication and authorization on every task and state endpoint. Keep task-control permissions separate from AI provider credentials.
- Keep the Desktop host's OS account protected with a strong sign-in method and disk encryption where supported. Do not expose Windows Remote Desktop or arbitrary shell access as part of the AVP phone-control feature.

### 10.6 Deployment stages

A. **Design and code preparation (can be done without the laptop):** define the Desktop-owned task service, pairing/session model, API schemas, phone UI states, and tests.

B. **First physical validation (requires the home laptop):** confirm Tailscale auto-start, Wi-Fi reachability, Windows sleep policy, loopback bridge, Tailscale Serve HTTPS, and iPhone Safari access.

C. **Authenticated read-only integration:** pair the phone, revoke it, and read Desktop/runtime/task snapshots. Do not enable task mutations yet.

D. **Task-control integration:** enable submit, priority, and cancel only after durable queue storage, idempotency, authorization, and reconnect reconciliation pass tests.

E. **Production hardening:** test Windows restart, Wi-Fi loss, router restart, Tailscale disconnect, runtime sign-out, usage-limit errors, duplicate requests, and interrupted tasks.

The home-host profile does not mean the laptop has been tested or configured. These settings must be applied and verified on the actual device before remote operation is enabled.


## 11. Updated split-pool and remote Codex decision — 2026-12-22

The user-confirmed target admission capacity is **5 Normal + 3 Codex = 8**. This is an admission ceiling, not eight concurrent runtime executions.

| Runtime pool | Admission limit | Current execution limit | Current readiness |
|---|---:|---:|---|
| Normal | 5 | 0 | Unavailable until a real approved runtime is integrated |
| Codex | 3 | 1 | Desktop app-server; one active turn in current implementation |

- `queued`, `planned`, `running`, `pausing` and `paused` consume admission capacity. Terminal states do not.
- Tasks beyond admission capacity are held in a separate bounded `waiting_capacity` list and are not considered accepted/running. Desktop explicitly admits them when capacity is freed.
- Web Codex is a remote command surface: a paired browser submits a typed task request; Desktop validates it and dispatches through its private Codex app-server process.
- The Web bridge never exposes Codex credentials, child-process stdin/stdout, thread internals or raw JSON-RPC.
- If Desktop is offline, unpaired, revoked, or Codex is unavailable, Web must disable submission and report the precise reason.
- One global priority task is permitted. Priority interruption requires a durable business checkpoint and safe park; it must not assume OS-process suspension.
- Agent execution locks are per agent. Independent subtasks may run in parallel on different agents; dependency-bound subtasks wait for their prerequisites. Handoffs are durable and idempotent.
- This is an architecture decision, not evidence of an implemented bridge. Current Tauri commands remain local-only; the Web-to-Desktop bridge and shared native task service must be implemented and tested before enabling Web Codex.
