# 03 — Department Structure & Governance v0.2

- Status: OWNER REVIEW REQUIRED

## 1. Organization model
These are logical department functions, not a requirement for one independent model process or 3D character per department.

1. Research & Data — research, source evaluation, fact-checking and structured data.
2. Content & Education — curriculum, lesson design, educational writing and Excel learning materials.
3. Media Production — voice, audio, capture plans, editing and media assembly.
4. Social & Communications — channel strategy, copy, publishing preparation and community communications.
5. Web & Technology — website, application, automation, integration and technical operations.
6. Client & Projects — intake, customer requirements, project coordination and delivery communication.
7. Quality Assurance — independent verification, test design, defect reporting and release readiness.
8. Finance & Operations — internal cost tracking, operational planning and administrative records.

CEO / AI Director is the coordination role above departments, not a superuser.

## 2. Separation of concepts
- Department: business capability and ownership area.
- Logical Agent: isolated identity/configuration assigned to a role.
- Worker: execution process/container performing bounded work.
- Runtime: Codex Desktop or OpenAI API model execution.
- Tool: external/local capability invoked through controlled gateway.

One department may have multiple Agents; one Agent may coordinate multiple workers. Do not create eight Agents solely because there are eight departments.

## 3. Authority
### Owner
Owns goals and final policy; approves sensitive actions and exceptions; can revoke permissions/sessions; accepts business deliverables and controls publication.

### CEO / AI Director
Clarifies requests, plans, delegates and coordinates. May recommend/request access. Cannot grant itself or others permissions, edit root policy, approve its own sensitive action or bypass QA.

### Department Agent
Works within role, Task scope and allowlisted capabilities. Collaboration uses explicit Task contracts. Cannot borrow another Agent credentials, memory or permissions.

### QA
Independently verifies outputs and records evidence. Cannot silently alter work or waive its own critical defects.

### Permission Manager
Backend service independent of CEO orchestration. Evaluates every action and enforces revocation, scope, expiry and approval. Fails closed if identity/policy/approval cannot be verified.

## 4. High-level RACI
| Activity | Owner | CEO | Department Agent | QA | Permission Manager |
|---|---|---|---|---|---|
| Business goal/policy | A | C | I | I | C |
| Intake/task plan | A for material scope | R | C | C | I |
| Execute assigned work | I | A for coordination | R | I | Gate |
| Permission evaluation | A for policy | I | I | I | R |
| Sensitive action approval | A/R | C | I | I | Enforce |
| QA verification | I | C | C | A/R | I |
| Business acceptance | A/R | C | I | C | I |
| Publish content | A/R | C | I | C | Enforce |

R = Responsible, A = Accountable, C = Consulted, I = Informed.

## 5. Collaboration rules
Handoffs use explicit input/output contracts and artifact references. Share minimum context needed. Cross-department work is represented as dependent Tasks, not informal prompt forwarding. Receiver cannot inherit sender approval or permission. Scope/priority conflicts go to CEO; policy/security conflicts go to Owner and Permission Manager.

## 6. Governance and decision records
Material architecture/policy changes require a Design Issue with problem/evidence, impacted requirements/components/data, alternatives, benefits/risks/costs, security/privacy implications, migration/compatibility, tests, rollback and explicit Owner decision.

Decision labels: Confirmed, Proposed, Assumption, Open, Rejected, Superseded. Only Owner confirms reserved Owner decisions.

## 7. Agent lifecycle
Creation, role change, deactivation and deletion require identity review, permission review, memory handling and audit. Version prompts/configuration as deployable artifacts. Roll back to known version on evaluation regression.

## 8. Escalation
Security/privacy or permission conflict: stop, deny by default and escalate. Missing business information: ask requester/Owner. Department resource conflict: CEO resolves scheduling, not security policy. Critical QA failure blocks acceptance. Runtime outage marks Task blocked/interrupted; no automatic alternate runtime.
