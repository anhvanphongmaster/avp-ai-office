# Checkpoint — Task Service audit for two-PC shared-load topology

## Metadata
- Date: 2026-12-22
- Branch: `feature/two-pc-shared-load`
- Audit document commit: `789477fa8321b721796bfab7b245c9b2ee65309a`
- Capacity reconciliation commit: `11decec97f79ee23781dc12c748885c7efd7f011`
- Handoff update commit: `66908e7cd06a20cba1db19efcc4447268ef0314a`
- Previous immutable checkpoint: `docs/checkpoints/2026-12-22-two-pc-shared-load.md`
- Deployment: None. Documentation only.
- CI for this branch: Not run / not verified.

## Scope
- Audited Phase 1 and Phase 2 Task Store/Task Service work against the selected topology: PC 2 primary runtime, PC 1 restricted support worker.
- Corrected the capacity wording to match the repository's latest confirmed Phase 2 contract.
- No application source code, frontend, Rust code, 3D scene, production deployment or runtime configuration changed.

## Verified findings
- Phase 1 native Task Store exists with append-only encrypted snapshots, DPAPI on Windows, validation, bounded history, legacy import and interrupted-task recovery.
- Phase 1 CI run `51030576415` passed on implementation commit `219c18a5f59efb8e360222d11b389e5eff63a61a`.
- Phase 2 removes full-snapshot `desktop_tasks_save` IPC and adds native `desktop_tasks_create` and `desktop_tasks_update`, while retaining load and one-time legacy import.
- Phase 2 `desktop_tasks_update` still accepts a complete individual task record. It is not yet a field-specific intent API or runtime-authoritative scheduler.
- Phase 2 implementation commit `a74c08c7c267e3520faa6aef05e82d6cac6bb575` failed Windows CI run `51057596816`: frontend build passed, Rust formatting failed, Windows Rust tests skipped.
- Later UI commits on the Phase 2 branch also failed Windows CI; latest observed run `51058885593` failed at Rust formatting. Do not merge Phase 2 based on this evidence.
- The Phase 2 contract confirms admission limits Normal=5 and Codex=3 (8 theoretical admitted tasks), with current execution concurrency Normal=0 and Codex=1. This is not eight simultaneous executions.
- Tasks beyond admission capacity are bounded `waiting_capacity` records and do not auto-start.
- No authenticated phone bridge, PC-to-PC worker bridge, pairing/session service, worker delegation or physical dual-PC tests exist.

## Files changed in this milestone
- Added `docs/audits/2026-12-22-desktop-task-service-shared-load-audit.md`.
- Updated `docs/architecture/TWO-PC-PRIMARY-COORDINATOR-SUPPORT-WORKER.md` to reconcile capacity pools.
- Updated `docs/PROJECT-HANDOFF.md` with audit findings and next actions.
- No old checkpoint was edited.

## Next implementation milestone
Repair and validate the existing Phase 2 native task-service foundation on an isolated task-service branch:
1. Reconcile only the Task Store Phase 1 base plus Phase 2 task-service commits; exclude unrelated menu/camera UI changes.
2. Fix Rust formatting and obtain passing Windows CI on the exact resulting implementation commit.
3. Replace complete-record update IPC with field-specific native intents.
4. Enforce runtime-authoritative claim/result transitions and safe cancellation/recovery.
5. Add parent/subtask/support-assignment model before implementing PC 1 delegation.

## Rollback
- Shared-load branch prior to this audit: `149cfb3f2fce9edda406ea052602dd4a489caf0b`.
- New architecture doc baseline: `b4bf6fb1d9fd996225cf58cebf4620c9d106ca0d`.
- No production branch or deployment touched.

## Known limitations / risks
- Phase 2 branch contains unrelated UI work and has a sequence of failing Windows CI runs; avoid wholesale branch merge.
- Task Store has not been verified against the user's actual Windows Desktop data migration/recovery.
- No physical PC 1/PC 2 load, thermal, network or backup/restore tests have been run.
- Normal runtime licensing/eligibility remains unresolved; no paid API fallback is authorized.
- Preserve the 3D office geometry, camera, agent positions/scales and movement.
