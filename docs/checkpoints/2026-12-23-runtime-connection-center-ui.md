# Checkpoint — Runtime Connection Center UI and NORMAL default

Date: 2026-12-23
Implementation branch: `feature/dual-machine-runtime-orchestration-v1`
PR: https://github.com/anhvanphongmaster/avp-ai-office/pull/13
Exact head SHA: `315a6c91620417d6f2cb4249bb4f10d6b599788f`

## Implemented
- Replaced the Settings page's Simulation / Local / Codex / Workflow Engine status rows with a Runtime Connection Center.
- Added separate NORMAL and CODEX lane cards, default host and failover host labels, machine identity labels, machine status area, and a confirmation dialog before attempting a connection.
- Retained existing Desktop remote pairing controls in the new page.
- Changed the new-task default from Simulation to NORMAL (existing internal task mode `local`); renamed the visible mode to `NORMAL · CHATGPT`.
- NORMAL copy explicitly states ChatGPT signed-in account only; no API key/API billing fallback.
- CODEX confirmation invokes the existing local `codex_connect` command only in Tauri Desktop.
- The UI deliberately reports remote machine heartbeat as unverified. It does not claim two-PC connectivity or failover readiness.

## CI / validation
- Earlier head `9124ff6f3cb0ed9a937e9fd759c3e69d93b352be` Windows run #211 failed only at rustfmt; frontend build passed. The failure was a one-line formatting diff in `runtime_orchestrator.rs`.
- Formatting correction was committed at `5d5725764cfb0fbf2c3c859ffd268e7d9bbad4d7`.
- Current head `315a6c91620417d6f2cb4249bb4f10d6b599788f` has Windows runs #217 (push) and #218 (pull_request) in progress at checkpoint time. Do not claim CI success until exact-SHA run completes.
- PR #13 remains draft and unmerged. No production deployment.

## Explicit limitations — not implemented yet
- NORMAL ChatGPT signed-in session adapter is not implemented. The confirmation currently fails closed with a clear message; it does not scrape cookies, automate private endpoints, or use API key fallback.
- CODEX connection currently launches the local Codex app-server on the machine running Desktop. It does not connect Tuấn and Doãn to each other.
- No authenticated cross-machine heartbeat, peer status exchange, per-lane distributed lease/fencing, durable shared task replication, automatic failover/failback, or task snapshot endpoint.
- Agent freeze on runtime loss and Boss AI Core globe warning are not implemented yet. Existing >3-task overload warning has not been verified in this milestone.
- No physical validation on either PC and no Tailscale Serve setup.

## Next implementation sequence
1. Inspect the existing agent warning/rendering implementation and preserve the >3-task indicator.
2. Add authenticated peer heartbeat and runtime readiness to the native bridge, using paired sessions only.
3. Add durable per-lane lease/fencing with stale-owner rejection and task-state reconciliation.
4. Integrate CODEX on both PCs.
5. Verify a supported ChatGPT sign-in integration for NORMAL; no cookies/private endpoints/API-key fallback.
6. Add runtime-loss freeze and Boss AI Core warning.
7. Test both PCs online, either PC off, return/failback and both offline.

## Rollback
- Previous code baseline: `e5b9d3a4a754b664a6359b33232a976194b9da1a`.
- Revert the Runtime Connection Center App.tsx / styles.css changes and NORMAL default change on the feature branch. No main/production ref was changed.
