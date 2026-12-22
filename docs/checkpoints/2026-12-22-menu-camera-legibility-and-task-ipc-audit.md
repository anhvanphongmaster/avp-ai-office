# Checkpoint — Menu camera legibility and task IPC narrowing

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/desktop-task-service-phase2`
- Verified branch HEAD at checkpoint creation: `08b9dc059044eb05e1891afba229774a398b25d7`
- UI correction: reduced the menu-mode camera pullback in `src/office/OfficeScene.tsx` from `[40, 43, 47]` to `[25, 26, 29]`. Menu mode still moves the view back modestly to expose the admin rail, but no longer doubles the camera distance and makes the office look miniature. No room geometry, agent transforms, lighting, or base/default camera position changed.
- Screenshot audit: no full-screen CSS `filter: blur()` or backdrop blur was found on the office canvas/root. Existing backdrop filters are confined to individual glass panels. The major scene-scale issue was the `CameraRig` compact-mode destination.
- Task-service hardening already present on this branch: full-snapshot save IPC removed; per-task create/update commands and renderer migration present; latest commits additionally narrow update payloads. This checkpoint does not claim that native scheduler, real pause/checkpoint execution, dependency-aware orchestration, remote pairing, or Web-to-Desktop Codex dispatch are complete.
- Git history explanation: writes through the GitHub Contents API create a commit per file operation. The branch currently contains many small sequential commits rather than one grouped commit. It is also diverged from `main`; compare showed 69 commits ahead and 22 behind at the time of audit. Do not merge this branch directly without reconciling/rebasing against current `main` and reviewing the resulting diff.
- CI: several earlier Windows runs failed at the Rust formatting step, so Windows task-store tests were skipped. Runs `51057800693`, `51057819188`, and `51057820822` were in progress during audit; verify the final run against the exact HEAD before claiming pass.
- No production deployment. No Pages workflow or `main` branch changed. 3D geometry and agent positions remain untouched.
- Next: wait for CI on latest HEAD; if pass, perform visual verification on iPhone Safari with menu both open and closed. Then prepare a reviewed PR after reconciling branch divergence.
- Rollback for this visual change: restore `src/office/OfficeScene.tsx` compact destination to `[40, 43, 47]` (code commit before camera adjustment: `47cd51f6b332e0d1592bbf0af8518e250c29b081`).
