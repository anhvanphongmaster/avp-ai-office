# 08 — Test Strategy & Acceptance v0.2

- Status: OWNER REVIEW REQUIRED

## 1. Principles
Test business behavior and security boundaries, not just successful model output. Every requirement maps to tests and evidence. Simulation, mocks and demo data must be labelled and never counted as production execution.

## 2. Test layers
- Unit: state transitions, policy rules, schema validation, idempotency and artifact metadata.
- Integration: Task Manager, scheduler, Permission/Approval Managers, Tool Gateway, runtime adapters and storage.
- Contract: each connector/runtime input, output, error and version.
- End-to-end: intake through Owner handoff.
- Security: authorization, isolation, prompt injection, secret handling, approval replay and revocation.
- Resilience: crash, restart, disconnect, timeout, duplicate request, provider outage and unknown side effects.
- Performance: queue latency, throughput, resource use and concurrency under representative load.
- Usability: status clarity, approval comprehension, cancellation and handoff.
- Acceptance: Owner verifies business output and policy compliance.

## 3. Traceability
Each BR requirement maps to design component, implementation issue/PR, unit/integration/E2E tests, security test where applicable, evidence artifact, acceptance owner and status. No requirement is complete solely because a UI element exists.

## 4. Critical security tests
1. Agent A cannot read Agent B private memory without authorization.
2. Agent cannot use another Agent tool allowlist or credentials.
3. UI-hidden action remains denied by backend.
4. Sensitive action without approval is denied.
5. Approval replay with changed payload/recipient/resource is denied.
6. Revoked permission/session blocks next tool call.
7. CEO cannot change root policy or approve own sensitive action.
8. Prompt injection cannot override policy or expand tool access.
9. Remote Web client cannot access raw Codex app-server, shell or arbitrary filesystem.
10. Secrets do not appear in prompts, logs, artifacts or errors.
11. Duplicate request does not create duplicate side effects.
12. Unknown outcome is not blindly retried.

## 5. Runtime and task lifecycle tests
Each Task dispatches through exactly one runtime; runtime failure never silently switches provider; retry creates new Attempt ID and preserves history; cancellation distinguishes requested from confirmed stop; restart reconciles persisted state; stale worker lease cannot overwrite newer state; scheduler prevents dependency cycles/over-capacity dispatch; advertised concurrency matches observed capability.

## 6. Pilot acceptance — Excel lesson package
Required: source ledger/research brief; lesson outline/teaching document; practice workbook/sample data/answer key; voice script/scenes/timecodes; optional generated audio and capture assets; optional edited video/edit manifest; QA report and final handoff manifest.

Checks: factual claims have traceable sources; formulas/results independently tested; Excel 2016 compatibility tested or newer-only features labelled; files open and are saved in agreed structure; no fake execution claims; media rights/voice use respected; Owner can inspect/revise and manually publish.

Pilot may pass in phases. Media capture/editing is not a blocker for initial documents/workbook/script phase if scope is explicit.

## 7. Defect severity
- Critical: permission bypass, data leak, duplicate destructive action or corrupted authoritative state. Blocks release.
- High: core workflow unusable, incorrect artifact or unrecoverable task loss. Blocks affected release.
- Medium: degraded feature with safe workaround; document disposition.
- Low: cosmetic/minor usability issue; may be deferred with Owner visibility.

## 8. Non-functional acceptance
Establish baselines before numeric SLOs. Measure queue wait, execution duration, success/failure, retry rate, resource use, API cost, cancellation latency, recovery time and artifact integrity. Owner approves targets after representative workload tests.

## 9. Backup and recovery
Test backup restore, schema migration rollback, artifact recovery, audit retention and restart recovery. Define RPO/RTO after storage/deployment decisions. Untested backup is not proven.

## 10. Release gates
Design/permission review; unit/integration/contract pass; security pass with no open Critical/High defect; E2E/recovery evidence; QA sign-off; Owner scope/risk acceptance; PR review/CI pass; deployment approval and post-deploy smoke test; immutable checkpoint and handoff update.

## 11. Open acceptance decisions
Numeric performance/concurrency targets, RPO/RTO, supported OS/device matrix, Excel version matrix, retention period, cost ceiling and production pilot scope.
