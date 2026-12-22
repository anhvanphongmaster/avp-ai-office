# Checkpoint — Two-PC typed Codex Worker protocol foundation

Date: 2026-12-22
Branch: feature/two-pc-coordinator-protocol
Latest commit: 3cdd10abc84aa3eef3aac2b5d1d32e20831ad0b9
Base: feature/desktop-task-store-phase1

## Implemented in this milestone
- Added `src-tauri/src/worker_protocol.rs` with a typed assignment envelope validator.
- Validation enforces exactly eight expected fields, bounded ASCII identifiers, one allowlisted operation (`codex.task.execute`), non-empty prompt capped at 16 KiB, and expiry within a 15-minute window.
- Added Rust unit tests for valid assignment, unknown operation, expired assignment, path-like workspace ID, oversized prompt, and unexpected/missing fields.
- Registered the module in `src-tauri/src/lib.rs`.

## Explicitly not implemented
- No HTTP listener, Tailscale Serve integration, pairing UI, device identity, session/token storage, request authentication, worker heartbeat, task dispatch, or Codex invocation through the worker protocol.
- Validator is currently an internal Rust module only. It does not expose a network command and does not execute an assignment.
- No local Rust build or Windows runtime test has been run in this environment.
- GitHub Actions returned no workflow run for the latest commit at checkpoint time; CI status is unverified.

## Security boundaries retained
- Codex app-server remains local to the Codex PC.
- No arbitrary shell operation or generic filesystem endpoint is allowed by the protocol validator.
- This protocol skeleton alone is not an authorization mechanism; future network ingress must authenticate and authorize before validation/dispatch.

## Next milestone
Implement Coordinator-owned queue service using the durable Task Store, then define authenticated pairing/session lifecycle and loopback-only worker bridge. Do not enable remote execution until Windows CI and security tests pass.

## Rollback
Previous commit on this feature branch: 0c3ef3f7badcd41b533755544fd4a89312e95749.