# Checkpoint — 2026-12-23 Desktop installer draft-input fix

- Branch: `main`
- Fix commit: `0c3b1f9be1e8a461785f50933620537023dcc757`
- Workflow: `.github/workflows/desktop-windows-installer.yml`
- Failure diagnosed from run `51138509757`: `tauri-apps/tauri-action` rejected `releaseDraft` because the push-triggered run has no `inputs.draft` value (null), which is not a YAML boolean.
- Fix: `releaseDraft: ${{ inputs.draft != false }}` makes push runs draft by default while preserving an explicit false choice for manual dispatch.
- Validation: fix committed; a new push-triggered run is expected. Build and release are NOT yet verified.
- Known limitations: no installer assets verified; no physical Doãn PC / Tuấn PC tests; runtime pairing and task dispatch remain unverified.
- Next step: inspect the new Actions run, fix any subsequent build/release errors, verify EXE/MSI assets before sharing.
- Rollback: revert commit `0c3b1f9be1e8a461785f50933620537023dcc757`.
