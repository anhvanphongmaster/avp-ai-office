# Checkpoint — Boss Core in-place capacity UI

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/boss-core-capacity-ui`
- Base: `main` at `d8b6d1362637e87fa216165eebb3a31885d4face`
- Latest feature commit: `10e0f5ab1895feaf66c19109f2992050410f1027`
- Files changed in the final implementation commit:
  - `src/App.tsx`
  - `src/styles.css`
- Scope: modify the existing Boss Core console inside the current detail panel. No new full-screen Boss UI, no modal overlay, no 3D scene/camera/agent geometry changes.
- Existing Boss console structure and identity panel are retained.
- Composer now shows independent Normal (5) and Codex (3) pool counters and compact capacity bars.
- Clicking the existing task-start action expands an inline runtime chooser inside the existing composer. It does not create a separate screen or overlay.
- Normal remains blocked because no approved Normal runtime is integrated.
- Codex remains Desktop/Tauri only. Web cannot directly execute Codex.
- Current Codex execution path remains single-turn/serialized; the UI can show a three-task Codex pool limit, but this does not mean three Codex executions run concurrently.
- Capacity checks in this UI remain renderer/local task-state checks. They are not yet enforced by the Desktop-owned authoritative Task Service; do not expose remote task mutation or claim durable/native enforcement.
- Existing queue remains React/localStorage-backed on main; Phase 2 native service contract is not implemented.
- Existing priority/checkpoint behavior remains limited: writing an orchestration checkpoint does not prove the underlying runtime was safely paused.
- CI: no workflow run exists for this feature commit. The repository's current Pages workflow triggers on pushes to `main`, not this feature branch. Build, desktop runtime and manual mobile verification are not claimed.
- Deployment: not deployed; `main` and production are unchanged.
- Superseded experiment: earlier commits on this feature branch briefly contained a standalone modal/overlay attempt. The current `src/App.tsx` and `src/styles.css` have been restored to the main baseline and then updated with the in-place implementation; current files contain no Boss modal overlay.
- Rollback reference: `main` baseline `d8b6d1362637e87fa216165eebb3a31885d4face`.
- Next:
  1. Run frontend TypeScript/Vite build on this branch.
  2. Review mobile panel overflow and inline chooser in the existing Boss Core.
  3. Move capacity/state enforcement to Desktop Task Service before treating 5+3 as authoritative.
  4. Keep this branch separate; do not merge/deploy until build and review pass.
