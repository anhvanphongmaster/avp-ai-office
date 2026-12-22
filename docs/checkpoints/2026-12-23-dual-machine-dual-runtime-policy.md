# Checkpoint — User-approved dual-machine / dual-runtime topology

Date: 2026-12-23
Repository: https://github.com/anhvanphongmaster/avp-ai-office

## User decision superseding earlier checkpoints
The user explicitly changed the previous consent-based primary/standby model. This checkpoint supersedes:
- `2026-12-22-tuan-codex-doan-chat-only.md`
- `2026-12-22-consent-based-two-pc-failover.md`
- the previous primary/standby role statements in `PROJECT-HANDOFF.md` and `TWO-PC-NAMING-CONVENTION.md`.

## Approved target behavior
- Both PCs are active simultaneously when both are online.
- NORMAL = ChatGPT signed-in account session. Default host: Doãn / PC 1 / ASUS K45VD. Failover host: Tuấn / PC 2 / Lenovo.
- CODEX = signed-in Codex app-server runtime. Default host: Tuấn / PC 2 / Lenovo. Failover host: Doãn / PC 1 / ASUS.
- If one PC is off/unavailable, the remaining PC hosts both runtime lanes after confirmed failure, readiness checks and state reconciliation.
- If both PCs are unavailable, execution pauses.
- On machine recovery, lane ownership returns through controlled failback after lease/fencing; never allow two active executors for the same lane.
- No OpenAI API-key or paid API fallback for NORMAL.
- Credentials and signed-in sessions remain local to each machine.
- Agents assigned to an unavailable runtime freeze at their current positions. Boss AI Core globe displays `!`. The separate overload warning for agents with more than three active tasks remains and must be distinguishable from disconnection.

## Safety requirements
- One durable logical task queue and authoritative scheduler.
- Independent exclusive lease + monotonically increasing fencing epoch for NORMAL and CODEX lanes.
- Heartbeat alone is insufficient; require grace window, repeated authenticated probes and runtime readiness.
- Reconcile durable state before takeover. Uncertain in-flight work becomes interrupted/needs_review and is not blindly replayed.
- A signed-in ChatGPT browser tab is not itself proof of a supported/authorized runtime. Do not extract cookies, scrape private endpoints, store passwords, or silently switch to API billing. Verify supported ChatGPT sign-in/authorization eligibility first.
- Private Tailscale only; no Funnel/public ingress, public port forwarding, arbitrary shell/filesystem endpoints or raw Codex app-server exposure.

## Repository baseline and validation
- Code branch: `feature/unified-control-plane-v1`.
- Exact baseline code HEAD: `e5b9d3a4a754b664a6359b33232a976194b9da1a`.
- Draft PR #12 remains open, draft and unmerged.
- Windows CI run #208 (`51113407226`) completed SUCCESS on the exact baseline SHA. This validates the existing bridge/task-store code only; it does not validate the new dual-runtime topology.
- New implementation branch created: `feature/dual-machine-runtime-orchestration-v1`, based on the exact baseline code branch.
- Documentation branch: `feature/two-pc-shared-load`.
- No application source changed in this checkpoint. No machine has been connected or tested in this turn. No Tailscale Serve configuration, runtime lease, replication, failover, failback, UI update or production deployment is claimed.

## Files
- New architecture contract: `docs/architecture/DUAL-RUNTIME-FAILOVER.md`.
- Updated machine naming convention: `docs/architecture/TWO-PC-NAMING-CONVENTION.md`.
- Updated project handoff: `docs/PROJECT-HANDOFF.md`.

## Next implementation order
1. Native typed runtime registry and status model for Doãn/Tuấn, with per-lane readiness.
2. Authenticated machine heartbeat and per-lane lease/fencing with stale-owner rejection.
3. Provider adapters: CODEX first; NORMAL only through a verified supported ChatGPT sign-in integration. No API-key fallback.
4. Read-only authenticated machine/runtime/task snapshot through the Desktop bridge.
5. Automatic lane failover/failback and recovery/duplicate-prevention tests.
6. Runtime Connection Center UI and confirmation dialogs.
7. Agent freeze + Boss AI Core warning + independent overload indicator.
8. Physical two-PC validation under both-online, either-PC-off, recovery and both-off conditions.

## Rollback
- Previous documented policy remains in the immutable checkpoint files listed above.
- Revert documentation-only commits on `feature/two-pc-shared-load` to restore the previous written policy.
- No production refs, machine settings or application runtime were changed.
