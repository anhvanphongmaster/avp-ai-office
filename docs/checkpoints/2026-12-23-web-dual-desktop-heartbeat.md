# Checkpoint — Web dual-Desktop heartbeat control

- Date: 2026-12-23.
- Branch: `feature/paired-runtime-heartbeat`.
- Base: main `a8d4f8794447c99b8178bba9f6333511ea01f574`.
- Latest implementation commit: `68416951946b40aed3293b9320289abf5ab68b22`.
- Added `src/runtimeCluster.ts`: parallel authenticated heartbeat probes to Tuấn PC2 and Doãn PC1 over HTTPS Tailscale Serve endpoints.
- Updated Runtime Connection Center in `src/App.tsx`: one confirmation action probes both machines together; endpoint and paired-session token fields are held in sessionStorage for the current browser session; displays per-machine result.
- The existing Desktop heartbeat endpoint validates session tokens and returns paired client identity.
- IMPORTANT LIMITATIONS: this is connection/heartbeat only. It does not dispatch remote Codex tasks, does not create/obtain pairing tokens from the browser, and does not provide a task API. The user must provision endpoint + valid paired session token for each Desktop before probing. Do not describe Web Codex execution as complete.
- Validation: Windows Desktop CI run `51127525740` in progress at checkpoint time. No successful build/CI or physical two-PC test claimed.
- Next: implement browser pairing exchange flow using existing bridge endpoints and explicit approval on both Desktop devices; then implement authenticated Desktop-owned task state/create/dispatch endpoints and Web task submission with idempotency.
- Rollback: revert commits `d076e9e40db2c82d5d40e2b5874449ce950866f5` and `68416951946b40aed3293b9320289abf5ab68b22` plus heartbeat commit `9cb3112df9e531fda114fae7a3b015b03652f955`.
