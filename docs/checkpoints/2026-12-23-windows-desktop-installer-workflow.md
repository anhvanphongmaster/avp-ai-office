# Checkpoint — Windows Desktop installer workflow

- Date: 2026-12-23 (Asia/Ho_Chi_Minh).
- Branch: `feature/paired-runtime-heartbeat`.
- Workflow commit: `5d6d80b578ba8465781de3167d10bcad3f9bd965`.
- Added `.github/workflows/avp-desktop-installer.yml`.
- Builds the Tauri v2 Windows NSIS `.exe` and MSI `.msi` bundles using the repository's existing `src-tauri/tauri.conf.json` bundle targets (`nsis`, `msi`), then uploads both as GitHub Actions artifact `avp-ai-office-windows-installers` for 14 days.
- Trigger: manual workflow_dispatch and pushes to `feature/paired-runtime-heartbeat` affecting desktop/frontend build inputs or this workflow.
- Validation at checkpoint creation: workflow file committed; no workflow run/artifact had yet been returned by GitHub API. Do NOT claim installer built or available until run conclusion is success and artifact contents are verified.
- No PR merge, Pages deployment, or physical two-PC pairing validation is implied.
- Rollback: revert `5d6d80b578ba8465781de3167d10bcad3f9bd965`.
