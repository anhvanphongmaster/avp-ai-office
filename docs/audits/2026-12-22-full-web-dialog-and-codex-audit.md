> **HISTORICAL AUDIT — NOT CURRENT CONFIGURATION.** This document records the state and design proposals as of 2026-12-22. It is retained for historical traceability only. AVP AI OFFICE is now maintained as a UI-only workspace; do not use the Codex bridge, Task Store, task routing, runtime, or workflow descriptions below as active requirements or Agent instructions.

# AVP AI OFFICE — Full Web Interaction Audit

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Audited branch baseline: `main` at `c256274241bcbf90468287d440f2ea6f57d3d19f`
- Working branch: `feature/global-dialog-flows-codex-web-audit`
- Scope: React web application, global styles, Reports/Knowledge workspace, workstation overlay, Tauri Codex boundary, bridge contracts, Pages deployment workflow.
- 3D scene: inspected for integration boundaries; no scene geometry, camera, agent placement, scale or movement edits are included.

## Executive findings

1. The Boss Core runtime picker was inline content inside the task composer. It expanded the Boss panel downward instead of creating an independent dialog flow.
2. Admin content was a side drawer nested in the fixed admin rail and had a visible close button.
3. Workstation content was a full-viewport takeover with a visible return button, unlike the requested outside-click dismissal pattern.
4. Reports and Knowledge were rendered as full-page workspaces rather than dialogs.
5. Task cancellation used native `window.confirm`, which bypassed the product's visual language.
6. The current Codex integration is a local Tauri-only process bridge: Rust starts `codex app-server` and communicates over child-process stdin/stdout. It is not a browser runtime and no authenticated Web-to-Desktop task bridge exists.
7. The app stores tasks and agent brain records in browser localStorage. That is not a shared or Desktop-authoritative queue.
8. Reports/Knowledge entries are stored in browser localStorage and are not currently consumed by the agent runtime.
9. Some workstation metrics and activity records are literal demo values. They must remain labelled as demo and must not be treated as execution evidence.
10. The Pages workflow builds and deploys from `main`; feature branch changes are not production until merged and the Pages deploy job succeeds.

## Implementation on this branch

- Boss runtime chooser moved out of the inline composer and into a centered modal.
- Admin section content, Reports/Knowledge and workstation screens wrapped in centered dialog/backdrop layers.
- Dialog backdrops dim and blur the underlying interface; clicking the backdrop dismisses the current surface.
- Removed visible close/return controls from the converted Admin and Workstation dialog headers.
- Replaced native task-cancel confirmation with an AVP-styled dialog.
- Added responsive max-height and scroll handling for mobile dialog surfaces.
- Updated runtime architecture and bridge contract: Web can request Codex only through a paired, authenticated Desktop bridge that explicitly advertises Codex availability. Codex process, credentials and authoritative state remain on Desktop. Raw app-server JSON-RPC is never exposed.

## Important gaps — not solved by this UI branch

- The authenticated Desktop bridge, pairing, capability issuance/revocation, state API, idempotent task submission and remote event reconciliation are not implemented.
- The Web composer must not be enabled for Codex until that bridge and Desktop task authority exist. Removing the `isTauri()` guard alone would create a false/unsafe execution path.
- The Codex runtime currently serializes to one active turn. A 3-task Codex pool cap is not proof of 3 concurrent Codex executions.
- Normal runtime remains unavailable pending the applicable runtime/license/eligibility decision.
- Browser localStorage remains client-local; authoritative 5 Normal + 3 Codex capacity enforcement must move to the Desktop task service.
- No physical iPhone Safari or cross-device connection test was available in this audit.

## Verification status

- Pull request: #6, draft, not merged.
- Frontend build: pending at time this audit record was authored; see the follow-up immutable build checkpoint.
- Production deployment: not performed by this branch.
- Manual visual verification: pending.
- Rollback baseline: `main` commit `c256274241bcbf90468287d440f2ea6f57d3d19f`.

## Next steps

1. Confirm frontend build and review the rendered modal hierarchy at desktop and mobile widths.
2. Test outside-click dismissal for each dialog, including nested Boss → mode selection and workstation camera return.
3. Implement the Desktop-owned authenticated bridge and task service before enabling Web Codex dispatch.
4. Add bridge security and lifecycle tests: unpaired, revoked, expired, offline, duplicate submission, exhausted capacity, disconnect/reconnect, and unsupported mode.
5. Only then consider merging/deploying the Web Codex connection UI.
