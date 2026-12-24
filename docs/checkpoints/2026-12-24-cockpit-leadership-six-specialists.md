# Checkpoint — Cockpit leadership agents + six specialist role alignment

- Date: 2026-12-24.
- Branch: `feature/cockpit-leadership-six-specialists`.
- Base: `feature/web-normal-chatgpt-runtime` at `ce286d7945d4f868d4ca3856eef5c8ed24eec78b`.
- Latest implementation commit before this checkpoint: `fbf75239809674bd19344d8bc07c27c5f1002086`.
- Changed files: `src/office/OfficeScene.tsx`, `src/App.tsx`.
- Cockpit: added three interactive Robot agents aligned to existing left/centre/right pilot stations. Left = Executive & Planning; centre = CEO; right = Research & Data. Each agent opens its corresponding workstation. Existing cockpit geometry, console dimensions, office room positions and camera rig values were not changed.
- Specialist roster: existing six room identities retained to avoid breaking task/navigation contracts, with user-facing titles and role briefs renamed to Content & Education, Media Production, Social & Communications, Web & Technology, Client & Projects, Quality Assurance.
- Updated Boss role-selection prompt, specialist briefs, admin roster (9 total), workflow labels, workstation headings and status counts.
- The six specialist room positions and movement/navigation IDs remain unchanged. Existing demo workstation data remains demo data; this change does not create independent AI runtimes or prove agent execution.
- Validation: Windows/frontend CI was triggered by implementation commits; exact final-head CI is pending. Do not claim build success until a run for the final code/checkpoint HEAD succeeds.
- No merge to `main`, no GitHub Pages deployment, no production changes.
- Known limitation: cockpit agents are visual/interactive role representations; their clicks open workstation views, not independent runtime sessions. The CEO core orb remains in the existing office hub.
- Rollback: revert implementation commits `890e95c29275c1a196a35c53d3e7d3f09313fb68`, `08236e81aa24c3ac4156128797fe92c8288c31cc`, `afc9a09e49e8e1453188e2ad6f53d2a70d359856`, `2c6eb778c7cd83b54a86fcbe8911b0710e4c9156`, and `fbf75239809674bd19344d8bc07c27c5f1002086` on this feature branch; production main remains untouched.
