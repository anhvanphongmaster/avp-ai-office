# Checkpoint — Unified control plane implementation follow-up

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Base: `9ad296b688de617e96f05f098f33b7186b69f863`
- Current HEAD: `4a9e27c267a381e67b0bae5d91d32f6b95867446`
- Latest Windows validation for HEAD: run `51090430306`, queued at checkpoint time.
- Prior Windows run `51090106797` failed only at rustfmt after frontend build succeeded; formatting has since been corrected. This does not establish current HEAD pass.
- No merge, no production deployment.

## Work now present in code
- Native task priority/cancel intent commands.
- Running task cancellation cannot transition directly to cancelled; it must first enter `cancel_requested`.
- Desktop task controls call native intent APIs for non-simulation tasks.
- Existing PhoneControl UI/client has been integrated into the Web app and uses the same remote control surface on desktop browser and iPhone browser.
- Remote client supports health/state, pairing exchange, task create, priority, cancel, and offline/session states, but these endpoints still await the Desktop bridge implementation.
- Codex send command accepts an optional AVP task ID; native event reader tags events with `avpTaskId`; frontend only updates the correlated Codex task, not all running Codex tasks.
- A task that was cancel_requested is marked cancelled only when its correlated Codex turn reports an interrupted/cancelled outcome.

## Remaining blockers
- No Desktop loopback HTTP bridge yet.
- No Desktop-generated pairing code / local approval UI / session token store / revoke / expiry / origin validation / rate limiting.
- Phone/Web remote client is integrated but cannot pair or operate end-to-end.
- Renderer-facing full-record `desktop_tasks_update(task)` remains and still permits lifecycle mutations outside a native-only runtime callback boundary.
- Startup recovery remains renderer-driven.
- No Supabase shared task projection, Tailscale Serve, PC-to-PC replication, single-writer lease/fencing, or failover.
- No production changes to Web 3D scene or deployment.

## Next actions
1. Confirm run `51090430306` passes on exact HEAD.
2. Implement Desktop loopback bridge and explicit pairing/approval/revocation, beginning with read-only health/state.
3. Add idempotent task create and native priority/cancel endpoints with security tests.
4. Remove renderer full-record lifecycle update and move startup recovery into native service.
5. Configure Tailscale Serve only after loopback bridge and auth pass; no Funnel.
6. Test one shared task queue from Web PC and iPhone while PC2 is primary. PC1 remains approved standby only after lease/fencing is implemented.

## Rollback
- Base SHA: `9ad296b688de617e96f05f098f33b7186b69f863`
- Current HEAD: `4a9e27c267a381e67b0bae5d91d32f6b95867446`
- PR #7 remains untouched and unmerged.
