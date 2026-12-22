# Checkpoint — Remove obsolete runtime state after UI simplification

- Date: 2026-12-23.
- Branch: `feature/web-normal-chatgpt-runtime`.
- Code commit: `76f1d153569cb6553d2ab4cba7fa89fe837a8521`.
- CI diagnosis: Windows workflow run `51147574266` failed in TypeScript build because eight state values remained declared after the old PC1/PC2 + CODEX settings panel was removed.
- Fix: removed only the now-unused state declarations for the obsolete confirmation, action-message and remote-pairing UI. No runtime behavior or remaining Codex code was changed.
- Previous frontend dependency installation passed; previous build failed only on TS6133 unused declarations. Exact new-head CI must pass before considering this fix validated.
- No production deployment, main change, OAuth integration, credentials, or Supabase changes.
- Rollback: revert `76f1d153569cb6553d2ab4cba7fa89fe837a8521`.
