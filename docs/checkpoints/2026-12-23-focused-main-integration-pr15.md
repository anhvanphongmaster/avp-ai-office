# Checkpoint — focused production integration PR #15

- Date: 2026-12-23 (Asia/Ho_Chi_Minh).
- Repository: `anhvanphongmaster/avp-ai-office`.
- PR: https://github.com/anhvanphongmaster/avp-ai-office/pull/15
- Branch: `integration/runtime-foundation-from-main`, based directly on current production main.
- Base SHA: `2ab682bd901fe8b7faf05a54f7842efd7ca4511c`.
- Integration commit: `d0d05a785dcc940a41cbde2a7b377e737d0e2e88`.
- PR state at checkpoint: open, draft, mergeable true; CI had not yet reported runs/statuses.
- Integration method: one commit with 24 staging paths layered onto the exact main tree. Main-only files and the current production 3D office scene are preserved.
- Included: Windows desktop workflow; task-service Phase 1/2 contracts and implementation; native bridge, remote access manager, runtime orchestrator, task store; PhoneControl component; security review and prior checkpoints.
- Deliberately not copied: staging `src/App.tsx` and `src/styles.css`. These overlap with newer production Boss/modal UI and visual changes. Runtime Connection Center UI remains a separate focused port.
- Not proven: real two-PC pairing, signed-in ChatGPT runtime, cross-PC task execution, distributed leases, failover/failback, or physical Tailscale validation.
- Safety: keep remote task-control disabled until authenticated pairing, per-operation authorization, replay/idempotency, lifecycle and physical-device tests pass. NORMAL remains unavailable without an approved signed-in ChatGPT adapter. No automatic failover.
- Next: run Windows CI, frontend build, Rust formatting and tests on the exact PR head; fix failures before merge. Do not deploy based only on a mergeable flag.
- Rollback: close PR #15; production main remains untouched until merge.
