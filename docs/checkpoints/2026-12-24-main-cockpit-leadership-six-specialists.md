# Checkpoint — Main: cockpit leadership agents and six specialist roles

- Date: 2026-12-24.
- Target branch: `main`.
- Implementation commits on main:
  - `31f1489bd54ed672434042415a4d4d85692c122d` — update CEO workflow and specialist role definitions in `src/App.tsx`.
  - `fac3a4721187edc95fb42574af87d9e6b899a2f2` — add three cockpit role avatars and rename six specialist rooms in `src/office/OfficeScene.tsx`.
- Final implementation HEAD: `fac3a4721187edc95fb42574af87d9e6b899a2f2`.
- Three cockpit avatars are interactive and mapped to the existing left, centre and right workstation selection callbacks: Executive & Planning, CEO, Research & Data.
- Six specialist rooms retain stable IDs, room coordinates and movement contracts; displayed names are Content & Education, Media Production, Social & Communications, Web & Technology, Client & Projects, Quality Assurance.
- Updated role-selection prompt, simulation stage labels, specialist descriptions, role briefs, admin roster and Agent counts.
- No cockpit console geometry, office room positions, or camera values were modified.
- CI for the first App.tsx commit was in progress at checkpoint creation; a run for the final scene commit must be checked before declaring validation successful.
- No separate feature branch was merged. PR #22 was created from a divergent branch and contains unrelated commits; it must not be merged. Close it after confirming these direct main commits.
- Known limitation: the three cockpit avatars are UI role representations and open existing workstation views; they do not create three independent AI runtime sessions. Existing demo/simulation data remains simulation.
- Rollback: revert the two implementation commits above on main. Previous main HEAD: `25b5e80b7681ecc047a6c8afdd54e543adc01f00`.
