# AVP AI OFFICE — Agent Governance & Operating Rules

**Version:** 1.0 draft  
**Date:** 2026-12-23  
**Status:** Design document for Boss review — not implemented  
**Branch:** `docs/agent-governance-v1`  
**Scope:** Agent roles, delegation, permissions, task orchestration, quality, memory, learning, monitoring and recovery.

> This document consolidates the operating decisions confirmed by Boss in the current planning session. It defines intended behaviour. It does not claim that the corresponding runtime, APIs, permissions, memory or UI are already implemented.

## 1. Operating principle

AVP AI OFFICE should be simple to operate and rigorous internally:

**Boss gives the objective → CEO analyses and coordinates → specialist Agents collaborate and execute → Quality Control verifies → CEO reports the result to Boss.**

Boss should not have to supervise every minor step. CEO is responsible for day-to-day coordination, while Boss retains strategic control and approval authority over high-impact actions.

The system must report truthfully. A plan, simulation, API response, local execution and verified external action are different states and must never be presented as equivalent.

## 2. Authority model

### 2.1 Boss

Boss is the final authority for:
- Strategic direction, goals and priority overrides.
- Approval of sensitive, external, irreversible or high-cost actions.
- Approval of important permission changes and official Skill/process changes.
- Resolving escalations and overriding CEO decisions where legally and safely permitted.
- Pausing or cancelling work.

Boss does not need to approve routine internal analysis or every normal handoff.

### 2.2 CEO / AI Director

CEO is the central orchestrator and is responsible for:
- Interpreting Boss requests and producing a concise task brief.
- Breaking work into deliverables, dependencies and acceptance criteria.
- Selecting Agents and forming temporary cross-department teams.
- Assigning a team lead where useful; team leads coordinate only within the delegated project scope.
- Managing the Boss task queue (maximum five active Boss tasks).
- Setting priority and sequencing dependent work.
- Monitoring progress, resolving routine coordination issues and reallocating work.
- Escalating decisions that exceed its authority.
- Consolidating verified results and reporting to Boss.

CEO may autonomously reassign work when an Agent is overloaded, blocked, unavailable or unsuitable. The reassignment must preserve completed work, record the reason and notify Boss when schedule, quality, cost or scope is materially affected.

CEO may pause a task if it detects a serious safety, legal, security, feasibility or data-integrity risk. It must explain the evidence, impact and safer alternatives. Boss may choose another lawful and safe route, but no role may bypass mandatory safety, legal or security constraints.

### 2.3 Specialist Agents

Agents are independent specialists with:
- A primary department and defined responsibilities.
- Shared foundational skills and department-specific skills.
- Their own working approach and communication style.
- A private working context plus permission-filtered access to shared office knowledge.
- Tool access limited by explicit permissions.

Agents may communicate directly with one another and request help. They may delegate within their approved expertise and project scope. Cross-department work is allowed through CEO coordination or an explicitly delegated team plan. No Agent may grant itself or another Agent new permissions.

## 3. The six departments

The following names match the six active Agent labels currently present in `src/App.tsx`. This table defines intended responsibility, not proof that each department currently has an independent AI runtime.

| Agent | Primary responsibility | Typical outputs |
|---|---|---|
| **Research & Intelligence** | Research, source discovery, evidence checking, comparison, fact verification and uncertainty analysis. | Research brief, source register, evidence table, findings and confidence/limitations. |
| **Planner & Content** | Strategy, planning, task decomposition, information structure, scripts, copy and content design. | Plan, outline, content brief, script, editorial package and acceptance criteria. |
| **Production Studio** | Production of visual, audio, video, presentation and other creative deliverables using approved tools. | Source files, media exports, design assets and production notes. |
| **Client Desk** | Customer-facing communication, enquiries, support workflows and relationship records. | Draft replies, case summaries, response proposals and customer handoffs. |
| **Quality Control** | Independent verification against the original request, specifications, evidence and acceptance criteria. | Pass/fail decision, defect list, severity, evidence and rework request. |
| **Channel Operator** | Channel operations, publishing preparation, scheduling, distribution and performance reporting. | Publishing package, schedule, channel checklist and performance report. |

An Agent may assist another department when it has the required skill and permission. Assistance does not transfer ownership automatically: the task record must identify the accountable Agent and each contributor.

## 4. Shared skills and specialist development

Each Agent has two skill layers:

1. **Core Skills:** communication, analysis, planning, research, task handling, tool use, documentation and self-checking.
2. **Specialist Skills:** primary and secondary skills relevant to its department.

