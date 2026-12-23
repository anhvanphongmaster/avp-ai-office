# AVP AI OFFICE — Agent Registry & Permission Policy

**Version:** 1.0 draft  
**Date:** 2026-12-23  
**Status:** Technical design proposal — documentation only; not implemented  
**Parent governance:** `docs/AGENT-GOVERNANCE.md`  
**Branch:** `docs/agent-registry-permissions-v1`

## 1. Purpose

Define one authoritative, machine-readable registry for AVP's CEO and six specialist Agents, plus a permission policy that can be enforced by the trusted Desktop runtime.

This is an additive design for the existing React + TypeScript + Tauri/Rust application. It does not change the 3D office, room geometry, camera, agent positions, animation, or current UI.

The registry describes identities and intended capabilities. It is not itself an execution engine. A visible Agent must not be treated as a separate running AI process unless the runtime has a real worker identity, provider session, task assignment and observable execution state.

## 2. Verified identity mapping

The current `src/office/OfficeScene.tsx` declares these six room IDs and department labels. The registry must use these stable IDs rather than inventing new room IDs.

| Stable Agent ID | Current RoomId | Display name | Primary responsibility |
|---|---|---|---|
| `research` | `research` | Research & Intelligence | Research, source validation, fact checking and evidence. |
| `planner_content` | `content` | Planner & Content | Strategy, planning, task decomposition, scripts and copy. |
| `production_studio` | `media` | Production Studio | Visual, audio, video, presentation and creative production. |
| `client_desk` | `customer` | Client Desk | Customer enquiries, support and relationship workflows. |
| `quality_control` | `technology` | Quality Control | Independent verification, defect reporting and acceptance checks. |
| `channel_operator` | `social` | Channel Operator | Publishing preparation, channel operations and performance reporting. |

**CEO / AI Director** is the orchestrator identity associated with the existing `ceo` area. It is a system role, not a seventh specialist room worker. The CEO may plan and dispatch work, but its identity must remain distinct from the six specialist Agent IDs.

Do not rename the existing `RoomId` values as part of this milestone. A later migration may introduce canonical IDs only with an explicit compatibility map.

## 3. Registry model

Each registry record should include:

| Field | Purpose |
|---|---|
| `agent_id` | Stable immutable identifier. |
| `display_name` | Existing UI-facing label. |
| `room_id` | Existing `RoomId`; null for CEO. |
| `role_type` | `orchestrator` or `specialist`. |
| `primary_mission` | Single-sentence responsibility. |
| `core_skills` | Shared foundational skill identifiers. |
| `specialist_skills` | Approved specialist skill identifiers. |
| `secondary_skills` | Approved supporting skills. |
| `provider_profile_id` | Reference to provider/model policy; never credentials. |
| `capability_profile_id` | Reference to allowed action capabilities. |
| `memory_scope_ids` | Explicit memory scopes available to the Agent. |
| `status` | `enabled`, `paused`, `disabled`. |
| `profile_version` | Version of the approved profile. |
| `created_at`, `updated_at` | Audit timestamps. |

The registry must not contain API keys, passwords, OAuth tokens, raw provider secrets, or unfiltered personal data. Provider profiles contain model identifiers and policy references only.

### 3.1 Initial registry (logical defaults)

These are role descriptions, not claims that the Agents are already provisioned or connected.

| Agent | Core skills | Specialist skill families | Default task authority |
|---|---|---|---|
| CEO / AI Director | Plan, decompose, route, monitor, summarize, escalate | Orchestration, prioritization, dependency management, risk triage | Create/assign tasks, coordinate Agents, pause risky tasks, report; cannot bypass approval gates. |
| Research & Intelligence | Research, source evaluation, synthesis | Web research, document analysis, fact-checking, evidence traceability | Read approved sources, create research artifacts, submit findings; no external publication. |
| Planner & Content | Analysis, planning, structured writing | Editorial strategy, scripts, copywriting, content architecture | Create and edit task-scoped drafts; no publishing by default. |
| Production Studio | Planning, file handling, self-check | Image/audio/video/presentation production, editing workflows | Create/edit outputs in approved workspaces; no destructive bulk file operations. |
| Client Desk | Research, summarization, communication drafting | Customer support, case triage, response preparation | Read authorized case context and draft responses; sending/commitments require approval. |
| Quality Control | Analysis, evidence review, documentation | Specification review, test design, defect classification, acceptance checks | Read assigned deliverables and evidence; annotate/reject/approve against criteria; cannot silently rewrite the producer's source output. |
| Channel Operator | Planning, analytics, checklist execution | Channel packaging, scheduling preparation, performance analysis | Prepare channel assets and schedules; public publishing requires approval unless a specific workflow is explicitly pre-authorized. |

## 4. Permission primitives

Permission checks must be evaluated by the Desktop runtime at the moment an action is requested. Hiding a UI button is not authorization.

A permission grant is scoped by all of the following:

