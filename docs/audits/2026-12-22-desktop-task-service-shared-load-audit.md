# Desktop Task Service Audit for Two-PC Shared Load

Date: 2026-12-22
Branch: `feature/two-pc-shared-load`
Scope: Read-only audit of the existing Phase 1 / Phase 2 task-service work against the approved PC 2 primary + PC 1 support topology.
No application source code changed in this audit.

## Refs inspected

- Shared-load branch at audit start: `149cfb3f2fce9edda406ea052602dd4a489caf0b`.
- Phase 2 branch: `feature/desktop-task-service-phase2`, HEAD `123988be9805481b2134f95736daf223b0653c8f`.
- Phase 2 implementation commit: `a74c08c7c267e3520faa6aef05e82d6cac6bb575`.
- Phase 1 branch: `feature/desktop-task-store-phase1`, HEAD `30d0208f973a54f54dd624109c865ad9fae72d68`.
- Phase 1 implementation commit: `219c18a5f59efb8e360222d11b389e5eff63a61a`.
- Phase 2 contract: `docs/DESKTOP-TASK-SERVICE-PHASE2-CONTRACT.md`.
- Phase 2 security review: `docs/SECURITY-REVIEW-2026-12-22.md`.
- Phase 2 implementation checkpoints: capacity contract, native per-task operations, and snapshot IPC removal.

## Confirmed Phase 1 / Phase 2 implementation facts

1. Phase 1 added a native Rust `DesktopTaskStore` using append-only versioned snapshots under Tauri app data, Windows DPAPI, schema/state validation, bounded snapshot retention, legacy import and startup recovery.
2. Phase 1 still had renderer-visible `desktop_tasks_save(tasks)` full-snapshot persistence. Phase 2 removed that command and the corresponding full-snapshot store method.
3. Current Phase 2 Rust IPC surface includes:
   - `desktop_tasks_load`
   - `desktop_tasks_create`
   - `desktop_tasks_update`
   - `desktop_tasks_import_legacy`
4. Current React Desktop integration creates individual records, updates individual records, then reloads the native store projection. Web remains a separate browser-local demo path.
5. Native create enforces separate admission pools and bounded `waiting_capacity` records. The tests include rejection of Normal admission #6, Codex admission #4, allowance of 5+3, and waiting-capacity behavior.
6. The Phase 2 update operation still accepts a complete individual task record rather than a field-specific intent. The implementation checkpoint explicitly identifies this as an intermediate contract.
7. The native store is not yet a complete scheduler/runtime service. The contract and security review still require authoritative runtime-result validation, safe cancellation semantics, startup recovery, dependency/handoff semantics, and service-owned dispatch.
8. Codex process integration remains local to Desktop. No phone-facing HTTP endpoint or PC-to-PC support-worker bridge is implemented.

## CI evidence

- Phase 1 Windows validation run `51030576415` on code commit `219c18a5f59efb8e360222d11b389e5eff63a61a`: SUCCESS (frontend build, Rust formatting, Windows Rust tests).
- Phase 2 Windows validation run `51057596816` on implementation commit `a74c08c7c267e3520faa6aef05e82d6cac6bb575`: FAILURE. Frontend dependency install and frontend build passed; Rust formatting failed; Windows Rust tests were skipped.
- Later menu/UI commits on the Phase 2 branch also have failed Windows validation runs; the latest observed run `51058885593` is on commit `03e1db38adf069a38a04436161237f6d334c1344` and fails at Rust formatting, so Windows tests are skipped.
- The Phase 2 branch's latest HEAD at audit is a documentation-only commit `123988be9805481b2134f95736daf223b0653c8f`; this does not turn the earlier failed implementation CI green.
- Do not claim Phase 2 CI passed or merge it on this evidence.

## Capacity contract reconciliation

The latest Phase 2 contract and security review explicitly record the user's confirmed target:
- Normal admission pool: 5.
- Codex admission pool: 3.
- Total theoretical admitted active tasks: 8, separated by immutable runtime mode.
- Current execution concurrency: Normal 0 (no approved Normal runtime); Codex 1 (existing app-server integration is serialized).
- Over-capacity tasks are held in a bounded `waiting_capacity` list and are not admitted or silently auto-started.

Therefore the earlier shared-load architecture phrase "global maximum of 5 active tasks" is incorrect for this repository's latest user-confirmed contract and is corrected by this audit. Do not collapse the two pools into one limit of 5 or claim eight simultaneous executions.

Support-worker child assignments on PC 1 are subordinate operations attached to an admitted parent task. They do not create additional user-visible task admissions or alter the Normal/Codex pool limits. Start PC 1 with one support job at a time as a conservative hardware rollout setting; this is separate from the parent-task admission policy.

## Fit to the selected two-PC topology

- The Phase 1/2 native task store can be the persistence foundation on PC 2, but its current code is not yet a completed scheduler and must not be exposed as a network API.
- PC 2 must own task creation, admission, priority, cancellation, runtime state, parent/child links and final results.
- PC 1 must not own or mirror a global task queue. It receives typed support assignments from PC 2 and returns bounded output metadata/results.
- The current `desktop_tasks_update` complete-record input is too broad to serve as a remote worker protocol or phone API.
- No arbitrary shell, arbitrary filesystem path, raw Codex app-server, or credentials are to cross the machine boundary.

## Required next implementation sequence

1. Reconcile Phase 2 code branch with the shared-load feature branch without merging its unrelated UI commits. First fix Rust formatting and obtain passing Windows CI for the exact task-service implementation commit.
2. Replace complete-record `desktop_tasks_update` with field-specific native intents and enforce legal state transitions in Rust.
3. Add native runtime ownership/claim and result-authority rules. React must not be able to assert a task completed without runtime evidence.
4. Implement confirmed cancellation and startup/runtime-loss recovery semantics; retain interrupted state and no automatic replay of uncertain non-idempotent work.
5. Add parent-task / subtask / support-assignment data model. Support assignments must have idempotency, expiry, workspace ID, operation class, resource limits, input/output manifests and bounded results.
6. Implement PC 1 worker only after steps 1–5 pass CI and security review.
7. Add remote phone/Web read-only bridge and later task mutations only after pairing, session lifecycle, origin checks, revocation and negative tests are implemented.
8. Test on actual PCs: Windows migration/recovery, PC 1 CPU/RAM/thermal/disk limits, network disconnect/reconnect, duplicate delivery, cancellation, revocation, backup/restore. No physical tests are claimed by this audit.

## Decision

This is an audit/plan checkpoint only. No application code, 3D scene, production deployment, task database, or runtime behavior was changed. The next safe code milestone is to make the existing PC 2 native task service precise and test-green before introducing PC 1 delegation or network exposure.
