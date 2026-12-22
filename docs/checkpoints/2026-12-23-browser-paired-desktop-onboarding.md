# Checkpoint — browser-guided paired Desktop onboarding

- Date: 2026-12-23 (Asia/Ho_Chi_Minh).
- Branch: `feature/paired-runtime-heartbeat`.
- Base: PR #17 currently targets main from base SHA `a8d4f8794447c99b8178bba9f6333511ea01f574`.
- Latest implementation commits:
  - `bc8a962b0ca66ff2a0db3684b4cb63c28bdb2b97`: add `RuntimePairingPanel`, which submits a one-time code to `POST /api/v1/pair/exchange`, polls `/api/v1/pair/poll`, and acknowledges the approved token at `/api/v1/pair/ack`.
  - `982626ab2a2aee50512298b77132b0e67ebf48c1`: integrate separate Tuấn PC2 and Doãn PC1 pairing panels in Runtime Connection Center; tokens remain in sessionStorage and are used for authenticated dual heartbeat.
  - `acfb6674ef4667faab7f65889b9a81bb62829604`: add Windows/Tailscale Serve installation and pairing guide at `docs/REMOTE-DESKTOP-PAIRING-WINDOWS.md`.
- Existing Desktop approval flow remains authoritative: Desktop creates one-time code, browser submits request, Desktop polls pending request, user approves locally, browser receives and acknowledges session.
- Security contract preserved: bridge remains loopback-only; requests require approved Tailscale Serve identity, exact pinned Host, and the production GitHub Pages Origin. No Funnel, public port forwarding, raw Codex app-server exposure, or manual token entry.
- Current validation: PR #17 remains open. At checkpoint, GitHub reported `mergeable=false`; no workflow runs were returned for latest head `acfb6674ef4667faab7f65889b9a81bb62829604`. Therefore build/CI is NOT verified, and this work is NOT merged or deployed.
- No physical two-PC/Tailscale pairing test has been performed.
- Scope limitation: this milestone implements guided device pairing + heartbeat only. It does not implement remote task API, Web-to-Codex task dispatch, shared leases/fencing, or real failover. Do not enable remote Web task submission.
- Setup guide explains per-PC `tailscale serve --bg 39741`, `AVP_TAILSCALE_SERVE_HOST` host pinning, Desktop restart, per-PC one-time pairing and explicit local approval.
- Next: reconcile PR #17 with current main (its base is behind the latest Runtime Connection Center merge), run frontend + Windows/Rust CI on the exact reconciled head, then test each physical Desktop. Only after that, implement authenticated Desktop-owned task submission and serialized Codex dispatch.
- Rollback: revert commits `bc8a962b0ca66ff2a0db3684b4cb63c28bdb2b97`, `982626ab2a2aee50512298b77132b0e67ebf48c1`, and `acfb6674ef4667faab7f65889b9a81bb62829604`; earlier PR #17 heartbeat commits remain independently revertible.
