# Checkpoint — Move menu toggle during modal flows

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `main`
- Code commit: `05ea30500b59730eb9747a6dc0bf591e65f2c011`
- Change: when `.office-app` contains `.avp-dialog-backdrop`, move `.office-menu-button` down from the top edge to 88px on desktop and 76px on mobile; keep it above the modal backdrop at z-index 130 so it remains visible and usable.
- Applies to the shared modal flow layer (e.g. Boss runtime picker, cancel confirmation, terminal/dialog flows using `.avp-dialog-backdrop`) without changing the modal layout or office scene.
- No background blur/overlay behavior changed; this only repositions the menu toggle while a modal is open.
- Production deploy must be verified against the final handoff commit SHA. Manual device QA remains pending.
- Rollback: revert code commit `05ea30500b59730eb9747a6dc0bf591e65f2c011`.
