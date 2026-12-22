# Desktop Windows installer workflow added — 2026-12-23

- Main commit adding workflow: `fbbd0ec257cd2b8973bd1199f307748abfbce331`.
- Added `.github/workflows/desktop-windows-installer.yml`.
- Manual workflow dispatch accepts a release tag and draft toggle; builds Windows NSIS EXE and MSI via Tauri Action and publishes a prerelease (draft by default).
- Uses the merged desktop-specific relative asset build command from PR #18.
- This change adds the release pipeline only. No Preview 3 release has been built or published yet.
- Validation still required: run the workflow on main, verify successful build and both installer assets/checksums, then smoke-test on Doãn PC and Tuấn PC. CI/build success is not physical-machine validation.
- Previous app merge: `c207ba2dfaf3ec7e54deb9b87e2b5fa78323a895`; PR #18 exact-head CI passed and Pages deployment run `51138026869` succeeded.
- Rollback: revert `fbbd0ec257cd2b8973bd1199f307748abfbce331`.
- Next: dispatch workflow with tag `desktop-preview-3`, keep draft enabled until asset verification.