- **Principal:** CEO or a specific Agent ID.
- **Action:** one of `read`, `create`, `edit`, `execute`, `communicate`, `delegate`, `approve`.
- **Resource:** exact resource class and, where possible, resource ID or workspace.
- **Task:** task ID or explicitly approved reusable workflow.
- **Environment:** simulation, local desktop, or remote session.
- **Constraints:** allowed paths, file types, tool arguments, size limits, rate limits and expiration.
- **Issuer:** Boss or an authorized policy administrator.
- **Audit:** grant ID, reason, timestamp and revocation state.

A grant must be deny-by-default, least-privilege, time-bounded where practical, and revocable. No wildcard filesystem, arbitrary shell, administrator privilege, or unrestricted browser session should be granted by default.

### 4.1 Action semantics

| Action | Meaning |
|---|---|
| `read` | Read only the named/allowed resources. |
| `create` | Create new artifacts in approved locations. |
| `edit` | Modify only the named/allowed artifacts; retain version history when supported. |
| `execute` | Invoke a named tool or typed operation with validated arguments. |
| `communicate` | Send task-scoped messages to another Agent or prepare external communication. External delivery is separately gated. |
| `delegate` | Assign a bounded subtask to an eligible Agent; cannot grant new permissions. |
| `approve` | Approve one specific pending action or policy change; never infer approval from role rank. |

## 5. Proposed capability matrix

Legend:
- **Allow (scoped):** may perform within an assigned task and approved resource scope.
- **Prepare only:** may prepare an action but cannot commit the external side effect.
- **Review:** may inspect and return a QC decision, not alter source deliverables without assignment.
- **No default grant:** requires an explicit task-specific grant or approval.

| Capability | CEO | Research | Planner | Production | Client Desk | QC | Channel |
|---|---|---|---|---|---|---|---|
| Read task brief and task artifacts | Allow (scoped) | Allow (assigned) | Allow (assigned) | Allow (assigned) | Allow (assigned) | Allow (QC scope) | Allow (assigned) |
| Search approved public sources | Allow | Allow | Allow | Allow | Allow | Allow | Allow |
| Read restricted internal data | No default grant | No default grant | No default grant | No default grant | No default grant | No default grant | No default grant |
| Create task-scoped artifacts | Allow | Allow | Allow | Allow | Allow | QC reports only | Allow |
| Edit another Agent's source artifact | No default grant | No default grant | No default grant | No default grant | No default grant | No default grant | No default grant |
| Delegate a bounded subtask | Allow | Within assigned scope | Within assigned scope | Within assigned scope | Within assigned scope | Within QC scope | Within assigned scope |
| Run approved PC2 application tools | Orchestration only | Research tools | Writing/planning tools | Production tools | Support tools | Test/inspection tools | Channel tools |
| Arbitrary shell / admin / unrestricted filesystem | No | No | No | No | No | No | No |
| Send external messages | Prepare only | Prepare only | Prepare only | Prepare only | Prepare only | No default grant | Prepare only |
| Publish public content | No default grant | No default grant | Prepare only | Prepare only | No default grant | No default grant | Prepare only |
| Spend money / purchase | No default grant | No | No | No | No | No | No |
| Delete/overwrite important data | No default grant | No default grant | No default grant | No default grant | No default grant | No default grant | No default grant |
| Change security / credentials / system config | No | No | No | No | No | No | No |
| Approve high-impact action | No; escalate to Boss | No | No | No | No | No | No |

The capability matrix is a safe starting policy. A task-specific approval may authorize a narrow action without permanently changing the Agent's role. Boss remains the final approver for sensitive and high-impact operations.

## 6. Delegation and team membership

A delegation request must carry:
- Parent task ID and new subtask ID.
- Requesting Agent and receiving Agent.
- Business reason and expected deliverable.
- Inputs and resource references.
- Acceptance criteria and priority.
- Deadline or scheduling constraint when relevant.
- Permissions required, expressed as a minimal list.

The runtime checks the receiver's existing grants. Delegation cannot transfer permissions the sender does not possess or elevate the receiver. If additional access is required, CEO requests a grant through the approval workflow.

The task owner remains accountable until the receiver accepts the handoff. A team lead may coordinate only the project scope assigned by CEO.

## 7. Approval gates

An approval request must identify the exact proposed side effect before Boss is asked to approve it.

Required fields:
- Action summary in plain language.
- Target resource/account/recipient.
- Exact payload or change preview where feasible.
- Why it is needed.
- Cost, irreversibility and risk.
- Whether it can be undone.
- Requesting Agent and task ID.
- Expiry time and one-time approval scope.

Approval is one-time and bound to the exact action parameters. If the target, payload, amount, account, or material parameters change, request approval again. No blanket “approve all future actions” behavior by default.

Approval categories include external send, public publish, payment/purchase, destructive data changes, security/system changes and external disclosure of restricted data.

## 8. Runtime enforcement path

All tool calls must pass through this sequence:

1. Agent emits a typed action request with task and Agent identity.
2. Desktop runtime resolves the Agent registry record.
3. Policy engine verifies status, task assignment, resource scope and action grant.
4. Argument validator checks tool schema, paths, URLs, file types and limits.
5. If an approval gate applies, create a pending approval and do not execute.
6. On approval, revalidate that the request has not changed and that the grant is still active.
7. Execute through the narrow tool adapter; never expose arbitrary process or filesystem primitives to the model.
8. Record request, decision, approval reference, execution result and timestamps in the audit log.
9. Return a bounded result to the Agent and update the task state.

