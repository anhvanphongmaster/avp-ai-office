# Checkpoint — Agent Registry & Permission Policy v1 draft

**Date:** 2026-12-23  
**Branch:** `docs/agent-registry-permissions-v1`  
**Base:** `docs/agent-governance-v1` at `14583aac290007d44ceadec64f34021a6e54db99`  
**Design document commit:** `f873440bed9ce5f17ac12d8ffc30eff4f3132b05`  
**Status:** Documentation-only technical design; awaiting Boss review. Not merged, not deployed, no application code changed.

## Scope

Added `docs/AGENT-REGISTRY-PERMISSIONS.md` defining:
- Exact mapping of six existing specialist Agents to `OfficeScene.tsx` RoomId values and display labels.
- CEO as a separate orchestrator identity, not a seventh specialist room Agent.
- Agent profile registry fields and logical default role capabilities.
- Deny-by-default, task/resource/environment-scoped permission grants.
- Delegation rules and one-time approval gates.
- Desktop-side enforcement path and audit requirements.
- Typed logical contracts and staged implementation sequence.
- Acceptance tests and open technical checks.

## Repository evidence reviewed

- `src/office/OfficeScene.tsx`: six current department IDs are `research`, `content`, `media`, `customer`, `technology`, and `social`; their current labels match the six specialist names in the governance document.
- `src/App.tsx`: current Agent labels and task UI inspected. The current frontend still contains simulation/local state; registry design does not treat that as proof of real multi-Agent execution.
- `src-tauri/src/task_store.rs` exists and is substantial; its full schema and command integration still require a focused inspection before selecting migrations or adding permission persistence.
- `docs/PROJECT-HANDOFF.md` and `docs/AI-RUNTIME-ARCHITECTURE.md` reviewed on the parent branch.
- No code, Rust, TypeScript, CSS, Tauri, UI, 3D scene, task-store schema, credentials, Supabase, main branch or production deployment changed.
- No CI/build run because this milestone is documentation-only.

## Design constraints

- Do not rename existing RoomId values or duplicate the task system.
- Do not make frontend visibility checks the security boundary; enforcement must be on trusted Desktop runtime.
- Deny by default. No arbitrary shell, administrator, unrestricted filesystem or external side effects by default.
- Simulation must never reach real tool adapters.
- Do not implement until Boss approves the technical design and the existing task-store/audit contracts are reconciled.

## Next

Review `docs/AGENT-REGISTRY-PERMISSIONS.md`. After approval, inspect task_store.rs and existing command/audit contracts in detail, then propose a minimal code milestone. Do not merge or deploy without review and exact-head validation.
