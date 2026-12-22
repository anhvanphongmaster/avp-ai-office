# Checkpoint — Web NORMAL connection-center UI

- Date: 2026-12-23 (Asia/Ho_Chi_Minh).
- Branch: `feature/web-normal-chatgpt-runtime`.
- Change: replaced the web Settings runtime area that listed Doãn PC1/Tuấn PC2 and CODEX with a single Web NORMAL · ChatGPT Account panel.
- UI now explicitly reports the missing OpenAI OAuth client/callback and approved web inference runtime; it links to OpenAI's SIWC client-registration page.
- Boss NORMAL submission remains fail-closed and now reports that the web OAuth/runtime is not configured. No fake Connected state and no task is marked running.
- Preserved the 3D office, Boss queue, Desktop CODEX implementation and unrelated settings.
- No OAuth flow, inference adapter, credentials, token storage, Supabase schema/function, or production deployment was added.
- OpenAI docs distinguish identity sign-in from separate ChatGPT plan usage scopes; website SIWC requires a registered client and backend. See https://developers.openai.com/siwc/quickstart and https://developers.openai.com/siwc/website.
- Validation: frontend CI must be checked against this exact commit before claiming build success.
- Rollback: revert the App.tsx UI commit on this isolated branch.
