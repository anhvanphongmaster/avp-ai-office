# Checkpoint — 2026-12-23 Preview 3 Windows installer build

- Branch: `main`; source commit: `0c3b1f9be1e8a461785f50933620537023dcc757`.
- Actions run `51138904462` (run #2): SUCCESS. All steps passed, including Tauri build and publish.
- Release: https://github.com/anhvanphongmaster/avp-ai-office/releases/tag/desktop-preview-3 . GitHub reports `draft=false`, `prerelease=true` (published prerelease, not Draft).
- Verified EXE: `AVP.AI.OFFICE_0.1.0_x64-setup.exe`, 3,537,287 bytes, SHA-256 `ded16d10de5cbfa365d3943c10400c5af6c59f8a1cd38c1a08f3fde54fc0827d`.
- Verified MSI: `AVP.AI.OFFICE_0.1.0_x64_en-US.msi`, 4,562,944 bytes, SHA-256 `3d659c637e0bf6d43269506ddc0052f51c93193f63ae3450e31c1d36c9c8f915`.
- The run produced both uploaded release assets. Build success is not proof of runtime correctness or two-PC operation.
- Important: despite intended Draft default, GitHub release metadata shows the release was published. Correct the workflow expression so push-triggered runs always create Draft releases, and verify manual-dispatch semantics before the next release.
- Outstanding: install and smoke-test on Doãn PC1 and Tuấn PC2; verify app launch, 3D assets, local runtime connection and logs. Cross-PC authenticated heartbeat/task dispatch/failover remain unverified.
- Rollback for source fix: `0c3b1f9be1e8a461785f50933620537023dcc757` (do not delete the published prerelease without user approval).
