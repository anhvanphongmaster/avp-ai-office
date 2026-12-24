# ADR-007 — Desktop Application Integration & Operational Lifecycle

- Status: Approved for implementation
- Decision date: 2026-12-24 (Asia/Ho_Chi_Minh)
- Target: Windows Desktop, local-first, PC2
- Scope: packaging, startup policy, updates, and safe application lifecycle
- Non-goal: changing the existing office UI, 3D scene, camera, Agent positions, scale, labels, or visual behavior

## Owner decisions

| ID | Decision | Approved choice |
|---|---|---|
| DT-01 | Installer and install mode | **A** — NSIS Setup.exe, Current User |
| DT-02 | Codex distribution | **C** — Hybrid: use a compatible existing installation; otherwise guide/manage installation when supported |
| DT-03 | Windows startup | **C** — Owner can choose Manual Start or Start with Windows; default Manual Start |
| DT-04 | Update policy | **A** — Automatically check/download updates; install only after Owner confirmation and a safe-shutdown gate |
| DT-05 | Core location | Tauri Host process, as approved in ADR-001 |
| DT-06 | Execution Worker | Separate child process managed by Core, as approved in ADR-001 |
| DT-07 | Core/Worker transport | Windows Named Pipes, as approved in ADR-001 |
| DT-08 | Window close | Owner can choose Tray/background or Full Exit, as approved in ADR-001 |
| DT-09 | Deployment | Local-first on PC2 |

## Installer implementation

- Produce the Windows NSIS .exe installer; MSI is not a release target for this decision.
- Install for the current Windows user; do not require elevation for the ordinary install path.
- Create the Start Menu group AVP AI OFFICE.
- Keep application binaries separate from mutable user data.
- Updates and uninstall must not delete the user's database, workspace, artifacts, backups, logs, or recovery material by default.
- A desktop shortcut and a complete install/uninstall test remain release acceptance items; configuration alone is not proof that the installer works.

## Runtime and startup policy

- The Tauri Host owns Core lifecycle and supervises the separate Execution Worker.
- The Worker must not independently restart or accept work after losing its authenticated Core session.
- Startup is gated: single-instance check → Core initialization → storage validation → Worker launch → Named Pipe handshake → health checks → Ready.
- If required components are unhealthy, enter Degraded or Recovery mode; do not present the system as Ready or allow unsafe task execution.
- Startup with Windows is optional and disabled by default. No Windows Service or Administrator privilege is introduced by this ADR.
- Closing the window presents the approved choice: continue in Tray or fully exit. Tray mode is not permission to continue every task: approval-bound tasks wait, and GUI tasks require a valid interactive desktop session.

## Codex distribution

- Hybrid distribution is a setup policy, not permission to bypass execution controls.
- Detect and validate an existing Codex installation before reuse.
- If no compatible installation exists, guide the Owner through installation or use a supported app-managed setup path.
- Record the detected/installed version and validate compatibility before enabling the Codex runtime.
- Do not bundle credentials or silently authenticate on the user's behalf.
- Codex execution remains behind the approved Runtime Adapter, Tool Gateway, Permission Manager, Worker and execution-boundary policies.

## Update policy

1. Check for an update and verify its signature.
2. Download and stage it without replacing the running application.
3. Wait for Owner confirmation.
4. Run the Safe Update Gate: no unsafe active writes, reconcile uncertain side effects, checkpoint eligible tasks, and verify required backup/migration prerequisites.
5. Stop managed processes gracefully, install, restart, and run health checks.
6. If update or migration validation fails, enter recovery; never silently delete or overwrite User Data.

The updater signing key must remain outside the repository and release build artifacts. Signed-update configuration and key custody are separate release prerequisites.

## Current implementation notes

- Windows single-instance guard is implemented in `src-tauri/src/lib.rs` using a process-lifetime named mutex (`Local\\AVP_AI_OFFICE_SINGLE_INSTANCE_V1`).
- A second launch attempts to restore and foreground the existing `AVP AI OFFICE` window, then exits without creating another Tauri Host.
- If the mutex cannot be created, startup fails closed rather than risking two Core/Worker owners.
- The native Windows path has not yet been compiled or exercised on Windows. Verify double-launch, activation when minimized, mutex cleanup after crash/normal exit, and behavior when Windows denies foreground activation before treating this as release-ready.

## Implementation sequence

1. Installer target and Current User install mode — initial configuration change.
2. Single-instance enforcement and startup health state.
3. Core-owned Worker process supervision and authenticated Named Pipe handshake.
4. Tray/background and explicit full-exit lifecycle.
5. First-run checks for storage and Codex availability.
6. Owner-controlled signed update flow and safe-shutdown gate.
7. Windows CI/build, installer smoke tests, upgrade/uninstall preservation tests, and crash/recovery tests.

## Explicitly not claimed

- No installer has been built or installed merely because NSIS is configured.
- No Worker, Named Pipe server, Tray lifecycle, Codex setup manager, updater, or first-run wizard is claimed operational until implemented and tested.
- No user data migration or deletion is authorized by this ADR.
- The database engine remains open pending the separate ADR-002 decision.
