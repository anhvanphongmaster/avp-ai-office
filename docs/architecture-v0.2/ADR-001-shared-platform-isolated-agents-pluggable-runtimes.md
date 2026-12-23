# ADR-001 — Shared Platform, Isolated Logical Agents, Pluggable Runtimes

- Status: **APPROVED BY OWNER**
- Decision: Shared Platform — Isolated Logical Agents — Pluggable Runtimes
- Scope: logical Agent architecture and runtime integration boundary only.

## Context
AVP AI OFFICE needs multiple business roles with independent identity, context, memory and permissions while sharing common task, security, audit and artifact services. Model/runtime choices may change independently from Agent roles.

## Decision
1. Use one shared platform/control plane for common orchestration and governance services.
2. Represent departments and Agents as logical roles; isolate identity, configuration, memory/context and tool permissions per Agent.
3. Use explicit Task-scoped context and contracts for collaboration.
4. Enforce all tool/action permissions in a backend Permission Manager, independent of CEO orchestration.
5. Use separate runtime adapters for Codex Desktop and OpenAI API.
6. Select exactly one runtime per Task. Do not execute the same Task through both runtimes.
7. Do not automatically fail over from one runtime to the other. Reconcile the prior attempt and require explicit action before changing runtime.
8. Treat Desktop Execution as a capability/environment, not a third model runtime.
9. Introduce separate worker processes/sandboxes when justified by workload risk, isolation requirements or measured resource contention.

## Consequences
- Agent role and model provider can evolve independently.
- Shared platform services reduce duplicated orchestration and policy logic.
- Backend security controls are mandatory; UI and prompts are not enforcement boundaries.
- Runtime adapter contracts and Task state must remain provider-neutral.
- No automatic fallback means failures may block work until explicitly recovered.

## Explicitly not decided
Database, schema, queue technology, frontend/backend framework, operating system, hosting/deployment topology, secret manager, specific Codex interface (App Server/SDK/CLI), provider/model selection, API budget and concurrency targets.

## Approval boundary
This ADR approves the logical Agent model and runtime boundary. It does not authorize a code migration, new infrastructure, production deployment or external side effect.
