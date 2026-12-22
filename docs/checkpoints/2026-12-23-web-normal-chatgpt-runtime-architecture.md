# Checkpoint — Web NORMAL ChatGPT runtime architecture

- Date: 2026-12-23 (Asia/Ho_Chi_Minh).
- Branch: `feature/web-normal-chatgpt-runtime`.
- Base: `main` at `68c051ca88ffa2889996b313a69322e45cfcffa6`.
- Scope: user's clarified requirement — AVP NORMAL should run from the web UI after the user connects their own ChatGPT account; no PC1/PC2 dependency.
- Added: `docs/WEB-NORMAL-CHATGPT-RUNTIME.md` with verified SIWC constraints, target architecture, security invariants, implementation gates, and acceptance test.
- Inspected AVP Supabase project `qqfjfqykdiiwxznlaspg`: ACTIVE_HEALTHY; currently zero Edge Functions and zero public tables.
- No OpenAI OAuth client ID, registered callback, or approval for remotely hosted ChatGPT plan usage is available in the project context.
- No production code, production database, main branch, or Pages deployment changed.
- CI: not run; documentation-only change.
- Known blocker: OpenAI currently limits website SIWC to selected commercial partners; ChatGPT plan usage for remotely hosted apps requires approval. SIWC terms also restrict token storage to local/user-controlled storage. Do not implement a managed Supabase token vault as a workaround.
- Next: user obtains/authorizes the required OpenAI hosted-app eligibility and OAuth registration; then implement the approved runtime adapter and end-to-end test.
- Rollback: close the draft PR or revert the documentation commit on this feature branch; `main` remains untouched.
