# Checkpoint — Boss/Agent focus framing correction

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `main`
- Parent: `358d455415bcd460b5f072fe905bcfef25fbb383`.
- Failure in previous patch: OrbitControls `minDistance` does not clamp CameraRig's programmatic camera destinations.
- Boss focus moved from `[7.3, 7.5, 8.1]` to `[12, 12, 14]`.
- Agent focus offsets moved from `[5.2, 7.5, ±6.2]` to `[9.5, 11.5, ±11]` relative to the existing room positions.
- Removed `distanceFactor` from Boss and Agent Html labels so their CSS typography remains fixed-size and does not balloon during focus zoom.
- Preserved default camera `[20,21,23]`, look-at targets, room geometry, Agent positions/scales, CSS font sizes, and UI structure.
- Build/deploy status: pending exact-SHA CI.
- Manual Safari QA: pending.
- Rollback reference: parent commit `358d455415bcd460b5f072fe905bcfef25fbb383`.