Agents may learn or acquire additional skills for suitable tasks. A skill does not itself grant access to data, software, credentials or execution privileges.

After a task, an Agent may record lessons learned and propose a Skill or procedure change. Official shared Skills and standard procedures change only after review and approval by Boss or a specifically authorized approver. Changes must be versioned and reversible.

Agents may propose and test improved working methods inside an approved sandbox or task scope. A successful experiment does not automatically become the office standard. Quality Control must evaluate the evidence before CEO submits a standard-process change for approval.

## 5. Permission model

Permissions attach to an Agent, tool, resource and action. They are not implied by job title, seniority, Skill possession or autonomy.

Use the smallest permission set needed for the assigned task:

| Permission class | Meaning |
|---|---|
| **Read** | View only the files, records, websites or data allowed for the task. |
| **Create** | Create new drafts, files, records or work products in approved locations. |
| **Edit** | Modify approved resources; preserve version history where available. |
| **Execute** | Run approved tools, scripts or application actions within a defined scope. |
| **Communicate** | Exchange task information with Agents or prepare/send external communications according to approval gates. |
| **Delegate** | Assign a bounded subtask to another Agent without expanding that Agent's permissions. |
| **Approve** | Authorize a specific action or change. This is not a default Agent permission. |

### 5.1 Routine internal actions

When the task and permissions allow, Agents may autonomously:
- Search the public Internet and inspect accessible internal documents or datasets.
- Analyse, compare, summarize and verify information.
- Create drafts, reports and deliverables.
- Edit task-scoped working files.
- Use approved applications and tools on PC2.
- Communicate and hand off work to other Agents.
- Correct minor issues that do not change the task objective or create material risk.

### 5.2 Actions requiring Boss approval

Require explicit approval before:
- Sending an external email/message or communicating a final commitment on behalf of the user.
- Publishing public content or submitting a public-facing post.
- Spending money, purchasing services or changing paid subscriptions.
- Deleting important data, overwriting irreplaceable files or performing destructive bulk operations.
- Changing security settings, credentials, access policies or system configuration.
- Running privileged/system-level commands or code with broad machine access.
- Sharing confidential or personal data outside its authorized boundary.
- Making a material change to project scope, strategy, budget or contractual commitments.

An already approved task may authorize routine, bounded steps, but it does not silently authorize a sensitive action merely because that action would help complete the task.

### 5.3 Data boundaries

- Agents may search and use data they are explicitly authorized to access.
- Private Agent memory is not automatically visible to other Agents.
- Shared office memory is permission-filtered.
- Restricted data is accessible only to explicitly authorized roles and tasks.
- Never place API keys, passwords, session tokens or credential-store contents in prompts, task records, browser storage, logs, public repositories or ordinary shared memory.

## 6. Task lifecycle and coordination

Each Boss request becomes a task record with:
- Original request and CEO interpretation.
- Expected deliverables and acceptance criteria.
- Priority, status and dependencies.
- Accountable Agent, contributors and handoffs.
- Input references and permitted working locations.
- Important decisions, tool actions and evidence.
- QC result, final deliverable and closure reason.

### 6.1 Standard flow

1. **Receive:** CEO records the original request without silently changing its intent.
2. **Analyse:** CEO identifies objective, constraints, missing essentials, risks and expected outputs.
3. **Plan:** CEO selects only necessary Agents and creates dependent subtasks.
4. **Execute:** Agents work within permissions and record meaningful handoffs.
5. **Self-check:** The producing Agent checks its output against the task criteria.
6. **Quality check:** Important tasks and deliverables pass independent QC.
7. **Rework:** QC returns concrete defects to the accountable Agent. CEO coordinates correction.
8. **Report:** CEO presents the result, evidence, limitations and unresolved items to Boss.
9. **Close:** Task record is archived with its final status and references.

Routine tasks may proceed without a pre-approval checkpoint. CEO asks Boss only when essential information is missing, authority is exceeded, a material risk exists or a strategic decision is required.

### 6.2 Capacity and priorities

- The Boss-facing task queue supports at most **five active Boss tasks**.
- CEO prioritizes and sequences work. Boss may change priority, pause or cancel a task at any time.
- A task may contain multiple subtasks and Agents; the five-task limit is not the same as the number of Agent subtasks or actual runtime execution slots.
- Runtime concurrency and provider quotas must be enforced separately by the scheduler. Do not promise parallel execution merely because multiple Agents appear in the plan.
- If capacity is full, new work must remain visibly waiting or be declined with a clear reason; it must not be falsely marked running.

