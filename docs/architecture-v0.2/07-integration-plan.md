# 07 — Integration Plan v0.2

- Status: OWNER REVIEW REQUIRED

## 1. Principles
Prefer official APIs and documented SDKs. Use browser/desktop automation only when permitted and no adequate API exists. Each integration is a capability with typed contract, scopes, authentication, rate limits, error model and test evidence. Do not claim availability before account, plan, permissions and end-to-end verification. Credentials stay outside source and model prompts. External side effects require policy evaluation and sensitive actions require Owner approval.

## 2. Capability registry
Each capability records capability_id/version, description, input/output schema, supported environments, required scopes, risk class, idempotency support, timeout, cancellation behavior, rate limits, owner, credential reference, health status and evidence/tests.

Maturity levels:
- M0 Candidate: identified, not validated.
- M1 Access verified: account, plan and permissions checked.
- M2 Contract tested: schema/auth/error behavior tested.
- M3 Sandbox/E2E tested: realistic safe workflow tested.
- M4 Production approved: security, policy, monitoring and rollback approved.
- M5 Operational: monitored and periodically revalidated.

## 3. Standard connector contract
Input: caller identity, Task/Attempt IDs, typed arguments, resource scope, idempotency key and trace ID.

Output: status, structured result, provider reference, timestamps, side-effect summary, retryability and evidence references.

Typed errors: authentication, authorization, validation, rate limit, timeout, unavailable, conflict, provider failure and unknown outcome. Unknown side-effect outcome is not automatically retryable.

## 4. Runtime integrations
### Codex Desktop
Keep process and credentials on Desktop. Select supported integration interface (App Server, SDK or CLI) by workload and security review. Do not expose raw process transport or arbitrary JSON-RPC to Web/mobile.

### OpenAI API
Use secure adapter, managed key, explicit model, budget limits, timeout/retry policy and data-handling review. API model execution does not grant local computer access. Confirm account/project and billing authority before live calls. A personal account may be used if its terms, access and intended use permit the workflow; do not require an enterprise account by default.

## 5. Product/workflow integrations
- GitHub: repository read/write scoped by repo and branch; protect main; require PR/CI and rollback.
- Excel/Office: file-level processing and formula validation; test Excel 2016 and Microsoft 365. Do not claim UI automation without real Desktop executor evidence.
- Email: separate read, draft and send scopes; sending requires approval unless narrow policy approved.
- TikTok/Zalo/social: verify official API access and allowed account capabilities; otherwise provide drafts/manual handoff. No prohibited scraping/publishing.
- ElevenLabs: voice generation subject to entitlement, voice rights and content policy.
- OBS/screen capture: validate device permissions, capture scope, file destination and visible recording state.
- CapCut: public automation/timeline API is unverified. Run feasibility spike before promising direct timeline control; manual-ready edit package is fallback.
- Browser/Desktop automation: task-specific actions, visible session, allowlisted domains/apps, bounded filesystem paths and audit. No unrestricted remote shell.

## 6. Security and reliability
OAuth scopes least-privilege and revocable. Refresh tokens are secrets. Validate webhook signatures/replay windows. Apply rate limits, timeouts, bounded retries, idempotency and circuit breaking. Do not retry non-idempotent writes after ambiguous timeout without reconciliation.

## 7. Rollout
Inventory capability/account requirements; verify access/terms; define schema/threat model; build contract tests/mock; run safe sandbox/E2E; obtain Owner production approval; enable gradually with monitoring and rollback.

## 8. Open questions
Available API accounts/plans; OpenAI project/budget; Codex interface; Desktop OS/runtime; email/social permissions; CapCut feasibility; storage/secret manager; retention and data residency.
