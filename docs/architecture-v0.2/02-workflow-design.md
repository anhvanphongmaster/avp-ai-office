# 02 — Workflow Design v0.2

- Status: OWNER REVIEW REQUIRED

## 1. Canonical objects
- Project: durable business objective and ownership boundary.
- Workflow: reusable or one-off process definition.
- Task: independently schedulable unit with one selected runtime.
- Subtask: dependency-linked work item owned by one logical Agent.
- Execution Attempt: one concrete attempt to execute a Task.
- Runtime Session: provider-specific context for an attempt.
- Tool Call: typed request to a registered capability.
- Approval: Owner authorization for a specific action and payload.
- Artifact: versioned output/input with provenance.
- QA Record: independent validation tied to artifact versions and criteria.
- Change Request: controlled alteration to accepted or in-progress work.

## 2. Intake and planning
1. Receive request and assign request ID.
2. Extract outcome, constraints, deadline, audience, output format and risk.
3. Clarify only when missing information changes correctness, safety, cost or deliverable.
4. Create Project/Workflow/Task records.
5. Decompose into Subtasks with dependencies and deliverable contracts.
6. Assign logical Agent owners and required capabilities.
7. Estimate effort/cost only from measured/provider data; label estimates.
8. Present plan and obtain approval where policy requires it.

CEO coordinates; it does not bypass Permission Manager or impersonate another Agent.

## 3. Canonical Task states
draft, ready, queued, running, waiting_approval, blocked, cancel_requested, cancelled, failed, completed, accepted, archived.

High-level transitions:
- draft -> ready after inputs and plan validate.
- ready -> queued when dependencies/capacity allow.
- queued -> running when scheduler leases Task.
- running -> waiting_approval when an action needs Owner approval.
- waiting_approval -> queued after approval and revalidation; or blocked/cancelled on rejection or expiry.
- running -> blocked for unavailable dependency/capability.
- running -> cancel_requested -> cancelled only after safe stop is confirmed or interruption is recorded honestly.
- running -> failed after terminal failure/retry exhaustion.
- running -> completed after output contract is satisfied.
- completed -> accepted after QA and required Owner acceptance.
- accepted -> archived by retention policy.

A completed model turn is not a completed business Task. Completed is not automatically Owner-accepted.

## 4. Execution Attempt lifecycle
Attempt states: created, leased, starting, active, succeeded, failed, interrupted, cancelled, unknown. Each retry creates a new Attempt ID. Never rewrite failed attempt as success. Unknown outcome blocks automatic retry when side effects may have occurred.

Runtime adapter reports provider status; Task Manager owns canonical Task state.

## 5. Runtime selection and dispatch
- Select exactly one runtime per Task: Codex Desktop or OpenAI API.
- Persist choice before dispatch.
- Never run both runtimes for the same Task, including speculative parallel execution.
- Never silently switch runtime after failure.
- Before retry/manual runtime change, establish prior attempt stopped or safely fenced and prevent duplicate side effects.
- Desktop Execution (browser/local application/file operations) is a capability invoked through Tool Gateway, not a third model runtime.
- Runtime capability/concurrency comes from verified runtime state, not UI configuration.

## 6. Dependencies, queue and scheduling
Subtasks become eligible only when required dependencies are accepted or explicitly waived. Scheduler prevents cycles, duplicate leases and capacity overcommit. Priority changes affect queued work under documented fairness rules; active work is not preempted unless safe interruption is supported.

Scheduling includes timezone-aware recurrence, missed-run policy, idempotency key, retry ceiling, deadline and pause/disable behavior. Queue technology is open.

## 7. Cancellation and recovery
Cancellation is a request, not proof of stop. Executor acknowledges cancellation and reports side effects. After crash/restart, reconcile persisted state and runtime sessions. Never automatically resubmit possibly non-idempotent work.

For remote Desktop execution, Desktop is authoritative. A disconnected Web client must not create a second execution.

## 8. Tool call lifecycle
Agent requests registered capability with typed arguments; Tool Gateway authenticates caller and resolves Agent/Task; Permission Manager evaluates policy and resource scope; Approval Manager checks approval; executor validates arguments/idempotency/capability; execution is recorded with result, duration and side effects; bounded output returns to Agent.

Every call is auditable. No general-purpose arbitrary command endpoint is exposed to Web clients.

## 9. QA, acceptance and handoff
QA validates against explicit criteria and records pass/fail/waiver with evidence. Failed QA returns defect/change request to responsible Agent. Owner acceptance is a separate business decision. Handoff includes artifact links/versions, limitations, sources, QA result and required Owner action.

## 10. Change management
Scope, deliverable, runtime or permission changes create a Change Request linked to original Task. Preserve prior artifact versions and approvals. Never silently overwrite accepted work.
