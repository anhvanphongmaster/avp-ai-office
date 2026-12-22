# Checkpoint — Full Web dialog flow audit and modal implementation

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/global-dialog-flows-codex-web-audit`
- Base: `main` at `c256274241bcbf90468287d440f2ea6f57d3d19f`
- PR: #6 — `https://github.com/anhvanphongmaster/avp-ai-office/pull/6` (Draft, not merged)
- Audit report: `docs/audits/2026-12-22-full-web-dialog-and-codex-audit.md`
- Scope: Boss mode chooser, Admin, Reports/Knowledge, workstation and task-cancel confirmation.
- Modal implementation commits are on the feature branch; see branch history.
- Modal behavior: centered layer, dimmed/blurred backdrop, outside-click dismissal, no visible close/return buttons on converted Admin/Workstation dialogs.
- Codex direction: Web may request Codex through a paired/authenticated Desktop bridge when Desktop advertises availability. This is a remote Desktop execution path, not browser-hosted Codex.
- Current limitation: bridge, pairing, authenticated task API and Desktop authoritative remote queue are not implemented. Web Codex must remain unavailable until these exist.
- Current Codex runtime remains local Tauri child-process app-server and one active turn; no three-way concurrency claim.
- CI: pending at checkpoint creation; see follow-up build checkpoint.
- Manual mobile/browser visual validation: not performed.
- Production: not deployed; `main` unchanged.
- Rollback: `c256274241bcbf90468287d440f2ea6f57d3d19f`.
