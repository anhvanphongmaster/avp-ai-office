# AVP AI OFFICE — Pre-Runtime Cleanup Audit

- Audit date: 2026-12-24 (Asia/Ho_Chi_Minh)
- Base commit: `0f46c307d151dd4c67b6a2341a90c9efbe12b541`
- Working branch: `audit-cleanup-pre-runtime-2026-12-24`
- Scope: source cleanup and integration readiness only.
- Non-goal: redesigning the office, 3D scene, visual style, Agent appearance, camera, or screen transitions.

## Executive summary

AVP AI OFFICE is a React/TypeScript + React Three Fiber frontend with a minimal Tauri v2 shell. It does not currently contain an operational Agent runtime, task service, dispatcher, scheduler, durable task store, or permission enforcement layer.

The source had drifted from the documented UI-only baseline in two places:

1. `src/agents/AgentSystem.tsx` and `agentSimulation.ts` still implemented autonomous-looking movement between rooms, work timers, arrival states, and lounge breaks. This was only a frontend animation/state machine, not real task execution.
2. `src/App.tsx` held a five-item task queue in React state with assignment, priority, and delete actions. It was not durable, shared, or connected to a worker, but the UI resembled an operational queue.

Both sources of false operational state are removed by this cleanup. Agent avatars retain their 3D geometry and subtle decorative idle motion. The CEO composer retains draft text and proposed Agent/priority fields, but submission is disabled until a real Task Service exists.

## Findings and actions

| Area | Finding before cleanup | Action |
|---|---|---|
| Agent motion | Random room routing, timers, work/arrival/break states, and route helper were frontend-only simulation | Removed state machine and simulation module; retained gentle positional/head/arm animation only |
| Agent labels | Labels could imply that Agents were actually working or available | Use static profile/location labels: `Tại Buồng Lái` and `Chưa Kết Nối` |
| Task intake | Five-item in-memory queue exposed assignment, priority and removal controls without an authoritative task service | Removed local queue state and controls; kept CEO draft, proposed target/priority, disabled submit and explicit offline state |
| Task admin | Displayed the local queue as a queue surface | Now displays an empty Task Service disconnected state |
| Permission profiles | Role permission strings are display data, not an authorization engine | Added an explicit code-level warning; UI retains allowed / Owner approval / denied groups |
| Runtime status | Several panels described the frontend simulation as active | Changed to UI-only/offline labels and descriptive state |
| Styling | CSS remained for the deleted local task queue | Removed obsolete queue styles while retaining the task draft form styling |
| CI dependency install | Repository committed `pnpm-lock.yaml`, while validation and Pages workflows used `npm install` | Standardized CI to pnpm v10 and `pnpm install --frozen-lockfile` |

## Preserved intentionally

- Office 3D geometry, rooms, cockpit, lounge, workstation meshes and lighting.
- Agent model geometry, colors, scale, placement, clickable hit areas and name labels.
- Agent 360-degree preview and drag/auto-rotation controls.
- Camera controls, menu overview rotation, first-person/mobile controls and workstation focus/return transitions.
- Background effects, space environment, ambient animation, status styling and responsive layout.
- Admin menu and screens for training, Agent profiles, workflow, tasks, reports, knowledge and history.
- CEO panel, report tabs, terminal/workstation screens and their truthful empty states.
- Role permission display profiles.

No UI surface or 3D scene layout is intentionally removed in this cleanup.

## Current runtime boundary

### Frontend

- `agentCatalog.ts` is a static UI catalog: IDs, display names, colors, room association and visual positions.
- `AgentSystem.tsx` renders avatars and visual-only idle animation. It does not assign or execute tasks.
- CEO composer fields are temporary React state only. They are not persisted, submitted or dispatched.
- `agentPermissions.ts` is a presentation profile for the detail dialog. It must never be treated as an authorization decision.
- Reports, knowledge, workflow, history and workstation data surfaces remain empty UI until authoritative data sources are connected.

### Desktop shell

- `src-tauri/src/lib.rs` only creates the Tauri application shell.
- No Agent command handler, Codex process bridge, task database, scheduler or runtime is registered.
- Do not expose credentials or runtime secrets to the Pages/browser frontend.

## Required seams before real operation

1. **Authoritative Task Service:** durable task IDs, lifecycle states, idempotent submission, validation, cancellation, priority, ownership, capacity enforcement and persisted event history.
2. **Runtime adapter boundary:** the Task Service selects an approved runtime through a server/desktop-owned adapter. React and React Three Fiber must not call LLM/Codex processes directly.
3. **Permission enforcement:** evaluate role policy at the trusted execution boundary. Sensitive actions require Owner approval; Agents cannot self-elevate or edit Root Policy. Browser profile strings are display-only.
4. **Trusted desktop/web boundary:** add explicit pairing/authentication, capability scoping, expiry/revocation and reconnect behavior before allowing Pages to submit to a local desktop runtime.
5. **Event/state API:** deliver authoritative task and Agent status events to the UI. The UI should render state, not invent it.
6. **Persistence and observability:** define schemas/migrations, audit events, structured logs, retry/error semantics and report source attribution before populating operational dashboards.
7. **Tests:** cover duplicate submissions, invalid Agent IDs, denied permissions, Owner approval, expired/revoked pairing, desktop offline/reconnect, task cancellation, capacity exhaustion and stale event ordering.

## Validation plan

- TypeScript/Vite production build on the PR head.
- Windows Tauri shell `cargo fmt --check` and `cargo check --locked`.
- Review changed-file diff to confirm the 3D scene and CSS layout were not redesigned.
- Pages deployment is only valid after merge to `main` and a successful Pages workflow.
- Manual browser/device visual review remains separate from CI and must not be claimed without an actual visual check.

## Final boundary

This audit prepares the codebase for a later real-runtime integration. It does **not** implement, connect, or claim any real Agent execution, task processing, durable queue, or permission enforcement.