A frontend-only check is insufficient. The trusted Desktop side must enforce the policy. If the policy store is unavailable or the principal cannot be verified, fail closed.

## 9. Suggested data contracts

These are logical contracts, not final Rust/TypeScript code. Exact serialization and storage format should be selected after inspecting the existing task-store schema and migration strategy.

### Agent profile

```ts
type AgentStatus = "enabled" | "paused" | "disabled";
type AgentRoleType = "orchestrator" | "specialist";

interface AgentProfile {
  agentId: string;
  displayName: string;
  roomId: "research" | "content" | "media" | "customer" | "technology" | "social" | null;
  roleType: AgentRoleType;
  primaryMission: string;
  coreSkillIds: string[];
  specialistSkillIds: string[];
  secondarySkillIds: string[];
  providerProfileId: string | null;
  capabilityProfileId: string;
  memoryScopeIds: string[];
  status: AgentStatus;
  profileVersion: number;
  createdAt: string;
  updatedAt: string;
}
```

### Permission grant

```ts
type AgentAction =
  | "read" | "create" | "edit" | "execute"
  | "communicate" | "delegate" | "approve";

interface PermissionGrant {
  grantId: string;
  principalId: string;
  action: AgentAction;
  resourceType: string;
  resourceScope: string[];
  taskId: string | null;
  environment: "simulation" | "desktop_local" | "remote_session";
  constraints: Record<string, unknown>;
  issuedBy: string;
  reason: string;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}
```

### Tool action request

```ts
interface AgentToolRequest {
  requestId: string;
  taskId: string;
  agentId: string;
  toolId: string;
  action: AgentAction;
  resourceRefs: string[];
  arguments: Record<string, unknown>;
  requestedAt: string;
}
```

These contracts must be adapted to the repository's existing Rust task-store and bridge contracts rather than creating a second competing task system.

## 10. Simulation versus real execution

Simulation may display planned Agent movements and synthetic progress, but it must not:
- Invoke real PC2 tools.
- Send external communications.
- Publish, purchase, delete or modify external systems.
- Mark a real permission approval as granted.
- Claim a provider request or desktop operation succeeded.

The execution environment must be explicit on each action and audit event. A simulation result cannot be used as proof of a real action.

## 11. Initial implementation sequence

The first code milestone should be deliberately small:

**Phase A — Read-only Agent Registry**
- Add a typed registry for CEO and six specialists.
- Map exactly to existing room IDs and labels.
- Validate unique IDs, known room IDs, required fields and profile versions.
- Read the registry from one source of truth; do not duplicate role names in multiple UI components.
- No UI redesign and no tool execution changes in this phase.

**Phase B — Permission evaluation in Desktop**
- Add a deny-by-default policy evaluator on the trusted Tauri/Rust side.
- Unit-test grants, revocation, task scoping, resource scoping, expiry and invalid principals.
- Keep all existing tool execution disabled unless explicitly represented by an approved adapter and grant.
- Frontend may display permission summaries, but it cannot grant or bypass permissions.

**Phase C — Approval records**
- Persist one-time approvals bound to exact action parameters.
- Ensure changed parameters invalidate the prior approval.
- Add audit events for requested, approved, rejected, expired and executed actions.

**Phase D — Tool adapter integration**
- Map only concrete installed PC2 tools to typed capabilities.
- Add allowlists, path boundaries, timeouts, cancellation and bounded outputs.
- Keep shell/admin and arbitrary file access unavailable.

## 12. Acceptance tests

The registry/permission milestone is accepted only when tests prove:

1. All six specialist IDs map to the exact existing `RoomId` and display labels.
2. CEO is represented separately from the six room Agents.
3. Duplicate IDs, unknown room IDs and invalid profile versions are rejected.
4. An Agent cannot read an unassigned task or restricted resource.
5. A permission grant scoped to one task cannot be reused on another task.
6. Expired or revoked grants are denied.
7. Delegation cannot transfer or elevate permissions.
8. A tool request with invalid arguments or out-of-scope paths is denied before execution.
9. Sensitive actions remain pending until a matching one-time approval is received.
10. Changing a recipient, payload, target or amount invalidates the previous approval.
11. Policy-store or principal-verification failure denies execution.
12. Simulation cannot reach real tool adapters.
13. The existing 3D office scene and its behavior remain unchanged.

## 13. Open technical checks before coding

- Inspect the complete current task-store schema and command boundary to decide where Agent identity and permission references belong.
- Determine whether the existing audit/event model can record approval and policy decisions without introducing a duplicate event system.
- Confirm the current tool adapter inventory; do not invent tools based on UI labels.
- Decide the secure persistence mechanism for grants and approval records on Windows.
- Reconcile provider routing profiles with the existing runtime architecture and Boss's three-provider decision.

**No code or UI changes are included in this document.**
