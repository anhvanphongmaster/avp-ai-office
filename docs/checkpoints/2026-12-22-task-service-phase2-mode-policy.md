# Checkpoint — Phase 2 contract mode-policy clarification

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/desktop-task-service-phase2`
- Branch HEAD before checkpoint: `95cb0bff785a588d996cce8f042e5a4b32ceb67c`
- This is a documentation-only follow-up to `2026-12-22-task-service-phase2-capacity-contract.md`.
- Corrected the remaining stale architecture bullet that still said Web was Normal-only. The approved direction is now consistent: Web may submit a typed Codex task intent only through a paired/authenticated Desktop bridge when Desktop explicitly reports Codex available; the Codex process stays on Desktop.
- No bridge, pairing, runtime, task service or UI code is implemented by this change.
- Capacity contract remains Normal admission 5 / Codex admission 3; current execution limits Normal 0 / Codex 1.
- Phase 1 store code still has the old five-active-task validator and renderer snapshot-save command; Phase 2 native service is not implemented.
- CI: no code changed, no new CI run. Predecessor Phase 1 CI run `51030576415` remains the only applicable passing run for its own code commit.
- No deployment. Production unchanged.
- Next: implement native task service and split-pool validation, then replace React full-snapshot persistence. Do not begin remote mutation endpoints before the service and security tests pass.
- Rollback: `feature/desktop-task-store-phase1` at `30d0208f973a54f54dd624109c865ad9fae72d68`; production baseline `main` at `295db636b717a45a99e3212aed110c97198e0b8f`.
