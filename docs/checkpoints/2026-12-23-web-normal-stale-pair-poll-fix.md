# Checkpoint — Remove stale Desktop pairing poll from simplified settings

- Date: 2026-12-23.
- Branch: `feature/web-normal-chatgpt-runtime`.
- Previous code commit: `76f1d153569cb6553d2ab4cba7fa89fe837a8521`.
- Failed exact-head validation: Windows run `51148255744` and PR merge validation runs `51148300520` / `51148300535`.
- Confirmed TypeScript errors: `src/App.tsx(117,130)` cannot find `setRemotePendingPair`; `src/App.tsx(118,39)` cannot find `setRuntimeActionMessage`.
- Root cause: the obsolete Desktop remote-pairing polling effect remained after its state and settings UI were removed.
- Fix commit: `d39d25c53cfed237d91105ba5f117d3e315c5ee2`.
- Change: removed only that orphaned settings polling effect. It had no remaining state consumer; it did not implement or drive the Boss task queue. No 3D scene, task workflow, or production code changed.
- Validation: fresh exact-head Windows + frontend CI is required. No build success claimed yet.
- No merge, Pages deployment, OAuth client, credentials, or Supabase changes.
- Rollback: revert `d39d25c53cfed237d91105ba5f117d3e315c5ee2`.