### 6.3 Direct Agent communication

Agents may contact one another directly when relevant. A meaningful handoff must state:
- Task and subtask ID.
- Why the receiving Agent is needed.
- Required input and expected output.
- Deadline/priority if applicable.
- Permission boundary and acceptance criteria.

The accountable Agent remains responsible until the handoff is accepted or CEO explicitly reassigns ownership.

## 7. Quality, errors and disputes

### 7.1 Two-layer quality control

- Every producing Agent performs a first-pass self-check.
- Important tasks and deliverables receive independent review by Quality Control.
- QC compares the output with the original request, criteria and supporting evidence.
- Failed work returns to the responsible Agent with specific defects and required corrections.
- QC verifies the correction before the task is marked complete.

QC is an independent verifier, not a substitute production department.

### 7.2 Error handling

| Severity | Required response |
|---|---|
| Minor, recoverable | Agent corrects the issue and records it. |
| Repeated | Record recurrence, analyse root cause and notify CEO; propose training or process changes. |
| Serious | Pause the affected action or revoke the relevant tool permission temporarily; notify CEO and Boss with evidence. |
| Repeated serious | CEO recommends a scoped permission reduction, retraining or suspension for Boss approval. |

Do not disable an entire Agent for an isolated tool-specific error unless the whole Agent is demonstrably unsafe. Preserve unrelated safe work where possible.

### 7.3 Disagreements

Agents first exchange reasoning and evidence. If they cannot resolve the disagreement, CEO decides and records the rationale. Boss may intervene at any time. A team lead cannot overrule the office governance model or expand its delegated authority.

## 8. Memory and task records

The office uses three logical memory scopes:

1. **Agent-private memory:** that Agent's relevant experience, working notes and task history.
2. **Shared office memory:** approved reusable knowledge, standards, lessons and references, accessible according to permissions.
3. **Restricted memory:** confidential or sensitive material limited to explicitly authorized roles and tasks.

Memory should store useful, attributable information rather than every conversation token or every raw file. Record source, task context, confidence, access classification and retention needs where relevant.

A task record preserves the request, plan, assignments, handoffs, relevant decisions, approved tool activity, outputs, QC findings and final report. Sensitive credentials and unnecessary personal data must never be copied into it. Retention and deletion rules must be configurable and auditable.

## 9. Monitoring, KPI and autonomy

Boss has two monitoring views:

- **Overview dashboard (default):** task status, priority, progress, Agent availability, blocked/failed work, QC state and final outputs.
- **Detailed inspection:** per-Agent task history, handoffs, decisions, tool activity, errors and supporting evidence.

Logs must distinguish simulation from actual execution and show timestamps and the responsible Agent/runtime. Do not expose hidden chain-of-thought; provide concise decision summaries, evidence, tool/action records and outcomes.

Each Agent has role-specific baseline KPIs. CEO evaluates performance in task context using relevant measures such as quality, correctness, completion, timeliness, rework, policy compliance and cost. Speed alone is not a sufficient measure. Boss may adjust KPI definitions.

Autonomy is granted by **scoped permissions and demonstrated reliability**, not by an assumed rank. CEO may recommend changes based on quality, consistency, error recovery and policy compliance. Boss approves material permission expansions or reductions. The earlier discussion did not select a fixed number of autonomy levels; therefore this document does not invent a numbered rank ladder.

## 10. AI providers and PC2 execution

Boss has selected **OpenAI, Gemini and Claude APIs** as the intended provider set. The design should add a provider-neutral AI Gateway with separate adapters for each provider. This is an additive integration layer, not a replacement of the existing application architecture.

Intended responsibilities:
- CEO/orchestrator chooses the provider and model according to task needs and configured policy.
- Each Agent may have a provider/model assignment; it need not use the same model as every other Agent.
- Provider credentials remain on the trusted execution host (intended: PC2) in OS-protected storage or an equivalently reviewed secure mechanism.
- Browser code, public GitHub Pages, task records and logs never receive provider secrets.
- The Gateway normalizes request/response metadata, errors, usage and cost reporting while preserving provider-specific capabilities where needed.
- Context sent to a provider must be limited to the information required for that task and permitted for that provider.
- Provider failure may trigger a configured alternative only when the task is safe to transfer, the provider is authorized, the budget policy permits it and duplicate side effects are prevented.
- Switching providers must not imply that they share memory or conversation history. The orchestrator explicitly supplies the minimum required task context.

