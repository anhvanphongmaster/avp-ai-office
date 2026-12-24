# Checkpoint — remove cockpit brand title

- Date: 2026-12-24.
- Target branch: `main`.
- Code commit: `0f638fb27f4ca87b67a65c9dd6425afcf1d55011`.
- Removed only the visible `AVP · DEEP SPACE OPERATIONS` text from `src/office/OfficeScene.tsx` inside `ShipCabin`.
- Kept the existing Drei `<Html>` node as an empty, hidden element because the nearby regression guard documents that removing this node previously caused Robot HTML labels to disappear.
- No Agent labels, Agent names, room names, Robot components, positions, or interaction handlers were edited.
- CI and GitHub Pages deployment for this exact commit are pending verification. No live deployment or visual acceptance is claimed.
- Rollback: revert code commit `0f638fb27f4ca87b67a65c9dd6425afcf1d55011`; prior main HEAD `fbf07e732df26c0264a1f42db0685bced6f11bdc`.