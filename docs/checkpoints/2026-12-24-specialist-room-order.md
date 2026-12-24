# Checkpoint — Specialist room order aligned to approved roster

- Date: 2026-12-24.
- Branch: `feature/cockpit-leadership-six-specialists`.
- Latest implementation commit: `066c297cb8f971c6dc930dddfe60cc5abb620436`.
- Follow-up to: `docs/checkpoints/2026-12-24-cockpit-leadership-six-specialists.md`.
- Reordered the six existing specialist department entries and courier identities to match the approved sequence: Content & Education, Media Production, Social & Communications, Web & Technology, Client & Projects, Quality Assurance.
- Reordered task auto-selection and cleaning rotation lists to the same sequence. Stable RoomId values and each specialist's existing physical room coordinates remain unchanged.
- Cockpit agents and console assignments remain: left Executive & Planning, centre CEO, right Research & Data.
- Validation: exact-code-head Windows/frontend CI for `066c297cb8f971c6dc930dddfe60cc5abb620436` is pending.
- No merge to `main`, no Pages deployment, no production changes.
- Rollback: revert `066c297cb8f971c6dc930dddfe60cc5abb620436` to restore the prior specialist ordering; the initial cockpit implementation rollback is documented in the preceding checkpoint.
