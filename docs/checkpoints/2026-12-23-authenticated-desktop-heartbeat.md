# Checkpoint — authenticated paired Desktop heartbeat endpoint

- Date: 2026-12-23 (Asia/Ho_Chi_Minh).
- Branch: `feature/paired-runtime-heartbeat`.
- Base: main `a8d4f8794447c99b8178bba9f6333511ea01f574`.
- Implementation commit: `9cb3112df9e531fda114fae7a3b015b03652f955`.
- Change: added `GET /api/v1/heartbeat` to the loopback bridge. It requires a Bearer session token issued by the existing explicit pairing flow and validates the token against `RemoteAccessManager`; invalid, expired, or revoked sessions fail closed with 401.
- Response identifies the paired client and confirms authenticated bridge protocol v1. Existing `/api/v1/health` remains unauthenticated as a transport diagnostic only.
- Scope deliberately limited: this endpoint is a heartbeat primitive, not yet a two-PC cluster connection, web-side coordinator, remote Codex dispatch, shared task store, leases, or failover. Web still cannot execute Codex remotely until those layers are implemented.
- Validation: pending PR CI. No physical two-PC/Tailscale test performed.
- Next: add tests for heartbeat authentication and implement a Web coordinator that probes both pinned Desktop Tailscale Serve endpoints in one action, then dispatches CODEX tasks to Tuấn PC2 with explicit Doãn PC1 failover approval.
- Rollback: revert implementation commit `9cb3112df9e531fda114fae7a3b015b03652f955`.
