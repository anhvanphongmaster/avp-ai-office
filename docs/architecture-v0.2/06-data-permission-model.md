# 06 — Data & Permission Model v0.2

- Status: OWNER REVIEW REQUIRED

## 1. Security objectives
Least privilege, explicit resource scope, separation of duties, revocation, auditability and safe handling of uncertain outcomes. UI visibility is not authorization. Prompts are not security boundaries.

## 2. Identity model
Distinct identities for Owner/user, logical Agent, Task/Attempt, worker/process, runtime adapter/session, connector/service account and paired Desktop device/session where remote control exists. Every action is attributable to caller and Task. Runtime session does not inherit unrestricted Owner authority.

## 3. Permission model
Proposed model: RBAC + ABAC + resource scope + approval binding.

Policy inputs: subject identity/role; action/capability; resource and tenant/project/task scope; environment; risk class; time/expiry/session validity; data classification; approval record. Default deny when policy cannot be evaluated.

## 4. Permission classes
### Routine, policy-grantable
Examples: search public web, read explicitly shared project files, create draft artifacts in assigned workspace, run non-destructive QA, read task status within scope.

### Sensitive, Owner approval required
Examples: send email/message, publish content, mutate production website/data, delete important records, spend money, purchase, change access, issue credentials, alter root policy or execute destructive local operations.

Examples are not exhaustive; exact classification belongs in policy registry. Read does not imply write. Draft does not imply send. Access to one project does not imply another.

## 5. Approval binding
Approval binds to approval ID and Owner identity, exact action/capability, resource/scope, canonical payload or hash, artifact/version, expiry and one-time/reusable semantics, policy version and decision context.

Any material change to payload, target, amount, recipient or scope invalidates approval. Silence or unrelated prior approval is not consent.

## 6. Revocation and active execution
Revocation blocks subsequent calls immediately. Active work receives cancellation request and future tool calls are fenced. Report whether an already-started side effect completed, failed or has unknown outcome. Revocation cannot reverse external side effects automatically.

## 7. Memory and context scopes
- Agent-private memory.
- Task-scoped working context.
- Project-scoped shared knowledge.
- Owner-authorized global policy/preferences.
- External connector data cached only when permitted and under retention controls.

No Agent receives all user memory or other Agents memory by default. Retrieval is scoped, authorized and audited. Secrets never enter model memory.

## 8. Data domains
Logical domains: identity, Agent registry/configuration, policy/approval, project/workflow/task, execution/attempt, tool invocation, artifact metadata, memory/knowledge, audit/event, connector metadata and secret references.

Physical schema, database and storage products remain open. Define classification, retention, backup, export and deletion policy before infrastructure selection.

## 9. Artifact integrity
Artifacts are versioned and immutable after acceptance. Metadata includes Task/Agent owner, version, media type, creation time, source references, checksum where feasible, QA status and access classification. Revision creates a new version; it does not overwrite accepted history.

## 10. Secrets and credentials
Use a dedicated secret-management mechanism appropriate to deployment. Never commit API keys, tokens, cookies or private credentials. Prefer scoped, revocable credentials. Desktop credentials remain on Desktop; server API credentials remain server-side. Logs/artifacts redact secrets.

## 11. Audit requirements
Record identity, Task/Attempt, requested action, resource scope, policy version, decision, approval reference, execution result, timestamps and side-effect outcome. Audit should be append-only or tamper-evident. Audit access is controlled.

## 12. Threat cases
Prompt injection; malicious document/tool output; Agent identity spoofing; cross-Agent memory leakage; approval replay/payload substitution; stale/revoked pairing; duplicate dispatch; secret exfiltration; path traversal; arbitrary command injection; confused deputy; compromised connector; unsafe retry after unknown outcome.
