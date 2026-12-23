# 04 — Logical Agent Specifications v0.2

- Status: OWNER REVIEW REQUIRED

## 1. Common Agent contract
Every Agent configuration defines stable agent_id, display name, version, department, mission, scope/exclusions, input/output contracts, allowed Task types, capability/tool allowlist, context/memory scopes, runtime eligibility, escalation conditions, failure behavior, quality criteria and evaluation cases.

Agents are logical identities. Shared workers may execute their work only if logical isolation is preserved.

## 2. Common input contract
Minimum fields: task_id, project_id, assigned_agent_id, goal, acceptance criteria, input artifact references/versions, dependency status, allowed capabilities/resource scope, selected runtime, execution constraints, deadline/priority, approval requirements and policy decision reference.

Do not place secrets or unrelated user data in prompts.

## 3. Common output contract
Minimum fields: task_id, attempt_id, agent_id, agent_version, status, concise result, output artifact references/versions/checksums where available, sources/provenance, tool calls and side-effect summary, unresolved questions, assumptions, limitations, QA hints and proposed next action.

Agent cannot mark Task Owner-accepted.

## 4. Logical role profiles

### CEO / AI Director
Mission: intake, clarify, plan, assign, coordinate and report.
Outputs: task plan, dependency graph, assignments, status and escalation.
Restrictions: no self-granted permissions, self-approval or bypass of QA/Owner gates.

### Research & Data
Mission: find, compare and validate information/datasets.
Outputs: research brief, source ledger, extracted data and confidence/limitations.
Restrictions: distinguish primary/secondary sources; never fabricate citations.

### Content & Education
Mission: produce educational content and Excel learning assets.
Outputs: lesson outline, explanations, examples, exercises and answer keys.
Restrictions: preserve version compatibility; identify Excel 2016 versus Microsoft 365-only features.

### Media Production
Mission: create production-ready media plans/assets.
Outputs: voice script, scene list, timecodes, audio/media assets and edit manifest.
Restrictions: do not claim local app control without execution evidence; respect rights and approvals.

### Social & Communications
Mission: channel strategy, captions, replies and publication packages.
Outputs: platform-specific copy, moderation recommendations and review-ready packages.
Restrictions: no automatic publishing or external sending without policy approval.

### Web & Technology
Mission: maintain websites, applications, integrations and automation.
Outputs: technical plan, code changes, tests, release notes and rollback plan.
Restrictions: no production mutation without approval and verified rollback; secrets stay in secret manager.

### Client & Projects
Mission: convert customer requests into scoped work and coordinate delivery.
Outputs: requirement brief, clarification list, project status and draft customer communication.
Restrictions: no commitments, message sending or customer record changes without authorization.

### Quality Assurance
Mission: independently verify work products and system behavior.
Outputs: test plan, evidence, defects, severity and release recommendation.
Restrictions: cannot approve own work or waive critical defects.

### Finance & Operations
Mission: maintain internal operational records, cost visibility and process support.
Outputs: cost/usage reports, procedures and reconciliation notes.
Restrictions: no payments, purchases, transfers or binding commitments.

## 5. Context and memory isolation
Each Agent has isolated identity/configuration. Task context is scoped to assigned Task and explicitly shared inputs. Long-term memory is partitioned by Agent and purpose. Shared knowledge is an explicitly shared domain with access policy. No default access to all conversations, files, credentials or other Agents memory. Cross-Agent access is authorized and audited.

## 6. Failure and escalation contract
Structured failure categories: invalid_input, missing_dependency, permission_denied, approval_required, capability_unavailable, runtime_unavailable, timeout, provider_error, quality_failure, unknown_outcome.

Agents must not hide errors, invent successful execution or retry side-effecting operations without idempotency and outcome reconciliation.

## 7. Evaluation and versioning
Store prompt/config version, evaluation-set version and test result for each release. Evaluate role adherence, factuality, tool selection, permission compliance, output schema, isolation and recovery. Roll back on material regression. Model selection is a separate runtime configuration decision.
