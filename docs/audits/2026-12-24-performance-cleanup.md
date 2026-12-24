# AVP AI OFFICE — Performance Cleanup

- Date: 2026-12-24
- Base: `fbfdad2819146d94b2efc1ffd116e7108f6f8d5d`
- Scope: reduce avoidable WebGL/GPU and React reconciliation work without changing the office layout, Agent models, camera paths, or visual language.

## Changes

1. **Adaptive office render resolution**
   - The office canvas starts at DPR 1.0 rather than allowing 1.2.
   - Drei `PerformanceMonitor` continuously adjusts DPR between 0.78 and 1.0 based on measured frame performance, with a 0.78 fallback.
   - This reduces fragment/pixel workload on slower integrated GPUs and mobile devices while retaining the existing scene and antialiasing.

2. **Agent 3D preview**
   - Removed the separate ContactShadows pass and real-time shadow map from the preview canvas.
   - Capped preview DPR at 1.05 (minimum 0.8), disabled preview antialiasing, selected low-power GPU preference, and reduced the city environment map resolution to 128.
   - Kept the same Agent geometry, 360-degree drag/auto-rotation, colors and layout.

3. **React render isolation**
   - Memoized the OfficeScene component.
   - Stabilized callbacks passed from App to the WebGL scene so typing into unrelated forms, changing report periods or updating other UI state does not force the scene component to reconcile.
   - Memoized AgentSystem and each AgentActor. Only Agents whose selected state or visible-label mode changes need to reconcile; their decorative frame motion remains intact.

4. **First-person frame-loop allocation**
   - Reused Three.js vectors, Euler and Quaternion scratch objects in CameraRig rather than allocating them on every animation frame.
   - No movement, collision, camera, or input behavior was intentionally changed.

## Preserved

- Office geometry, room placement, cockpit, lounge, ship hull and lighting.
- Agent geometry, color, position, hit areas and labels.
- Main scene camera paths, menu orbit, first-person controls and workstation focus transitions.
- Agent 360 preview interaction and all existing UI surfaces.

## Validation still required

- PR CI must pass TypeScript/Vite production build and Windows Tauri validation.
- Manual comparison on a mobile device and a desktop GPU is still required to quantify frame-time improvement. No FPS gain is claimed until measured.
