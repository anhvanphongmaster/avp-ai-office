# Checkpoint — Menu toggle behind dialog/tab overlay

- Date: 2026-12-22 (Asia/Ho_Chi_Minh)
- Branch: `main`
- Corrected CSS stacking error in `src/styles.css`.
- Previous rule incorrectly used `z-index:130` for `.office-menu-button` while modal layers use z-index 120 (global), 122 (workspace), 124 (admin), and 126 (terminal). This caused the button to remain above the open tab, exactly as shown in the user's screenshot.
- New rule while `.avp-dialog-backdrop` exists: menu button z-index 100, `pointer-events:none`, opacity .35. The active modal overlay therefore sits above and dims/covers the button; the button cannot be tapped until the overlay closes.
- Retained the 88px desktop / 76px mobile offset only as a layout fallback. No UI redesign, dialog layout change, or 3D scene change.
- Deploy is triggered by this main commit; confirm successful build + deploy for the exact SHA.
- Manual iPhone Safari verification remains pending.
