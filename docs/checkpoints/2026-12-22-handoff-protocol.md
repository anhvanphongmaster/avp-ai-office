# Checkpoint — Handoff protocol

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Scope: establish durable cross-chat project memory and audit procedure.
- Branch: main
- Production code changed: no.
- Production web behavior changed: no.
- Added: `docs/checkpoints/CHECKPOINT-TEMPLATE.md` and `docs/PROJECT-HANDOFF.md`.
- Verified current feature branch: `feature/desktop-task-store-phase1`, HEAD `c3c2b260bd1b7e91cb203db1dd857b186361efd0`.
- CI run: https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51030138642
- CI result: frontend build passed; Rust formatting failed; Rust tests skipped. Phase 1 is not validated and must not be merged.
- Next action: inspect exact rustfmt failure, fix on feature branch, rerun CI, then checkpoint.
- Rollback: this checkpoint changes documentation only; production baseline remains `991d8ddb701151586502343243403b65f9232a3a`.
- Rule: future milestones create a new checkpoint file; never overwrite historical checkpoints.
