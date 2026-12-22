# Checkpoint — Phase 2 split-pool storage validation implementation

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `feature/desktop-task-service-phase2`
- Code HEAD: `f387773561496ff7ecc169bf545fd780abc8f53c`
- Scope: first Rust storage-validation slice only; not the full Desktop Task Service.
- Updated `src-tauri/src/task_store.rs`:
  - Replaced one five-task counter with separate Normal (5) and Codex (3) admission validation.
  - Added `normal` as a recognized task mode; legacy `local` maps to the Normal pool.
  - Added `waiting_capacity` as a recognized stored status and bounded its count to 100; it does not consume admitted pool capacity.
  - Simulation tasks are excluded from the Normal/Codex pool counters.
- Added unit tests: reject Normal task #6; reject Codex task #4; accept a combined 5 Normal + 3 Codex snapshot; verify waiting_capacity does not consume a pool slot.
- CI run: `51053884712` for this HEAD was in progress at checkpoint creation. Build, rustfmt and Windows tests are not yet confirmed.
- Important limitation: this is still snapshot-level validation. Renderer still has access to `desktop_tasks_save(tasks)`; there is no native atomic task_create/admission command, scheduler, runtime-slot enforcement, priority checkpoint/park, dependency graph or handoff service yet. Do not treat the pool limits as authoritative against a malicious/stale renderer until Phase 2 replaces snapshot writes.
- No network listener, pairing, phone bridge or Web Codex dispatch implemented.
- No deployment; production main unchanged.
- Next: finish CI; then implement narrow native task service commands and move admission/transition authority into Rust. After that implement authenticated bridge and remote Codex submission.
- Rollback: preceding branch commit `95cb0bff785a588d996cce8f042e5a4b32ceb67c` for docs-only baseline; Phase 1 code predecessor `219c18a5f59efb8e360222d11b389e5eff63a61a`.
