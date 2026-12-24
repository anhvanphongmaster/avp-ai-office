# Checkpoint — Main: correct north-wing Agent facing transform

- Date: 2026-12-24.
- Target branch: `main`.
- Correction commit: `0ac574d2f74e74343421452de3d0a83646efcae8`.
- Parent implementation remains `5351e86ca4d7ba649f4ceb248054d8a2fcb32560` and `60eb6f7e72bb0b748a29665dc8b188095374e4e7`.
- Corrected the temporary stationary hold so the parent courier group remains at zero rotation and the nested Robot applies the 180-degree north-wing facing exactly once. This avoids the parent/child rotations cancelling each other.
- All prior behavior in `docs/checkpoints/2026-12-24-agent-stationary-direct-selection.md` remains in effect.
- CI for this exact HEAD:
  - Windows validation run `51479970633`: queued at checkpoint time.
  - Pages deployment run `51479970327`: queued at checkpoint time.
- No deployment or successful validation claimed.
- Rollback: revert `0ac574d2f74e74343421452de3d0a83646efcae8`, then revert the prior stationary-agent implementation commits as needed.
