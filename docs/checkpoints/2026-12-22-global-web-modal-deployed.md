# Checkpoint — Global Web modal flows deployed

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `main`
- Main commit: `f4a805517fdeacbb8d0ee89cc34080b2bd3c0c61`
- Merged PR: #6 — `https://github.com/anhvanphongmaster/avp-ai-office/pull/6`
- GitHub Pages run: `51049359490` — SUCCESS (build + deploy).
- Production URL: `https://anhvanphongmaster.github.io/avp-ai-office/`
- Deployed surfaces: selected office/Boss detail panel, Boss runtime chooser, Admin, Reports/Knowledge, workstation, task cancellation confirmation.
- Modal behavior: centered responsive dialogs, dimmed/blurred backdrop, outside-click dismissal, nested flow returns to previous underlying screen; no visible close/back controls on converted Admin and workstation dialogs.
- No 3D scene source changed; geometry, camera, agent positions/scales and movement remain untouched by this PR.
- Build: PASS. TypeScript/Vite production build and Pages artifact upload succeeded.
- Manual physical-device visual QA: not performed. User should verify actual iPhone layout, scrolling, and outside-click interactions.
- Codex Web: architecture now allows Web task requests through a paired/authenticated Desktop bridge when the Desktop advertises Codex available. The bridge, pairing, task API, Desktop authoritative remote queue and remote dispatch are NOT implemented. Web Codex remains unavailable; no false execution is claimed.
- Codex current execution remains one active turn; Codex pool cap 3 is not three concurrent processes.
- Normal runtime remains unavailable.
- Rollback baseline: `c256274241bcbf90468287d440f2ea6f57d3d19f`.
- Next: implement and security-test the Desktop bridge + shared Task Service before enabling Web Codex submission.
