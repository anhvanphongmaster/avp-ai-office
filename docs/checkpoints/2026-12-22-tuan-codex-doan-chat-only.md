# Checkpoint — Tuấn Codex-only, Doãn ordinary-chat-only

## Metadata
- Date: 2026-12-22
- Branch: `feature/two-pc-shared-load`
- Base HEAD before this checkpoint: `ee2a09be97602b4003ab37543ec3b61b6dd24304`
- Deployment: None.
- Application source changes: None.
- CI: Not run for documentation-only changes.

## User-confirmed role correction
- **Tuấn (PC 2 / Lenovo):** only machine allowed to run AVP execution and Codex.
- **Doãn (PC 1 / ASUS):** ordinary chat only, manually used. No Codex, Codex CLI/app-server, automated coding agent, AVP worker, background task execution or delegated assignments.
- Doãn is not a support worker and is not part of AVP compute capacity.
- Tuấn remains the only task authority and only Codex execution host.

## CI source finding
- Phase 2 run `51057596816`, job `157645367407`, fails during `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`.
- The log identifies a Rust parse error in `src-tauri/src/task_store.rs` at lines 385–387: malformed condition text `.or agents`, followed by `.    .iter()` and `.any(...)`. The parser reports unexpected dots and a missing block. Rust tests were skipped; frontend build passed.
- This is a source syntax defect, not merely formatting style. Do not run formatter blindly or describe this as a harmless formatting-only issue.
- The same failure stage appears in run `51058885593`.

## Scope
- Updated topology and naming docs to remove the unapproved PC 1 worker role.
- No application source, UI, 3D scene, network service, production deployment or Windows machine configuration changed.
- No Codex installation or account was changed on either PC.

## Next step
1. Reconcile the isolated Phase 2 task-service code against Phase 1 and repair the malformed Rust source on a dedicated code branch.
2. Run formatting, Windows Rust tests and frontend build on the exact candidate commit.
3. Continue local task-service authority/state-transition work on Tuấn.
4. Defer any Doãn integration unless the user explicitly approves a new role.

## Rollback
Revert the documentation commits from this checkpoint on `feature/two-pc-shared-load`. The prior documentation checkpoint remains available at `0068f0fb754853376e8ab481ee1c80124af4c78f`; no production refs changed.
