# Checkpoint — Machine aliases Tuấn and Doãn

## Metadata
- Date: 2026-12-22
- Branch: `feature/two-pc-shared-load`
- Naming convention commit: `774dbf3142c49b984f7d6d4e1908a4e1ca886b24`
- Handoff alias update commit: `05fd38070286e33826db114ac8b785eaff26eb22`
- Deployment: None.
- CI: Not run / not applicable to documentation-only changes.

## User-confirmed mapping
- **Tuấn = PC 2** — Lenovo 20Q1S3RK00, i5-8365U, 16 GB RAM; primary AVP and Codex machine.
- **Doãn = PC 1** — ASUS K45VD, i5-3210M, 8 GB RAM; restricted support worker.
- Do not reverse this mapping.

## Rules
- Use Tuấn and Doãn in user-facing explanations and AVP UI labels.
- Use stable technical identifiers (`primary_pc`, `support_worker`) in code, protocol, logs and authorization. Names are display aliases only and do not rename Windows/Tailscale hostnames, accounts or folders.
- Tuấn owns the only global queue, runtime state, admission, priority, cancellation and final results.
- Doãn receives bounded child assignments from Tuấn and returns outputs. Doãn cannot accept user commands directly or become a failover coordinator.
- No application source, UI, 3D scene, camera, agent placement, network configuration or production deployment changed.

## Files
- Added `docs/architecture/TWO-PC-NAMING-CONVENTION.md`.
- Updated `docs/PROJECT-HANDOFF.md`.
- This immutable checkpoint.

## Next step
Continue the Task Service remediation on an isolated code branch: inspect exact Rust formatting failure and reconcile only the task-service commits, excluding unrelated UI changes. Do not introduce Doãn's network worker until Tuấn's native task service has passing Windows CI and authoritative state transitions.

## Rollback
Revert documentation commits `774dbf3142c49b984f7d6d4e1908a4e1ca886b24` and `05fd38070286e33826db114ac8b785eaff26eb22` on this feature branch if the aliases are no longer desired. No production refs were changed.
