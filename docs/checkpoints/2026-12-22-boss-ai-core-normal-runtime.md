# Boss AI Core — Normal Runtime continuation checkpoint

Date: 2026-12-22
Repository: https://github.com/anhvanphongmaster/avp-ai-office
Production web: https://anhvanphongmaster.github.io/avp-ai-office/

## Verified starting point
- Default branch: `main`.
- Boss AI Core UI/guard commit: `d50b2fd98cfe25d5e0b84c0c058cd8de376de348`.
- `src/App.tsx` blob at that commit: `1df8772ed841700f4ff81db86d20a36c99b69e04`.
- The mode selector now exposes Normal on Web and Normal + Codex on Tauri Desktop; Simulation and Local are removed from the primary Boss task composer.
- Normal submission is intentionally blocked with an explicit message because no approved Normal AI provider/runtime is connected.
- Codex remains a Desktop-only Tauri path. The existing Rust bridge starts `codex app-server`, creates a thread, sends `turn/start`, and emits app-server events.
- Codex UI currently exposes connection state and a test prompt; task queue dispatch is still React/localStorage-driven on main.
- The desktop-native durable Task Store Phase 1 exists on a separate feature branch and is not merged into main.
- Phone control UI and Desktop bridge remain incomplete; no remote execution should be claimed.

## Important implementation findings
1. Do not equate the “Normal” mode with Simulation or the existing Local placeholder. Normal must use a real, explicitly authorized runtime.
2. No paid API fallback is allowed.
3. SIWC / Sign in with ChatGPT remains conditional. The DevKit noncommercial license is a material eligibility restriction; do not integrate it into AVP until the intended use is confirmed to be within the license or OpenAI grants written permission. Do not ship a speculative auth button.
4. A Normal provider must report separate states: unavailable, signed out, consent required, ready, usage limited, disconnected, and error. Only a confirmed ready state may accept work.
5. Web Normal must dispatch through the authenticated Desktop bridge; Web must never hold provider credentials or start an AI process.
6. Codex must remain blocked from Web in both UI and native command authorization.
7. Task queue ownership must move out of React/localStorage into the Desktop native task service before remote submit/priority/cancel are enabled.

## Next implementation sequence
- Phase N1: resolve an approved Normal runtime and its licensing/authorization basis. No runtime integration before this gate.
- Phase N2: define a provider-neutral Rust runtime trait and typed status/error contract, with no provider credentials or network fallback embedded in the Web client.
- Phase N3: implement Desktop-owned dispatch and durable task transitions, integrating Codex first as the currently available Desktop runtime; retain strict single-active-turn and task idempotency.
- Phase N4: add the approved Normal provider adapter only after N1; no API-key/paid API fallback.
- Phase N5: connect Web/phone through authenticated Desktop bridge after pairing and read-only security milestones pass.

## Verification and deployment
- The Boss UI change was committed to main, but no GitHub Actions run was returned for commit `d50b2fd98cfe25d5e0b84c0c058cd8de376de348`.
- No local build, Windows runtime test, Codex end-to-end test, or production deployment is claimed.
- Production website may still be serving an earlier build until Pages deployment is confirmed.
- Preserve the existing 3D office geometry, camera, agent positions/scales, and movement.

## Rollback reference
- Previous main commit before Boss UI mode alignment: `b3dcbded290f9b40bbf71028d91d37dbf331139c`.
