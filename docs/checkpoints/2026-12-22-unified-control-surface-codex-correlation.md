# Checkpoint — Unified control surface and Codex task correlation

## Metadata
- Date: 2026-12-22
- Implementation branch: `feature/unified-control-plane-v1`
- Base: `9ad296b688de617e96f05f098f33b7186b69f863`
- Implementation HEAD: `21e8011e9186e968e89aea9be4aabffe820cbb5f`
- Windows validation run #83: `51090106797`, in progress at checkpoint time.
- Documentation branch: `feature/two-pc-shared-load`
- No merge or production deployment.

## Implemented
1. Native task intent operations:
   - `desktop_tasks_prioritize`
   - `desktop_tasks_cancel`
   - Running cancellation becomes `cancel_requested`; direct running -> cancelled is rejected by transition validation.
   - Queued/waiting-capacity cancellation can become cancelled.
2. Desktop React task priority/cancel controls now call native intents for non-simulation tasks.
3. Existing `feature/phone-control-ui` client component and styles were brought into this same implementation branch and integrated into the Web app via a remote-control entry point.
   - UI uses private Tailscale HTTPS hostname, one-time pairing code entry, in-memory session token, health/state polling, create/priority/cancel API requests.
   - Added `cancel_requested` to remote task display vocabulary.
4. Codex runtime event correlation:
   - `codex_send_prompt` accepts optional AVP task ID.
   - Rust tracks the active AVP task ID and annotates Codex events with `avpTaskId`.
   - Webview now updates only the task correlated to the Codex turn; it no longer marks every running Codex task completed/failed from one event.
   - Turn cancellation outcome is reflected as cancelled only when the correlated task was cancellation-requested and Codex reports an interrupted/cancelled turn.

## CI history / current validation
- Earlier failures were diagnosed:
  - Rust formatting failures in the newly added methods.
  - A TypeScript JSX syntax error from the newly added Web entry button.
- Those issues were corrected in later commits.
- Latest implementation HEAD validation: Windows workflow run #83 `51090106797`, currently in progress. Do not claim green until this exact SHA passes frontend build, rustfmt and Windows Task Store tests.
- Older failed runs are historical and do not represent latest HEAD.

## Important remaining blockers
- The Desktop HTTP bridge is NOT implemented.
- Desktop pairing code generation, local approval UI, session verifier storage, token expiry/revocation, exact origin validation, CORS preflight, rate limiting, and protected HTTP endpoints are NOT implemented.
- PhoneControl client cannot yet successfully pair or control the Desktop. The UI is integrated, but it is not operational end-to-end.
- `desktop_tasks_update(task)` full-record renderer IPC still exists for lifecycle updates and startup recovery. Native runtime-only result/progress transitions are not fully isolated.
- Startup recovery is still renderer-driven.
- Codex task correlation now tags events but native Task Store still does not own all completion/failure transitions.
- No Supabase authoritative task replication, Tailscale Serve configuration, two-PC replication, lease/fencing, failover, or PC1 standby operation.
- No changes to 3D office scene, camera, agent movement, or production deployment.

## Next
1. Confirm CI run #83 passes; fix any remaining failures.
2. Finish native task lifecycle authority and startup recovery; remove renderer full-record update.
3. Implement loopback Desktop bridge on 127.0.0.1 with approved pairing/session/revocation and read-only endpoints first.
4. Add remote create/priority/cancel only after bridge security and idempotency tests.
5. Configure Tailscale Serve manually only after localhost bridge validation; never use Funnel/public ingress.
6. Test one shared queue from Web PC + iPhone while PC2 executes. Add PC1 standby only after lease/fencing is proven.

## Rollback
- Revert implementation branch to base `9ad296b688de617e96f05f098f33b7186b69f863`.
- Latest implementation commit: `21e8011e9186e968e89aea9be4aabffe820cbb5f`.
- PR #7 remains untouched and unmerged.