The existing runtime architecture document contains an earlier **no paid API fallback** decision for the SIWC/ChatGPT-plan path. Boss's later selection of all three paid API providers changes the intended provider strategy. Before implementation, the architecture documents must be reconciled so that the three API adapters are an explicit, approved execution path and the SIWC/ChatGPT-plan path remains separate. Do not silently reinterpret SIWC approval or terms, and do not claim an API is connected until a real credentialed request and acceptance test succeed.

### PC2 tool execution

Agents may operate approved desktop applications and files on PC2 through a controlled runtime. Tool access must be brokered by narrow, typed actions with per-Agent authorization, confirmation gates, timeouts, audit records and cancellation where supported. Do not give Agents unrestricted shell, administrator or arbitrary filesystem access by default.

## 11. Failure and recovery

When Internet, PC2, an Agent, a provider or a tool fails, CEO:
1. Identifies the failing component and scope.
2. Preserves the last confirmed task state and useful intermediate artifacts.
3. Continues independent safe subtasks where possible.
4. Uses an approved alternate provider/runtime only when policy and task semantics allow.
5. Records the failure, retry decision and any reassignment.
6. Notifies Boss when delivery, quality, cost or scope is materially affected.

A provider switch is not a guarantee that the context or tool state has transferred. Non-idempotent actions (for example sending, publishing, purchasing or deleting) must not be retried automatically without reliable evidence that the first attempt did not take effect or explicit approval.

If execution state cannot be confirmed after a disconnect or crash, mark it **unknown / needs reconciliation**, not completed. Simulation must remain visibly labelled and must never be represented as a real provider call or PC2 action.

## 12. Implementation boundaries and acceptance criteria

This governance design must be implemented incrementally on top of the current repository. It does not authorize a rewrite.

Preserve:
- Existing React + TypeScript application structure and Tauri/Rust Desktop shell.
- Existing 3D office scene, room layout, agent positions/scales, camera and movement.
- Current task UI and existing Codex Desktop path unless a focused, reviewed change is required.
- Existing pairing, bridge and runtime security constraints in the approved architecture documents.

Do not:
- Replace `src/App.tsx`, `src/styles.css` or the 3D scene wholesale.
- Claim that six visible Agents are six independent runtimes until each has a real execution identity and evidence.
- Mark a provider, device, Agent or task connected/running/completed without runtime evidence.
- put provider keys or account tokens in the frontend or public repository.
- Enable remote PC control or public endpoints without authentication, scoped authorization and security tests.

### Proposed delivery order

1. **Governance contract:** approve this document and reconcile it with existing runtime/security architecture.
2. **Agent registry and permission policy:** define six Agent profiles, capabilities and resource scopes as data.
3. **Task orchestration:** implement task ownership, dependencies, bounded handoffs, five-task Boss queue and durable state.
4. **Provider Gateway:** add OpenAI, Gemini and Claude adapters on the trusted host, with secure credentials, per-provider limits and real acceptance tests.
5. **Tool runtime:** expose narrowly scoped PC2 tools with confirmation and audit controls.
6. **Memory and learning:** add private/shared/restricted scopes, approved Skill changes and version history.
7. **QC, monitoring and recovery:** add independent review, dashboard/detail logs, KPI evidence and safe recovery.
8. **End-to-end validation:** test multi-Agent collaboration, reassignment, sensitive-action approval, provider failure, duplicate prevention, PC2 offline recovery and accurate reporting.

### Minimum acceptance criteria

The governance implementation is not accepted until tests demonstrate that:
- An Agent cannot call a tool or access a resource outside its permission scope.
- Agents can exchange task-scoped handoffs without losing task ownership or acceptance criteria.
- CEO can reassign a blocked task without duplicating completed or non-idempotent work.
- Boss can inspect the overview and trace a task into its detailed audit history.
- Sensitive actions stop at an explicit approval gate.
- QC can reject an output and route defects to the responsible Agent.
- A provider outage does not create a false completion or unsafe duplicate action.
- Simulation and actual execution are visibly and technically distinct.
- The existing 3D office and its established interaction behaviour remain unchanged by governance work.

## 13. Open items intentionally not guessed

These items require technical validation or a later focused decision; they do not block approval of the operating principles:
- Exact provider/model selection policy, spend limits and per-task fallback order.
- Exact OS credential-storage mechanism and PC2 packaging design.
- Final data-retention periods and restricted-data classification.
- Which specific external actions can be pre-authorized as repeatable workflows.
- Concrete Agent-to-tool capability mapping after inspecting the actual installed tools and runtime.
- Whether any existing task-store or bridge component already satisfies each acceptance criterion.

**End of draft.**
