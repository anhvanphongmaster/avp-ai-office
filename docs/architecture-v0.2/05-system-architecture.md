# 05 — System Architecture v0.2

- Status: OWNER REVIEW REQUIRED
- Approved logical model: ADR-001 — Shared Platform / Isolated Logical Agents / Pluggable Runtimes.

## 1. Architecture principles
Shared platform services; isolated logical Agent identities; one canonical Task state and authoritative scheduler; replaceable runtime adapters; backend authorization for every tool/action; UI is never authority for permissions/capacity; durable audit and artifact provenance; fail closed on uncertain identity/approval/runtime/side-effect outcome; preserve existing 3D scene unless separately approved.

## 2. Logical planes
### Control Plane
Intake/API, Project/Workflow/Task Manager, scheduler/queue, dependency manager, Agent registry, orchestration, status/event service.

### Security Plane
Identity/session service, Permission Manager, policy store, Approval Manager, Tool Gateway, secret references and audit service.

### Execution Plane
Worker supervisor, runtime adapters (Codex Desktop and OpenAI API), isolated task workers, Desktop Execution capabilities and connector executors.

### Data Plane
Task/attempt records, Agent configuration, scoped memory, artifacts, metadata, provenance, logs and event history.

These are logical boundaries, not a mandate for separate microservices or servers.

## 3. ADR-001 — approved model
Shared Platform — Isolated Logical Agents — Pluggable Runtimes.
- Shared Control Plane and platform services.
- Each Agent has separate identity, configuration, permission scope and memory/context boundary.
- Task context is independently scoped.
- Tools are allowlisted per Agent and Task.
- Backend Permission Manager checks every tool/action.
- Worker/execution isolation is applied according to workload risk and technology.
- Codex and OpenAI API use separate runtime adapters.
- One Task uses one runtime; no automatic fallback.
- Process separation may be introduced when security, reliability or measured load requires it.

This decision does not approve database, framework, operating system, hosting or deployment topology.

## 4. Runtime boundary
### Codex Desktop adapter
Executes through approved local Desktop integration. Process, credentials and local execution remain on Desktop. Remote clients must not access raw app-server transport, arbitrary JSON-RPC, shell or filesystem.

### OpenAI API adapter
Uses secure server-side adapter and managed credentials with explicit model, budget, data-handling and retention policy. API calls do not inherently grant browser, desktop or local-file access.

### Runtime-neutral Task contract
Task Manager sends typed input and receives structured status/output. Provider session IDs/protocols remain adapter-private. A Task cannot dispatch to both adapters concurrently.

## 5. Desktop Execution boundary
Desktop Execution is a capability layer for approved local operations such as file processing, browser interaction or supported application control. It is not a third model runtime. Each capability has typed inputs, resource scope, identity, permission check, timeout, cancellation semantics and evidence.

## 6. Tool Gateway
All Agent tool calls pass through Tool Gateway: authenticate Agent/Task/worker; validate registered capability/schema; evaluate policy/scope/expiry/revocation; require exact approval; enforce idempotency/rate/resource limits; execute via connector; record request/decision/result/side effects.

Never expose a general-purpose arbitrary command endpoint to Web clients.

## 7. Isolation model
Logical isolation is mandatory for identity, memory, permissions and task context. Process/container/OS isolation is selected by threat model and platform feasibility. Untrusted code/files require stronger sandbox than ordinary text generation. Shared workers must not share writable task directories or credentials across tasks without explicit controls.

## 8. Proposed deployment shape — not approved
A modular monolith plus durable queue plus isolated workers is the initial proposal to reduce operational complexity while preserving module boundaries. Split services only when measured scaling/security/availability requires it. Queue and worker deployment remain open.

## 9. Reliability and observability
Track correlation IDs across Project, Task, Attempt, Runtime Session and Tool Call. Record structured logs, metrics, traces, provider usage and audit events. Support crash recovery, lease expiry, duplicate suppression, cancellation reconciliation and artifact integrity. Never represent simulation as real execution.

## 10. Open architecture decisions
Database/migration; file/object storage; queue; backend/frontend framework; OS and Desktop execution technology; Codex App Server versus SDK/CLI by workload; identity/auth and secret manager; hosting/topology; backup/RPO/RTO; concurrency, performance and cost SLOs. Each requires Design Issue and Owner approval.
