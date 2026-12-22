# Checkpoint — Codex selection, Boss/Agent backdrop, lounge label/zoom removal

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `main`
- This checkpoint is included in the same atomic commit as the code changes.
- Files changed: `src/App.tsx`, `src/styles.css`, `src/office/OfficeScene.tsx`.
- Codex selection: Web can select the Codex tile. Actual Web task submission remains blocked with `CHỜ KẾT NỐI DESKTOP` because authenticated pairing/bridge is not yet implemented. The browser does not claim to execute Codex.
- Boss/Agent backdrop: a fixed dim/blur layer is rendered only when a Boss or Agent detail is selected. It sits below the detail panel and above the 3D office. Menu toggling clears selection, so neither Menu state gets blurred.
- Menu toggle: shifts down to 88px desktop / 76px mobile while Boss/Agent details are open, and returns to its normal position after dismissal.
- Lounge: removed visible `Sảnh giải trí` name, click-to-select handler, detail panel branch and camera focus destination. Physical lounge geometry and autonomous Agent leisure routes are retained.
- No room geometry, Agent scale/position, office layout or default camera changes.
- Deployment: GitHub Pages workflow is triggered by this `main` push; verify the exact commit's build/deploy jobs before claiming production is updated.
- Manual Safari visual verification remains required.
