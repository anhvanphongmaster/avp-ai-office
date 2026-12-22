# Checkpoint — Consent-based two-PC failover decision

## Metadata
- Date: 2026-12-22
- Branch: feature/two-pc-shared-load
- Baseline HEAD before this checkpoint: 23e4b18380d0cae1cdeaba5f2d01f6208e382a05
- Scope: architecture and handoff documentation only.
- Application code, UI, 3D scene, machine configuration and production deployment: unchanged.

## User-confirmed decision
- Tuấn / PC 2 remains the normal primary AVP + Codex machine.
- Doãn / PC 1 becomes a standby/failover machine, not a simultaneously active worker.
- If Tuấn is verified unavailable, AVP must ask the user whether to switch to Doãn or stop because neither machine is available.
- Doãn may take over only after explicit user approval and successful readiness checks.
- No automatic failover and no automatic failback.

## Required safety design
- One logical global task queue and exactly one active writer/coordinator.
- Use an exclusive lease plus monotonically increasing fencing epoch/token to reject stale writes from a recovered primary.
- A missed heartbeat alone is insufficient; use grace period and multiple health checks to distinguish transient network loss from machine/service failure.
- Reconcile durable task state before takeover. Mark uncertain in-flight work interrupted/needs_review; never automatically replay uncertain non-idempotent work.
- If Doãn lacks a ready AVP/Codex runtime, do not offer takeover; pause instead.
- When Tuấn returns, perform controlled handback; never silently fail back.

## Machine constraints
- Tuấn: Lenovo i5-8365U, 16 GB RAM, Windows 10.
- Doãn: ASUS i5-3210M, 8 GB RAM, Windows 10.
- Doãn's AVP/Codex installation and readiness are unverified. Its lower resource envelope must be considered; do not assume equal concurrency.

## Files changed
- Architecture topology document rewritten to document primary/standby failover.
- Naming convention updated to primary_pc / standby_pc.
- PROJECT-HANDOFF updated to reflect the approved decision and implementation order.

## Verification
- Live repository handoff, latest checkpoint, topology document, naming convention and branch HEAD were read before changes.
- Latest branch HEAD before documentation changes: 23e4b18380d0cae1cdeaba5f2d01f6208e382a05.
- Task Store validation run 51077266519 completed FAILURE: frontend build passed; Rust formatting failed at two remaining formatting diffs in src-tauri/src/task_store.rs; Windows Rust tests were skipped.
- No application code changes, no merge, no deployment, no physical two-PC test.

## Next steps
1. Finish exact rustfmt corrections and obtain green frontend build, rustfmt and Windows Rust tests on the isolated Task Store fix branch.
2. Implement field-specific task intents, runtime-authoritative transitions, cancellation and recovery.
3. Design durable task-state replication, exclusive coordinator lease and fencing.
4. Implement health detection and consent prompt; only then enable Doãn standby runtime.
5. Test outage, network partition, stale-primary recovery, duplicate prevention and controlled handback on physical machines.

## Rollback
Revert the two topology documentation changes and this checkpoint/handoff update on feature/two-pc-shared-load. No production refs or application code are affected.
