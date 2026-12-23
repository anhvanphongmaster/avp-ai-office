# Checkpoint — Agent Governance v1 draft

**Date:** 2026-12-23  
**Branch:** `docs/agent-governance-v1`  
**Base:** `main` at `d12a8ce2bb8d53661fb4d43a9c90346450ed2d1e`  
**Document commit:** `5c5b101ea8485d78ba6ae510cef8d4ef13273caa`  
**Status:** Documentation draft created; awaiting Boss review. Not merged, not deployed, and no application code changed.

## Scope

Created `docs/AGENT-GOVERNANCE.md` to consolidate the governance decisions confirmed by Boss:
- Boss and CEO authority boundaries.
- Six existing Agent roles and team collaboration.
- Shared/core and specialist skills.
- Permission classes and sensitive-action approval gates.
- Five-task Boss queue, task lifecycle and handoffs.
- Self-check, independent Quality Control, error severity and dispute resolution.
- Private/shared/restricted memory, task records and audit views.
- Role-specific KPI and scoped autonomy.
- OpenAI, Gemini and Claude provider-neutral gateway direction.
- PC2 tool execution, failure recovery and acceptance criteria.

## Important reconciliation

The existing `docs/AI-RUNTIME-ARCHITECTURE.md` contains an earlier “No paid API fallback” decision for the SIWC/ChatGPT-plan runtime. Boss later selected OpenAI, Gemini and Claude APIs as the intended provider set. The new governance draft records this as a later provider-strategy decision, while keeping SIWC as a separate path subject to its own eligibility and licensing gates. The runtime/security architecture documents still need a focused reconciliation before implementation.

## Verification and boundaries

- Read the current `docs/PROJECT-HANDOFF.md`, `docs/AI-RUNTIME-ARCHITECTURE.md`, and current `src/App.tsx` on the base branch.
- Live `main` HEAD at branch creation: `d12a8ce2bb8d53661fb4d43a9c90346450ed2d1e`.
- The six Agent labels in `src/App.tsx` are Research & Intelligence, Planner & Content, Production Studio, Client Desk, Quality Control and Channel Operator.
- No React, CSS, Rust, Tauri, 3D scene, runtime, credential, Supabase or production changes were made.
- No build or CI was run because this milestone changes documentation only.
- The document explicitly distinguishes intended behaviour from currently implemented/verified behaviour.
- Fixed autonomy-level count was intentionally not invented; autonomy is defined through scoped permissions and demonstrated reliability.

## Next action

Review `docs/AGENT-GOVERNANCE.md` with Boss. If approved, reconcile the provider decision and governance contract into the existing runtime/security architecture, then implement the Agent registry and permission policy as a focused feature branch. Do not merge or deploy without review and required validation.
