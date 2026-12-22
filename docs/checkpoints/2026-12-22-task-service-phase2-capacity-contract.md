# Checkpoint — Desktop Task Service Phase 2 contract revised

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/desktop-task-service-phase2`
- Branch HEAD at checkpoint: `c8443ddd8ae7f20d47ae69d1d4faa80efefafdc9`
- Base lineage: `feature/desktop-task-store-phase1` at `30d0208f973a54f54dd624109c865ad9fae72d68`; this branch has not been merged to main.
- Scope: documentation/design only. No Rust, React, network listener, pairing, or production code changed.
- Updated: `docs/DESKTOP-TASK-SERVICE-PHASE2-CONTRACT.md`, `docs/MOBILE-DESKTOP-BRIDGE-CONTRACT.md`, `docs/AI-RUNTIME-ARCHITECTURE.md`, `docs/SECURITY-REVIEW-2026-12-22.md`.
- Capacity is now explicitly split: Normal admission 5; Codex admission 3; total theoretical admitted active tasks 8. This does not mean eight simultaneous executions.
- Current runtime limits remain Normal 0 (unavailable) and Codex 1 (serialized app-server turn).
- Tasks beyond admission capacity belong in a bounded `waiting_capacity` list; they are not admitted/running and cannot silently auto-start.
- Scheduler contract includes one global priority task, checkpoint-and-park (not assumed process freeze), dependency-aware parallel subtasks, per-agent execution locks, durable/idempotent handoffs and measured ETA ranges/confidence.
- Web Codex direction: typed remote task intents through paired/authenticated Desktop bridge; Codex process/credentials/app-server remain private on Desktop. Bridge and pairing are not implemented.
- Phase 1 code still has a single five-active-task snapshot validator and renderer full-snapshot save command. This branch has not yet implemented Phase 2; code must be migrated before these revised limits are authoritative.
- CI: no new CI run for this documentation-only branch update. The predecessor Phase 1 code commit `219c18a5f59efb8e360222d11b389e5eff63a61a` passed Windows CI in run `51030576415`; that result does not validate Phase 2 code.
- No deployment. Production remains unchanged.
- Next: implement native Phase 2 task service on this branch; replace renderer arbitrary snapshot writes with narrow native commands; enforce pool admission and runtime slots atomically; add orchestration state and tests. Only after service tests/security review should pairing and remote bridge implementation begin.
- Rollback: predecessor branch `feature/desktop-task-store-phase1` at `30d0208f973a54f54dd624109c865ad9fae72d68`; production baseline remains `main` `295db636b717a45a99e3212aed110c97198e0b8f`.
