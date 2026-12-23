# 01 — Business Requirements (BRD) v0.2

- Status: OWNER REVIEW REQUIRED

## 1. Product vision
AVP AI OFFICE is an Owner-governed AI work system. The Owner submits business goals; the system clarifies intent, plans work, routes tasks to logical departments/Agents, executes through an approved runtime and permitted tools, verifies outputs, and returns traceable deliverables for Owner review.

The 3D office is an operational visualization and interaction surface. It is not the source of truth for task state, permissions or execution evidence.

## 2. Business outcomes
- Produce Excel education content and supporting learning assets.
- Research and fact-check information before publication.
- Create documents, workbooks, scripts, audio and edited video assets.
- Support website operations, quality checks and structured project work.
- Assist with customer communications and project intake under approval policy.
- Preserve task history, artifacts, provenance, approvals and audit evidence.
- Reduce repetitive coordination while keeping consequential decisions under Owner control.

## 3. Actors
| Actor | Responsibility |
|---|---|
| Owner | Defines goals/policy, approves sensitive actions, accepts deliverables and controls publication. |
| CEO / AI Director | Clarifies requests, decomposes work, assigns logical roles, coordinates and reports. |
| Logical Agent | Performs a bounded role with its own identity, configuration, context, memory scope and tool allowlist. |
| QA | Independently checks output against acceptance criteria. |
| Runtime | Executes model turns for a Task: Codex Desktop or OpenAI API. |
| Tool / Connector | Performs a typed capability such as research, file operations, email or media generation. |

## 4. Scope
### In scope
Task intake, clarification, planning, dependency management, scheduling, prioritization, cancellation and status; Agent identity/configuration and isolated context/memory; runtime selection per Task; tool registry and backend authorization; approvals and audit; artifact versioning; research, document, workbook, content and media workflows; QA, Owner acceptance, handoff and change requests; approved Desktop execution capabilities.

### Not authorized by this package
Automatic public posting or video publication; unreviewed external messages; financial transactions or purchases; arbitrary shell/filesystem/browser access exposed to remote clients; final infrastructure choices; claiming integrations work before account and end-to-end verification.

## 5. Functional requirements
| ID | Requirement | Acceptance evidence |
|---|---|---|
| BR-01 | Accept natural-language requests and clarify material ambiguity. | Intake tests and structured brief. |
| BR-02 | Convert requests into Projects, Workflows, Tasks and dependency-aware Subtasks. | Persisted plan and dependency links. |
| BR-03 | Assign each Task one logical owner and one selected runtime. | Task and attempt records agree. |
| BR-04 | Support Codex Desktop and OpenAI API as separate adapters. | Contract tests; no dual execution per Task. |
| BR-05 | Enforce backend permission policy before every tool/action. | Positive and negative authorization tests. |
| BR-06 | Require Owner approval for sensitive actions. | Approval bound to exact action/scope/payload. |
| BR-07 | Isolate logical Agent identity, context and memory. | Cross-Agent leakage tests fail closed. |
| BR-08 | Track attempts, retries, cancellation and recovery honestly. | State-transition and crash-recovery tests. |
| BR-09 | Store versioned artifacts with provenance. | Artifact manifest and integrity checks. |
| BR-10 | Run QA against explicit acceptance criteria. | QA report with evidence. |
| BR-11 | Obtain Owner acceptance before publication or sensitive handoff. | Acceptance/approval record. |
| BR-12 | Provide status, blockers, usage and audit history. | Task timeline. |
| BR-13 | Support scheduled/recurring workflows under policy. | Scheduler and timezone tests. |
| BR-14 | Distinguish demo/simulation from real execution. | UI/API provenance tests. |
| BR-15 | Support change requests without silently mutating accepted outputs. | New version and linked change request. |

## 6. Autonomy levels — proposed
- A0 Suggest: propose plan/action; no external mutation.
- A1 Internal execution: create/update drafts and artifacts in assigned workspace.
- A2 Approved external action: execute sensitive action only after Owner approval.
- A3 Policy automation: narrowly defined low-risk recurring action under explicit policy, audit and revocation.

A higher level is never implied by Agent role or prompt. Backend policy decides effective authority per action/resource. A3 is not blanket autonomy.

## 7. Pilot workflow
Create one complete Excel lesson package:
1. Research topic and verify sources.
2. Produce lesson outline and teaching document.
3. Create practice workbook, sample data, formulas and answer key.
4. Write voice script, scenes and timecodes.
5. Generate audio where approved.
6. Prepare/capture screen-recording assets using approved Desktop capability.
7. Edit/assemble video using a feasible supported workflow.
8. QA content, formulas, compatibility, audio and files.
9. Deliver package with manifest and evidence; Owner reviews and publishes manually.

Phase the pilot: documents/workbook/script/QA first; voice, capture and editing after feasibility tests.

## 8. Non-functional requirements
Security, reliability, observability, performance, cost and recovery targets must be measurable. Numeric SLOs are open until workload baselines and runtime/hardware limits are measured. Do not invent concurrency, latency, RPO/RTO or budget targets.

## 9. Business acceptance
Completion requires required artifacts to exist/open; versions and sources to be traceable; QA passed or exceptions recorded; approvals satisfied; Owner acceptance where required; and a handoff that states complete, incomplete and blocked work.

## 10. Open decisions
Provider/model, API budget, data retention, autonomy by action, timezone/business-hours policy, performance targets and publication workflow.
