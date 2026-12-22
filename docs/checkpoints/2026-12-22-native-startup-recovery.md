# Checkpoint — Native Task Store startup recovery

## Metadata
- Date: 2026-12-22
- Code branch: `feature/unified-control-plane-v1`
- Previous code HEAD: `4a9e27c267a381e67b0bae5d91d32f6b95867446`
- New code HEAD: `0128415811f23ead78691673bd9d05690c463151`
- Base reference: `9ad296b688de617e96f05f098f33b7186b69f863`
- Windows CI run #86: `51090430306`, SUCCESS for the previous HEAD `4a9e27c267a381e67b0bae5d91d32f6b95867446`; it does NOT validate the new recovery changes.
- New HEAD CI: not yet observed.
- No merge, deployment, Tailscale Serve/Funnel, or production changes.

## Implemented
- Moved crash recovery for persisted `running` and `cancel_requested` tasks into `DesktopTaskStore::open`.
- Recovery now transitions those in-flight tasks to `interrupted`, appends an explicit recovery note, validates the state transition, and persists a new snapshot before the native store becomes available to the renderer.
- Recovery snapshot uses a new revision after the highest existing snapshot revision; it does not overwrite the prior snapshot.
- Removed renderer-side startup recovery mapping and the renderer call to `desktop_tasks_update` from the startup load path.
- Added a Windows-only regression test covering both `running` and `cancel_requested` recovery, durable reopen, and idempotent subsequent reopen.

## Verification
- Re-fetched the code files after writes and confirmed the native recovery path exists.
- Re-fetched `src/App.tsx` and confirmed the startup recovery block no longer calls `desktop_tasks_update`.
- Existing CI run #86 passed frontend build, Rust formatting, and Windows Task Store tests on the prior code HEAD only.
- The new code HEAD has not yet passed CI. Do not call this milestone CI-green until a run for `0128415811f23ead78691673bd9d05690c463151` passes.
- No physical Desktop restart test was performed.

## Remaining limitations
- Renderer-facing `desktop_tasks_update(task)` still exists for non-startup lifecycle changes and still allows a full task record to be submitted. This remains a major authority-boundary gap.
- Renderer persistence still attempts full-record updates; native runtime does not yet own all claim/progress/completion/failure transitions.
- Task create still accepts a full record rather than a narrow prompt/mode/idempotency contract.
- No loopback HTTP bridge, pairing approval, session lifecycle, origin validation, rate limiting, or remote task endpoints.
- No Supabase shared queue, Tailscale Serve, PC-to-PC replication, lease/fencing, or failover.
- PhoneControl is UI/client only and is not operational end-to-end.
- No changes to the 3D office, camera, agents, or production website.

## Next
1. Obtain Windows CI for the exact new HEAD and fix any failures.
2. Replace renderer full-record lifecycle updates with narrow intent commands and private native runtime callbacks.
3. Move task creation to native-generated identity/timestamps and idempotency keys.
4. Add tests proving renderer cannot mark tasks running/completed/failed or alter result/progress by submitting JSON.
5. Only after the native task authority boundary is sound, implement the authenticated loopback bridge, then Tailscale Serve.

## Rollback
- Previous code HEAD: `4a9e27c267a381e67b0bae5d91d32f6b95867446`
- New code HEAD: `0128415811f23ead78691673bd9d05690c463151`
- Roll back the code branch to the previous HEAD if the recovery change fails validation. Documentation remains an immutable audit record.
