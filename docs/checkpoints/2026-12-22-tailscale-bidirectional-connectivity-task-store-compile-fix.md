# Checkpoint — Tailscale bidirectional connectivity and Task Store compile fix

## Metadata
- Date: 2026-12-22
- Documentation branch: `feature/two-pc-shared-load`
- Code branch: `feature/task-service-rust-syntax-fix`
- Task Store code commit: `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a`
- Previous candidate: `fd276de7991ca68a172fad75ee711fac983e867b`
- Production deployment: None.

## User-confirmed physical network test
- User confirmed that Tuấn / PC 2 and Doãn / PC 1 can ping each other's Tailscale IP in both directions.
- This verifies bidirectional IP reachability over the tailnet as reported by the user.
- It does not yet verify AVP application authentication, Tailscale Serve, TLS endpoint reachability, bridge availability, heartbeat, task replication, or failover.

## Task Store CI diagnosis and code change
- Windows validation run `51081222797` on commit `fd276de7991ca68a172fad75ee711fac983e867b`:
  - Frontend build: PASS.
  - Rust formatting: PASS.
  - Windows Rust Task Store tests: FAIL at compile time.
- Exact compiler error: `E0277`, comparison between `serde_json::Value` and `&serde_json::Value` at `src-tauri/src/task_store.rs:532`.
- Corrected terminal-state equality expression from `*previous == &next` to `*previous == next`.
- New code commit: `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a`.
- CI lookup for the new commit returned no workflow runs at checkpoint time. Therefore the correction is not yet validated by CI.

## Security and architecture constraints retained
- Tuấn / PC 2 remains primary; Doãn / PC 1 remains consent-based standby.
- No automatic failover or failback; one authoritative queue/writer; lease and fencing required.
- Tailscale is transport only. No Funnel, public port forwarding, public RDP, arbitrary shell/filesystem API, or raw Codex app-server exposure.
- Do not implement remote task-control endpoints before Desktop-owned authentication, authorization, pairing, revocation, and task-state safety gates.

## Next steps
1. Trigger and pass Windows validation for commit `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a` (frontend build, rustfmt, Windows Rust tests).
2. Review and complete Task Store field-specific intents, runtime-authoritative transitions, cancellation, and recovery before bridge work.
3. Design a minimal authenticated machine-to-machine health protocol over the private tailnet; keep it read-only initially.
4. Add heartbeat/failure detection only after identity/authentication and stale-message protection are specified.
5. Implement lease/fencing and durable state reconciliation before any standby takeover.
6. Run physical disconnect/reconnect and duplicate-execution tests on both PCs.

## Rollback
- Revert commit `1cee4b7ba40ee8067f5b8acef9ece4b4b4f4260a` on `feature/task-service-rust-syntax-fix` if the equality change causes regression.
- No production refs, deployment, UI, or 3D office scene were changed.
