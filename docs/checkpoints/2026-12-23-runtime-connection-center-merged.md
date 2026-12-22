# Checkpoint — Runtime Connection Center UI merged to main

- Date: 2026-12-23 (Asia/Ho_Chi_Minh).
- Branch: `main`.
- PR: #16 — https://github.com/anhvanphongmaster/avp-ai-office/pull/16.
- Validated PR head: `868dd9b3a5687b7ed379ea6a6de895823da305db`.
- Squash merge commit: `7705bbfbdb37f475544b36aa605f42514cf8627d`.
- Merge verified from GitHub PR state: closed, merged=true.
- Exact-head CI: Windows Desktop run `51123976089` SUCCESS; Boss Core UI/frontend build run `51123976002` SUCCESS.
- UI: Settings content replaced by Runtime Connection Center; NORMAL Doãn PC1 primary / Tuấn PC2 contingency; CODEX Tuấn PC2 primary / Doãn PC1 contingency; confirmation dialog; machine identity/status; Desktop pairing code and explicit approval controls.
- Preserved existing Boss task flow and 3D office scene.
- Important limitations: no authenticated cross-PC heartbeat/readiness; no remote task dispatch; no distributed lease/fencing; no physical two-PC/Tailscale validation. NORMAL remains blocked pending supported signed-in ChatGPT adapter. CODEX action opens only a local Desktop session and does not prove peer-PC connectivity. No automatic failover.
- Deployment status: merge to main verified; GitHub Pages deployment must be separately checked. Do not claim production web updated until Pages build/deploy workflow succeeds.
- Rollback: revert merge commit `7705bbfbdb37f475544b36aa605f42514cf8627d`; pre-merge main base was `d752b5e3e9b7a7c9f0c2c2ca70071558ffeb5823`.
- Next: verify GitHub Pages deployment run for main push; then hard-refresh production URL and visually verify Runtime Connection Center.
