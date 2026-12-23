# AVP AI OFFICE — Architecture & Product Baseline v0.2

- Status: OWNER REVIEW REQUIRED
- Version: 0.2
- Prepared: 2026-12-23 (Asia/Ho_Chi_Minh)
- Source: reconstructed from the approved v0.2 discussion summary.
- This package is a review baseline, not authorization to implement every item.

## Document set
1. [Business Requirements](01-business-requirements.md)
2. [Workflow Design](02-workflow-design.md)
3. [Department Structure & Governance](03-department-governance.md)
4. [Agent Specifications](04-agent-specifications.md)
5. [System Architecture](05-system-architecture.md)
6. [Data & Permission Model](06-data-permission-model.md)
7. [Integration Plan](07-integration-plan.md)
8. [Test Strategy & Acceptance](08-test-acceptance.md)

## Binding decisions already approved
- [ADR-001 — Shared Platform, Isolated Logical Agents, Pluggable Runtimes](ADR-001-shared-platform-isolated-agents-pluggable-runtimes.md) — approved logical architecture decision.
- ADR-001: Shared Platform — Isolated Logical Agents — Pluggable Runtimes.
- Runtime choices: Codex on Desktop and OpenAI API. Each Task selects one runtime. Do not run both for the same Task. No automatic runtime fallback.
- Desktop Execution is a capability/environment, not a third model runtime.
- Ordinary permissions may be granted automatically by policy; sensitive actions require Owner approval.
- CEO coordinates but cannot grant itself permissions, alter root policy or bypass approvals.
- Every tool/action must pass backend permission enforcement.
- QA verification and Owner business acceptance are separate gates.
- Owner reviews deliverables and publishes content; the system does not auto-publish videos.
- Existing 3D office scene is protected from unrelated architectural work.

## Important distinction
This package defines the target product and logical architecture. It does not select or authorize a database, queue, frontend/backend framework, hosting topology, operating system, secret manager or specific Codex integration interface. Existing code may use React, Tauri and Supabase; their presence is not evidence that these are final architecture decisions.

## Reconciliation against current repository documentation
| Topic | Older repository statement | v0.2 review baseline |
|---|---|---|
| Runtime | Web Normal / Desktop Normal + Codex; other sections say Normal unavailable | Codex Desktop + OpenAI API are the two target runtimes. Availability and eligibility still require verification. |
| Normal runtime | No paid API fallback; Normal unresolved | OpenAI API is an approved runtime choice in principle. Provider/model, account, budget, data policy and key governance remain open. |
| Web-to-Desktop | Phone/Web bridge and Codex restrictions documented | A bridge is a control surface, not a runtime. It requires authenticated pairing, typed operations, idempotency and Desktop authority before remote dispatch. |
| Database | README says Supabase + PostgreSQL | Existing implementation fact, not a final architecture decision. Database choice remains open in v0.2. |
| Capacity | UI limits and Codex serialization described | Capacity must be enforced by authoritative scheduler/runtime capability, not UI counters. |
| Departments | Current scene has six Agents / six departments | Eight logical department functions are proposed. They do not require eight separate model processes or 3D characters. |
| Checkpoints | Handoff references checkpoint paths not present in the inspected main docs listing | This branch creates a new immutable checkpoint. Missing older paths are not assumed to exist. |

## Status vocabulary
- Confirmed: explicitly approved by Owner.
- Proposed: recommended design, pending approval.
- Assumption: temporary premise requiring validation.
- Open: decision intentionally deferred.
- Rejected: explicitly not allowed.
- Superseded: older statement replaced by a newer approved decision.

## Review gates
Owner review is required for product scope/autonomy, task lifecycle and cancellation, department/Agent boundaries, permission and approval rules, runtime/API data handling, and acceptance targets. This documentation-only branch does not authorize production code, migrations, secrets, deployment or live external actions.
