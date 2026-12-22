# Checkpoint — Native Task Intent API contract defined

## Metadata
- Date: 2026-12-22
- Code branch: `feature/task-service-rust-syntax-fix`
- Latest code-validation commit: `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a`
- Contract commit: `9ad296b688de617e96f05f098f33b7186b69f863`
- Documentation branch: `feature/two-pc-shared-load`
- Windows validation run #61: `51086324533`, SUCCESS.
- Production deployment: None.

## Verified state
- Frontend dependencies/build: PASS.
- Rust setup/formatting: PASS.
- Windows Desktop Task Store tests: PASS.
- PR #7 remains open and unmerged. It is an isolated syntax/validation PR; do not merge as a substitute for the next task-service milestone.

## Source audit
- `src-tauri/src/lib.rs` currently exposes `desktop_tasks_update(task: Value)` to the renderer.
- `DesktopTaskStore::update_task` replaces a complete record after validation. This is safer than whole-snapshot replacement but still lets renderer-provided JSON request status/progress/result changes.
- `src/App.tsx` calls this full-record update during startup recovery and persistence-diff handling. Startup recovery currently transforms `running` to `interrupted` in the renderer, which must move into native startup recovery.
- Existing Codex integration has one active turn and emits app-server events; future task completion must be correlated to the native task claim/turn, not accepted from renderer-supplied status.

## Contract added
- New design contract: `docs/DESKTOP-TASK-INTENT-API-CONTRACT.md`.
- Contract commit: `9ad296b688de617e96f05f098f33b7186b69f863` on `feature/task-service-rust-syntax-fix`.
- Renderer-facing API is narrowed to load/create/prioritize/cancel/retry intents.
- Claim/progress/complete/fail/cancel-confirm/restart-recovery are private native/runtime operations, not general renderer IPC.
- Running cancellation first becomes `cancel_requested`; it cannot be labelled cancelled until runtime stop confirmation.
- Startup recovery moves in-flight work to interrupted/review-required and never automatically replays.
- Idempotency keys, execution claims, turn correlation, stale-callback rejection and persist-before-ack are required.

## Next implementation steps
1. Refactor native Task Store to add intent-specific methods and tests.
2. Move startup recovery from React into native startup path.
3. Remove renderer-facing `desktop_tasks_update(task)` and replace App.tsx diff writes with typed intent calls plus authoritative refresh.
4. Correlate Codex turn lifecycle to a native execution claim; do not expose runtime result transitions as renderer IPC.
5. Run Windows CI and physical Desktop regression checks before considering the milestone complete.
6. Only after these are complete, design authenticated read-only machine health over Tailscale.

## Safety constraints
- No HTTP/TCP listener, Tailscale Serve, Funnel, public ingress, phone bridge or two-PC queue replication in this milestone.
- PC 2 remains primary; PC 1 remains consent-based standby only after verified outage and readiness checks.
- No automatic failover/failback; one global writer with lease/fencing remains mandatory.
- No web/3D scene/camera/agent movement changes; no production deployment or merge.

## Rollback
- Current tested base: `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a`.
- Contract-only change can be reverted independently via `9ad296b688de617e96f05f098f33b7186b69f863`.
- Future implementation changes must each have their own immutable checkpoint and CI evidence.
