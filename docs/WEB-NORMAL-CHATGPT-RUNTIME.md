# AVP NORMAL — Web ChatGPT Runtime Decision

Date: 2026-12-23
Branch: `feature/web-normal-chatgpt-runtime`
Status: Architecture prepared; implementation is gated by OpenAI eligibility and client registration.

## User requirement

- NORMAL runs from the AVP website itself.
- The user personally connects their ChatGPT account and grants permissions.
- No dependency on Doãn PC1, Tuấn PC2, Tailscale, a paired desktop, Codex, API key, or simulation.
- A task submitted in Boss must reach a supported OpenAI inference interface and return a real response before the task can be marked running/completed.

## Verified OpenAI constraints

1. Sign in with ChatGPT for websites uses Authorization Code + PKCE + OIDC and requires an OpenAI-issued OAuth client ID, exact callback registration, and a backend. The website integration is currently limited to selected commercial partners.
2. ChatGPT plan usage is a separate permission from identity sign-in. Identity scopes alone do not authorize Responses API inference.
3. OpenAI's current ChatGPT plan usage documentation describes the DevKit flow for open-source/local apps. Remotely hosted apps must request approval before offering plan usage.
4. SIWC terms require plan requests to originate from the user's local runtime or a remote runtime only that user controls. Persistent authentication tokens must be stored locally under the user's control, not in a remote or managed environment.
5. Therefore, AVP cannot safely or legitimately implement a Supabase-hosted token vault/runtime as a shortcut. GitHub Pages also cannot hold a confidential OAuth secret or execute a trusted server-side callback/token exchange by itself.

References:
- https://developers.openai.com/siwc/quickstart
- https://developers.openai.com/siwc/website
- https://developers.openai.com/siwc/token-sharing-open-source
- https://openai.com/policies/sign-in-with-chatgpt-terms/

## Architecture target (subject to OpenAI approval)

### Browser surface
- AVP web remains the product UI and task composer.
- NORMAL connection state is explicit: Not connected, Connecting, Connected, Permission missing, Usage limit, Disconnected, Error.
- The user initiates every interactive request. Background work requires separate explicit consent.
- Browser receives only a narrow AVP session/capability; never receives client secrets or refresh tokens.

### Authorization
- Use only the official SIWC OAuth flow and exact OpenAI-registered client/callback.
- Request identity scopes separately from ChatGPT Plan / Responses API scopes.
- Validate OAuth state, PKCE, issuer, audience, signature/JWKS, nonce, expiry, and granted scopes.
- Do not infer plan-usage consent from successful identity login.
- Never scrape ChatGPT web sessions, reuse browser cookies, call undocumented ChatGPT endpoints, or ask for the user's password.

### Runtime
- The inference runtime must be a deployment model OpenAI explicitly permits for AVP.
- For an approved hosted model, use an ephemeral request path and never persist SIWC tokens in Supabase, GitHub, browser localStorage, analytics, task rows, or logs.
- If approval requires a user-controlled local runtime, the product must clearly disclose that requirement. It must not be mislabeled as web-only.
- No OpenAI API key fallback, no alternate user's account, no automatic failover to a different billing source.

### Boss integration
- Keep the existing Boss task queue and 3D office intact.
- Dispatch NORMAL only when the approved runtime reports authenticated + plan-usage scope granted + model available.
- Task states must be evidence-based: queued -> accepted -> streaming -> completed/failed. A browser request or optimistic UI update is not proof of execution.
- Persist sanitized task metadata/results only; never credentials.
- Support cancellation, timeout, duplicate/idempotency protection, usage-limit and permission-denied errors.

## Current repository and backend state

- Production baseline: `main` at `68c051ca88ffa2889996b313a69322e45cfcffa6`.
- AVP AI Office Supabase project `qqfjfqykdiiwxznlaspg` is ACTIVE_HEALTHY.
- That project currently has zero Edge Functions and zero public tables.
- No SIWC OAuth client ID, approved hosted-app status, callback registration, or runtime credential boundary has been supplied/verified.
- The existing Runtime Connection Center and Desktop architecture are unchanged on this branch; this branch is specifically the web-NORMAL investigation and must not rewrite the office scene or two-PC policies.

## Implementation gates

**Gate A — OpenAI eligibility:** obtain written/portal confirmation that AVP may use ChatGPT plan usage from a remotely hosted web app, and obtain the required OAuth client/callback configuration. Until then, do not claim that a ChatGPT account can connect to this web app.

**Gate B — deployment boundary:** confirm an approved runtime design consistent with SIWC terms. Do not deploy token persistence to Supabase or any managed server unless OpenAI explicitly authorizes that exact design.

**Gate C — implementation:** after A and B, implement OAuth + consent + runtime + Boss adapter on this feature branch, add automated security tests, and verify an actual user-authorized Responses API request.

## Acceptance test

1. Open the deployed AVP website.
2. Click Connect ChatGPT and complete official OpenAI authentication.
3. Explicitly grant the ChatGPT Plan / Responses API permission.
4. Submit: `Hãy trả lời chính xác: AVP NORMAL CONNECTED.`
5. Verify the response came from the official Responses API using the connected user's permission; no PC, API key, simulation, or fabricated response.
6. Revoke permission or disconnect; the next request must fail closed with a clear state.

## Security invariants

- No passwords, ChatGPT cookies, or undocumented endpoints.
- No SIWC tokens in localStorage/sessionStorage, Supabase tables, logs, telemetry, or Git.
- No cross-user account usage or token pooling.
- No hidden background use.
- No fake Connected badge or fake task completion.
- Fail closed when consent, permission, eligibility, or runtime health is absent.

## Rollback

This branch is isolated from `main`. No production code or production deployment is changed by this architecture checkpoint.
