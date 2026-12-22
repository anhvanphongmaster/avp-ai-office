# Checkpoint — Dual-runtime routing policy module v1

Date: 2026-12-23

## Source milestone
- Implementation branch: `feature/dual-machine-runtime-orchestration-v1`.
- Exact PR #13 head: `9124ff6f3cb0ed9a937e9fd759c3e69d93b352be`.
- Draft PR #13: https://github.com/anhvanphongmaster/avp-ai-office/pull/13
- Base: `feature/unified-control-plane-validation-base-v7`; no merge.
- New source: `src-tauri/src/runtime_orchestrator.rs`.
- Registered as a native Rust module in `src-tauri/src/lib.rs`.

## Implemented in this milestone
- Explicit runtime lanes NORMAL and CODEX.
- Default ownership: NORMAL -> Doãn; CODEX -> Tuấn.
- When one machine is confirmed unavailable, the other may be selected for that lane only if online and that specific provider is READY.
- A remaining machine with both providers READY can host both lanes.
- Unknown machine health does not trigger automatic failover.
- Both machines unavailable pauses both lanes.
- Every candidate route marks that an exclusive lane lease/fencing check is mandatory before task dispatch.
- Eight unit tests cover both-online mapping, either-machine loss, one-machine dual hosting, unknown health, provider-not-ready fallback, both-offline pause and lease requirement.

## Verification status
- The PR head SHA is confirmed by GitHub PR metadata.
- No workflow run or combined status was returned for this exact SHA at checkpoint time. CI is therefore PENDING/NOT OBSERVED; do not claim compile or test success.
- The routing module is a deterministic policy layer only. It does not yet perform heartbeat, network discovery, authentication, distributed lease acquisition, task dispatch or replication.
- No ChatGPT NORMAL sign-in adapter, Runtime Connection Center UI, agent freeze, globe warning, physical machine connection, Tailscale Serve configuration, merge or deployment.

## Next
1. Wire authenticated machine heartbeats and readiness probes into native state.
2. Implement durable per-lane lease/fencing and stale-owner rejection across both PCs.
3. Integrate CODEX runtime lifecycle on both machines.
4. Verify supported ChatGPT sign-in integration for NORMAL; no API-key fallback.
5. Add authenticated machine/runtime/task snapshot to the bridge.
6. Implement controlled automatic failover/failback and tests.
7. Build Runtime Connection Center UI with confirmation dialogs.
8. Freeze agents and show Boss AI Core `!` on runtime loss; preserve the separate >3-task overload warning.
9. Run physical two-PC tests.

## Rollback
- Previous code baseline: `e5b9d3a4a754b664a6359b33232a976194b9da1a`.
- Revert the two source commits on `feature/dual-machine-runtime-orchestration-v1`; no production refs changed.
