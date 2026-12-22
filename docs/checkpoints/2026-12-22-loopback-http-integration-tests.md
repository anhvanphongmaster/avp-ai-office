# Checkpoint — Loopback HTTP integration tests

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Exact code HEAD: `e5b9d3a4a754b664a6359b33232a976194b9da1a`
- Draft validation PR #12 remains open and unmerged.
- Windows CI run #207: `51113392386`, job `157839440152`: SUCCESS.
- Verified on this exact SHA: frontend dependency install, frontend build, Rust setup, `cargo fmt --check`, Windows Rust tests.
- No merge, deployment, Tailscale Serve configuration, or public exposure.

## Implemented and verified
- Added a Windows-compatible loopback HTTP integration harness that starts the production bridge handler on an ephemeral `127.0.0.1` TCP listener and sends actual HTTP requests.
- The end-to-end test covers:
  - allowed Host + Origin + Tailscale identity health request returns 200;
  - wrong pinned Host is rejected with 400;
  - hostile Origin is rejected with 403;
  - pairing exchange creates a pending request (202);
  - Desktop-side approval is required before token delivery;
  - pair poll returns the approved token;
  - token is not accepted before client acknowledgement;
  - pair acknowledgement succeeds and is idempotent.
- Windows test suite: 40 passed, 0 failed.
- Frontend build and Rust formatting passed on the same SHA.

## Warnings and limits
- Rust emits dead-code warnings for session validation and per-session revocation methods; authenticated HTTP session endpoints are not yet wired.
- This does not prove the app has been installed or run on PC2.
- No real PC2 Host pin or Tailscale Serve configuration has been supplied/verified.
- No authenticated session introspection/revoke HTTP endpoints, authenticated state/task snapshot, or remote task mutation routes.
- No local/Normal runtime executor is implemented yet. The current UI's LOCAL mode only creates a queued task and explicitly says it needs a Local runtime connection.
- Codex app-server process launch exists in Desktop code, but no live PC2 handshake has been performed in this session.
- No shared Web/Desktop runtime state through the bridge has been manually verified.
- No Supabase authoritative queue, single-writer lease/fencing, replication, or PC1 failover.

## Next
1. Define and implement the Local/Normal runtime adapter and lifecycle, separate from Codex app-server.
2. Add authenticated HTTP session introspection/revocation and read-only state/task snapshot before enabling Web control.
3. Validate both runtime adapters on PC2 Desktop with actual process/health/execute/result checks.
4. Configure exact Tailscale Host pin and Tailscale Serve manually with Funnel disabled.
5. Only then enable paired Web control through the Desktop-authoritative scheduler. Do not expose Codex app-server over the network.

## Rollback
- Previous validated bridge hardening checkpoint: `docs/checkpoints/2026-12-22-loopback-bridge-hardening-phase2.md`
- Current code SHA: `e5b9d3a4a754b664a6359b33232a976194b9da1a`
- CI: https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51113392386
