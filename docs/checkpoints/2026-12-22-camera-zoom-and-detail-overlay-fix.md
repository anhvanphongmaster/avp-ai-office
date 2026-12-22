# Checkpoint — 3D camera zoom and detail overlay fix

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `main`
- Parent: `0b684864c3034a869c3c9009c64693227411e363`.
- Root cause: `OrbitControls` had `minDistance={1}`, allowing pinch/wheel zoom to bring the camera almost into the scene; Html labels then expanded in screen space and the office was clipped.
- Fix: set `minDistance={9.5}`. Existing camera default `[20,21,23]`, FOV, camera destinations, room geometry, agent scale and positions are unchanged. The selected room/Boss focus distances remain reachable.
- Overlay fix: detail backdrop z-index 35; selected detail panel z-index 60; Menu toggle z-index 20 with pointer-events disabled and reduced opacity while Boss/Agent detail is open.
- No redesign and no geometry/camera destination changes.
- Build/deploy status: pending exact commit verification.
- Manual iPhone Safari validation: pending.
- Rollback reference: parent commit `0b684864c3034a869c3c9009c64693227411e363`.
