# Checkpoint — Global Web modal flow frontend build pass

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/global-dialog-flows-codex-web-audit`
- Verified code HEAD: `d231b22e2529532695888b7d53e4642ba40676c7`
- PR #6: `https://github.com/anhvanphongmaster/avp-ai-office/pull/6` (Draft, not merged)
- Audit report: `docs/audits/2026-12-22-full-web-dialog-and-codex-audit.md`
- Audit checkpoint: `docs/checkpoints/2026-12-22-full-web-dialog-codex-audit.md`
- Changed surfaces: selected office/Boss detail panel, Boss runtime chooser, Admin, Reports/Knowledge, workstation, task cancellation confirmation.
- Modal behavior implemented: centered responsive dialog, dimmed/blurred backdrop, outside-click dismissal, no visible close/back control on converted Admin and workstation dialogs. Outside-click on selected detail closes that detail and returns to the underlying office.
- 3D scene source was not modified; camera, geometry, agent placement/scale/movement remain unchanged by this PR.
- Frontend build: PASS. GitHub Actions run `51049056587`, job `157616229760`; dependency install and `npm run build` succeeded.
- Manual visual validation: not performed on physical iPhone/desktop browser. Build success is not visual QA.
- Codex Web direction: Web may request Codex only through paired/authenticated Desktop bridge that reports availability. Codex remains executing on Desktop; no raw app-server exposure.
- Critical limitation: authenticated bridge, pairing, task API, Desktop-owned shared task service and remote Codex dispatch are not implemented. Current Web Codex submission remains blocked. Do not claim Codex is usable from Web.
- Current Codex concurrency: one active turn. The 3-task pool cap does not mean three simultaneous executions.
- Normal runtime: still unavailable.
- Deployment: not deployed; main unchanged.
- Rollback: `main` base `c256274241bcbf90468287d440f2ea6f57d3d19f`.
- Next: perform browser visual QA for dialog layering/outside-click on phone and desktop; implement secure Desktop bridge/task authority before enabling Web Codex; then review and deploy.
