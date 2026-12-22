# Two-PC Topology — Tuấn Primary + Doãn Approved Failover

Date: 2026-12-22
Status: User-confirmed topology with explicit, consent-based failover. Design documented; implementation not started.
Repository: anhvanphongmaster/avp-ai-office
Supersedes the earlier chat-only restriction for Doãn. The older normal-coordinator/Codex-worker topology remains historical and is not the selected design.

## Hardware

### PC 1 — ASUS K45VD, Doãn (standby/failover)
- Intel Core i5-3210M, 2.50 GHz
- 8 GB DDR3 RAM
- NVIDIA GeForce 610M 2 GB + Intel HD Graphics 4000
- PNY CS900 120 GB SSD (Windows reports 112 GB; 56 GB used)
- Windows 10

### PC 2 — Lenovo 20Q1S3RK00, Tuấn (primary)
- Intel Core i5-8365U
- 16 GB DDR4 2667 MHz
- Intel UHD Graphics 620
- Toshiba M.2 256 GB SSD (Windows reports 238 GB; 74 GB used)
- Windows 10; user confirmed Codex is installed/used here.

These are screenshot-observed specifications, not benchmarks. Before enabling failover, verify Windows build/edition, free disk, thermals, network, AVP runtime compatibility and Codex readiness on Doãn.

## Normal operation and authority
- Tuấn (PC 2) is the normal primary runtime and control plane.
- Exactly one logical global task queue and one active coordinator exist at any time.
- The active coordinator owns task IDs, admission, priority, assignment, cancellation, state transitions and final results.
- In normal mode, Tuấn owns that authority and runs AVP/Codex locally.
- Doãn (PC 1) is standby in normal operation. It does not run AVP tasks or Codex merely because it is powered on or connected.
- Doãn must not receive Tuấn's Codex credentials or coordinator secrets. Each machine uses its own local installation and authorization.

## Failure detection and consent-based failover
1. A client/independent monitor observes the primary's authenticated heartbeat and service health. A single missed heartbeat is not proof of failure.
2. Apply a bounded grace period and multiple health checks; distinguish network partition, temporary sleep/restart, application failure and machine outage where possible.
3. When the primary is verified unavailable, show the user a clear prompt: Switch to Doãn (PC 1), only if Doãn passes readiness checks; or stop AVP because neither machine is available.
4. Never switch automatically. No response or timeout means remain paused; it does not authorize failover.
5. Before Doãn takes authority, reconcile the latest durable task snapshot and mark uncertain in-flight tasks interrupted/needs_review; do not replay non-idempotent work automatically.
6. Use a single-writer lease plus monotonically increasing fencing epoch/token. The new coordinator must prove the previous authority is expired/revoked before accepting writes. A stale Tuấn process must be rejected if it returns after Doãn takes over.
7. If Doãn is not installed, authenticated, sufficiently provisioned or able to start the approved runtime, do not offer it as a usable target; offer stop/pause instead.
8. When Tuấn returns, do not silently switch back. Ask/perform a controlled handback after draining or pausing tasks and reconciling state.

## Doãn failover prerequisites
- Explicitly approved AVP runtime and (if required) Codex installation/sign-in on Doãn; this is not yet verified.
- Independent device identity and pairing; no copying Tuấn credentials.
- Encrypted, integrity-checked transfer/replication of task state.
- Exclusive coordinator lease/fencing and stale-primary rejection.
- Tests for network partition, abrupt shutdown, sleep/resume, duplicate task submission, cancellation during failover, stale process recovery and safe handback.
- PC 1 has 8 GB RAM and an older i5; do not assume it can sustain the same workload. Reduce concurrency or refuse takeover if readiness checks fail.

## Workload limits
- Existing admission pools remain Normal 5 + Codex 3 = 8 admitted tasks, not 8 simultaneous executions.
- Current known execution concurrency remains Normal 0 until an approved Normal runtime exists and Codex 1 under serialized app-server integration. Failover must not increase concurrency by creating a second queue.
- Preserve bounded waiting_capacity; do not silently auto-start tasks after a failover.
- No paid API fallback is authorized; provider eligibility/licensing remains a separate gate.

## Network and security
- Private Tailscale tailnet only.
- No Funnel, public port forwarding, public/LAN listener, public RDP, arbitrary shell/filesystem endpoint or raw Codex app-server proxy.
- Authenticate each machine independently. Pairing requires explicit approval; sessions are short-lived, scoped, revocable and replay-protected.
- Keep Codex credentials local to the machine that runs Codex.
- The user-facing Web/iPhone control surface must be able to display the outage prompt without depending solely on the failed primary.

## Acceptance criteria
- Tuấn is primary during normal operation.
- A transient heartbeat loss does not trigger failover.
- A verified primary outage produces a user confirmation prompt.
- Doãn cannot become coordinator without explicit approval and successful readiness checks.
- Exactly one active writer/queue authority exists, enforced by lease and fencing.
- No duplicate or automatic replay of uncertain non-idempotent work.
- User can choose to stop when both machines are unavailable.
- Return of Tuấn requires controlled handback; no automatic failback.
- Physical two-PC tests are recorded separately from CI.

## Current limitations
- This document records the approved direction only. Detection, prompt, standby runtime, replication, fencing, failover and handback are not implemented.
- Codex readiness and AVP runtime installation on Doãn are unverified.
- No physical failover or network-partition test has been performed.
- Preserve existing 3D office geometry, camera, agent positions/scales and movement.
