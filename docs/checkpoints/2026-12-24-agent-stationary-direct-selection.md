# Checkpoint — Main: temporarily suspend Agent movement and make Agent avatars directly selectable

- Date: 2026-12-24.
- Target branch: `main`.
- Implementation commits:
  - `5351e86ca4d7ba649f4ceb248054d8a2fcb32560` — station/room interaction changes, chair removal, direct Agent click target, menu visibility.
  - `60eb6f7e72bb0b748a29665dc8b188095374e4e7` — final workstation position adjustment and guarded movement suspension.
- Current implementation HEAD: `60eb6f7e72bb0b748a29665dc8b188095374e4e7`.
- Temporarily hold all six department Agents at fixed workstation positions. Their autonomous route/handoff/leisure/cleaning movement frame logic is suspended behind a movement hold; existing movement implementation remains in source for later controlled reintroduction.
- Move the six Agents to the former chair positions, nudged toward their workstation; remove the chair assembly from the Desk component.
- Rotate the three north-wing Agents (Quality Assurance, Content & Education, Media Production) by 180 degrees toward their workstations.
- Remove room-level selection. Agent selection is handled directly on the avatar, with an enlarged invisible head hit area so future avatar movement can preserve click-on-person behavior.
- Hide all Agent name labels in Menu mode; do not render the Boss Hub/globe while Menu mode is active.
- No office/cockpit geometry or camera values changed.
- CI at checkpoint creation:
  - Windows validation run `51479886426`: in progress on exact implementation HEAD.
  - GitHub Pages deployment run `51479886443`: queued on exact implementation HEAD.
  - Do not claim CI or deployment success until both runs finish; visually inspect the deployed page after Pages succeeds.
- Known limitation while movement is held: visual movement-based handoffs, roaming, cleaning routes, and simulation movement progression are intentionally paused. Restore/replace those behaviors only after the user approves new movement rules.
- Rollback: revert commits `5351e86ca4d7ba649f4ceb248054d8a2fcb32560` and `60eb6f7e72bb0b748a29665dc8b188095374e4e7` (or revert the later commit first).
