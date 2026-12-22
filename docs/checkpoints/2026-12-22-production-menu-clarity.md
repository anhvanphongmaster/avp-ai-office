# Checkpoint — Production menu clarity correction

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `main`
- Code HEAD before documentation commits: `2d702569abdf6bf554b8b1b9b49e544b6ba380c0`
- Applied directly to `main` (not the divergent task-service feature branch) so the GitHub Pages production workflow is triggered.
- `src/styles.css`: removed backdrop blur from `.office-menu-button` and `.office-menu-button.menu-open`; added explicit no-filter/full-opacity guards for `.office-app` and canvas. Other glass panels retain their own localized blur.
- `src/office/OfficeScene.tsx`: compact/menu camera pullback changed from `[40,43,47]` to `[25,26,29]`; canvas DPR changed from `[0.72,1.08]` to `[1,1.2]` and antialias enabled. The DPR cap is intentionally lower than 1.35 to reduce mobile GPU/thermal risk.
- No changes to room geometry, agent transforms, scene layout, or default camera.
- Deployment workflow: `.github/workflows/deploy-pages.yml` triggers on every push to `main`; exact-HEAD Actions run had not appeared at checkpoint creation and must be verified.
- Manual iPhone Safari verification remains outstanding; successful Actions deployment is not equivalent to visual QA on the device.
- Rollback: revert code commits `d4b8b7aaa22a67d639c86220dad262f86861f4a1` and `2d702569abdf6bf554b8b1b9b49e544b6ba380c0`.
- Next: verify GitHub Pages build + deploy jobs for final main SHA and confirm the deployed URL; then request user visual confirmation.
