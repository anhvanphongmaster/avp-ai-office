# Checkpoint — Menu toggle no-blur and sharper office render

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/desktop-task-service-phase2`
- Code HEAD before docs: `03e1db38adf069a38a04436161237f6d334c1344`
- User requirement: both Menu closed and Menu open states must keep the office behind the toggle button clear; the toggle itself must not blur the background.
- `src/styles.css`: removed backdrop blur from `.office-menu-button` in both states; added explicit `filter:none`, `-webkit-filter:none`, and full opacity guards on `.office-app` and its canvas. No global dim/blur overlay was found in the audited stylesheet; other `backdrop-filter` uses are local glass panels.
- `src/office/OfficeScene.tsx`: raised Canvas DPR from `[0.72, 1.08]` to `[1, 1.35]` and enabled antialiasing to improve 3D scene edge clarity on mobile and desktop. This increases GPU load; verify mobile thermals/frame rate.
- `src/App.tsx`: corrected Normal pool count to use the actual `local` mode only. This fixes the TypeScript TS2367 build failure seen in CI run `51058528910` (`task.mode === 'normal'` was impossible for the narrowed `simulation | codex` type at that expression).
- No changes to 3D geometry, agent positions/scales, room layout, or base camera. Existing compact camera pullback remains.
- CI for code HEAD: run `51058885593` was in progress at checkpoint time. Earlier sibling runs were triggered for individual file commits; final exact-HEAD result must be checked before merge/deploy.
- No production deployment. Branch remains diverged from main; no merge attempted.
- Next: verify exact-HEAD CI; test both menu states on iPhone Safari for sharpness and GPU performance; only then reconcile branch and deploy via reviewed main merge.
- Rollback: revert code commits `512ffc479060dd4969eff36798b35329827dcc46`, `bef6d0279e0d29c059b463732231b85c10ebf021`, and `03e1db38adf069a38a04436161237f6d334c1344` (or restore the three files from parent `3ad8e44689e25de660f6851429ad979ec5814f2a`).
