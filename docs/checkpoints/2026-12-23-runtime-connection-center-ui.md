# Checkpoint — Runtime Connection Center UI

- Date: 2026-12-23 (Asia/Ho_Chi_Minh).
- Branch: `feature/runtime-connection-center-main`.
- Base: production `main` after PR #15 merge (`bcedbbbac0d4c5785c0683536ed4976bb1a2e69d`).
- Implementation commits: App `ee24816296222c2eb19d5399cce2dedea184088c`; styles `acf919731384c46d4d3450f7ba7d2976327da437`.
- Scope: replace the generic Settings body with Runtime Connection Center only; show NORMAL lane (Doãn PC1 primary, Tuấn PC2 contingency), CODEX lane (Tuấn PC2 primary, Doãn PC1 contingency), both machine identities, confirmation modal before connect, and Desktop pairing-code/approval controls.
- Preserved existing Boss flow, task queue, App layout, styles outside appended component styles, OfficeScene, camera, and agent positions.
- Safety: machine status remains unverified until real heartbeat exists. NORMAL action remains fail-closed because signed-in ChatGPT adapter is not implemented. CODEX confirmation only opens the local Codex session on the current Desktop; it does not prove peer-PC connectivity. Pairing approval is explicit; no automatic failover.
- Validation: exact branch commits inspected. No workflow run was returned for push event; PR validation is required before merge.
- Known limitations: no authenticated cross-PC heartbeat/status UI, no remote task dispatch, no distributed lease/fencing, and no physical two-PC/Tailscale validation.
- Rollback: revert commits `acf919731384c46d4d3450f7ba7d2976327da437` and `ee24816296222c2eb19d5399cce2dedea184088c` or close the PR without merging.
- Next: run Windows Desktop CI and frontend build on the exact PR head; fix any failures before merge.
