# Checkpoint — Main: align Agent bases with former chair centres

- Date: 2026-12-24.
- Target branch: `main`.
- Position correction commit: `7efd8d497297583a3d2e322dabc99c175b528855`.
- Refined the six Agent base positions from the approximate desk approach points to the former chair centres, nudged only slightly toward the desk: north wing +0.31 Z offset, south wing -0.41 Z offset relative to each room centre.
- This avoids moving the robots too far into the desk while keeping them in the former chair footprint.
- All other stationary Agent, direct avatar click, head hit-target, facing, and Menu visibility changes remain unchanged.
- This is a visual-position correction only; no movement or camera behavior changed.
- New Pages and Windows validation runs are expected from this code push. Do not claim the revised position is live until Pages deployment succeeds.
- Prior implementation and deployment checkpoints remain: `2026-12-24-agent-stationary-direct-selection.md`, `2026-12-24-agent-facing-transform-correction.md`, and `2026-12-24-agent-ui-pages-deployed.md`.
