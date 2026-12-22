# Checkpoint — Two-PC Normal Coordinator / Protected Codex Worker

Date: 2026-12-22
Branch: feature/two-pc-runtime-coordinator
Architecture commit: c2f00d7ba404838013514e74424bc146d7017d69

## User-approved decision
- Normal PC is Coordinator + Normal Runtime.
- Codex PC is a protected, isolated Codex Worker.
- No third PC.
- iPhone/Web talks only to Normal Coordinator; Coordinator dispatches typed assignments to Codex Worker.

## Added
- docs/architecture/TWO-PC-NORMAL-COORDINATOR-CODEX-WORKER.md
- Defines private Tailscale topology, app-level pairing/auth, least privilege, typed worker protocol, task flow, availability, failure handling, and implementation stages.

## Not implemented yet
- No Coordinator API, worker bridge, pairing/session lifecycle, worker heartbeat, task routing, or dual-PC execution code has been added.
- No physical Windows/Tailscale test; user hardware not currently available.
- Normal AI provider remains gated by licensing/authorization; no paid API fallback.
- Codex app-server remains local to Codex PC and must not be exposed to Coordinator/Web.

## Next code milestone
Implement coordinator-owned task service/API on Normal PC and typed worker protocol skeleton; then implement Codex Worker bridge with explicit local pairing approval and workspace allowlist. Keep remote mutations disabled until security tests pass.

## Safety invariants
- One authoritative queue on Normal PC; max 5 active tasks.
- No arbitrary shell, filesystem, or raw app-server endpoint over network.
- No silent offline dispatch or automatic replay of non-idempotent work.
- Worker can be revoked independently.
- Preserve 3D office scene and camera.