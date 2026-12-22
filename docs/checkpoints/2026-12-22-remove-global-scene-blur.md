# Checkpoint — Remove global scene blur veil

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `main`
- Code commit: `bba5be478925ed07f41729af1d055c52fc01cbc1`
- Root cause: `src/styles.css` contained `.office-app:has(.detail-panel)::before`, a fixed full-screen pseudo-element with `background: rgba(2,9,15,.68)` and `backdrop-filter: blur(8px)`. This globally dimmed and blurred the office whenever a detail panel existed, independently of the menu button CSS.
- Fix: removed that full-screen veil rule. Detail panels retain their own local panel backgrounds/contrast; the office scene behind them remains visible and unblurred.
- Existing menu toggle `backdrop-filter:none` and canvas filter/opacity guards remain.
- No scene geometry, camera, agent position/scale, or office layout changes in this fix.
- Pages deploy is triggered by this push to main; verify exact-SHA Actions run before claiming production update.
- Manual iPhone Safari verification remains necessary after deployment.
- Rollback: revert code commit `bba5be478925ed07f41729af1d055c52fc01cbc1`.
