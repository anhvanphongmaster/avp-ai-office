# Initial Windows installer build triggered by main push — 2026-12-23

- Workflow commit: `a1f9b2f02adac22a17d17eb3abff779d54962e4c`.
- Workflow now runs on push to main when its own workflow file changes, as well as manual dispatch.
- Default release tag is `desktop-preview-3`; draft prerelease remains enabled.
- Build result has not yet been verified. Check Actions run for this commit and verify both EXE/MSI assets before sharing.
- No physical smoke test on Doãn PC or Tuấn PC has occurred.
- Rollback: revert `a1f9b2f02adac22a17d17eb3abff779d54962e4c`.
