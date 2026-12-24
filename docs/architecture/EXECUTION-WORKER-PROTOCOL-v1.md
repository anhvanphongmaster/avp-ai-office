# Execution Worker — Process & Named Pipe Protocol v1

- Status: Partial implementation — bounded framing, JSON envelope validation, handshake state machine, and Worker lifecycle state machine are implemented with unit tests; no Windows Named Pipe transport, process launcher, pipe ACL, or runtime authentication integration exists
- Scope: Core-owned Worker process on Windows PC2
- Related decisions: ADR-001, ADR-005, ADR-006, ADR-007
- Non-goal: task execution, runtime adapters, database access, or UI changes

## 1. Process boundary

- Tauri Host is the Core process and the only authority allowed to create, supervise, stop, or replace the Worker.
- Worker is a separate child process launched by Core. It is not a Windows Service and does not start with Windows independently.
- Worker receives no database credentials and must never open the Core database directly.
- Worker performs only work explicitly dispatched by Core through the authenticated control channel and approved execution boundary.
- Worker must not accept tasks from the frontend, other local processes, or an unauthenticated pipe client.

## 2. Named Pipe ownership

- Core creates the local Named Pipe server before launching Worker.
- Pipe name is instance-scoped and unpredictable; never use a single globally reusable pipe endpoint as the only access control.
- Pipe access is restricted with an explicit Windows security descriptor to the current interactive user and SYSTEM. Do not grant access to Everyone or Authenticated Users.
- Core launches the child and records its OS process ID.
- After connection, Core obtains the connecting client PID with GetNamedPipeClientProcessId and requires an exact match with the spawned Worker PID.
- Worker obtains the server PID with GetNamedPipeServerProcessId and verifies it matches the parent Core PID supplied through a protected launch context; the value is not accepted as sole authentication.
- Both sides exchange protocol version, per-launch session ID and nonce before the channel becomes Ready. A failed or timed-out handshake closes the pipe and terminates that Worker attempt.
- Core must query GetNamedPipeClientProcessId before accepting each Worker handshake message and require an exact match with the spawned child PID. Worker must query GetNamedPipeServerProcessId and verify the actual Core PID.
- Pipe ACL plus OS-observed process-ID checks establish the local process identity boundary. The nonce echo binds the exchange to the fresh session and helps reject stale exchanges; it is not cryptographic proof of secret possession.
- If a cryptographic proof is required in a later revision, it must use a reviewed primitive and a secret established through a protected OS mechanism or inherited private handle. A nonce sent in clear on the same pipe is not a secret. Never treat a secret passed only in command-line arguments as authentication.

## 3. Framing and message envelope

- Transport: duplex byte-mode Named Pipe.
- Framing: 4-byte unsigned little-endian payload length followed by UTF-8 JSON.
- Maximum frame size: 1 MiB. Reject zero-length, oversized, malformed, unknown-version, and out-of-order messages.
- Every message carries: protocol_version, message_id, session_id, sequence, kind, and payload.
- Sequence numbers are strictly increasing per direction and session. Duplicate or stale sequence numbers close the session.
- No credentials, API keys, recovery phrases, or unrestricted prompt context may be placed in diagnostic logs.

## 4. Initial handshake

1. Core creates the pipe endpoint and launches exactly one Worker child.
2. Worker connects and sends WORKER_HELLO with its process metadata and the bootstrap session marker.
3. Core obtains the connected client PID from Windows, requires an exact match with the spawned Worker PID, validates the envelope and sends CORE_CHALLENGE with a fresh per-launch session ID and nonce.
4. Worker returns WORKER_PROOF with the same OS-observed PID, session ID and nonce echo.
5. Core re-queries the OS client PID, validates the PID and challenge echo, then sends SESSION_ACCEPTED.
6. Worker sends WORKER_READY. Core re-queries the OS client PID again and validates the final acknowledgement before the Worker can be marked Ready.

**Security distinction:** the current handshake state machine checks the OS-observed PID supplied by its caller and validates a fresh challenge echo. The nonce is sent to the Worker over the pipe, so echoing it is not proof of possession of a cryptographic secret. The actual local process identity check must be the Windows PID returned by the Named Pipe API together with the explicit pipe ACL. The state machine is not a substitute for the missing OS transport.

Until the pipe ACL, child-process identity checks, bounded transport, timeout handling and Windows integration tests are implemented, the Worker must not receive executable tasks.

## 5. Runtime messages

Initial control-plane message kinds:

- Core → Worker: PING, SHUTDOWN, CANCEL_ATTEMPT, EXECUTE_ATTEMPT, PAUSE, RESUME.
- Worker → Core: PONG, WORKER_STATUS, ATTEMPT_ACCEPTED, ATTEMPT_PROGRESS, ATTEMPT_RESULT, ATTEMPT_FAILED, WORKER_FATAL.

Every execution request includes an immutable attempt ID, selected runtime, Agent identity, policy/version references, execution-boundary assignment, scoped permissions, input/context references, and deadline. Core validates authorization before dispatch. Worker cannot expand the permission scope.

## 6. Supervision and failure policy

- Core owns the child process handle and continuously monitors process exit and pipe health.
- Heartbeat timeout, protocol violation, unexpected exit, or failed health check moves Worker to Degraded/Unavailable.
- On pipe loss, Worker must stop accepting new work and stop or safely checkpoint active work according to its execution boundary.
- Core reconciles uncertain side effects before any retry. No blind replay and no automatic runtime switch.
- Restart is bounded and policy-controlled; repeated failures leave the system in Recovery/Degraded state and require Owner-visible diagnostics.
- Core shutdown sends SHUTDOWN, waits for graceful exit, then terminates the child only after the configured grace period.
- Tray/background mode does not bypass approval gates or GUI-session requirements.

## 7. Acceptance tests before enabling task execution

- Worker starts only as a Core child and exits when Core exits.
- A separately launched Worker cannot connect or become Ready.
- A same-user unrelated process cannot impersonate the Worker by connecting to the pipe.
- Wrong PID, wrong nonce, unsupported protocol, malformed frame, oversized frame, replayed sequence, and handshake timeout are rejected.
- Core detects Worker crash and pipe disconnect.
- Worker does not accept tasks after Core disconnect.
- Shutdown is graceful; forced termination is bounded and logged.
- No task is dispatched before the full handshake and health check complete.

## 8. Implementation order and code status

1. **Framing codec — implemented, not yet connected to a pipe.** `src-tauri/src/protocol/framing.rs` reads/writes a 4-byte little-endian length followed by the payload, rejects empty payloads, and caps allocation at 1 MiB. Unit tests cover round-trip, boundaries, truncation, and consecutive frames.
2. **Message envelope validation — implemented, not yet connected to a transport.** `src-tauri/src/protocol/message.rs` validates protocol version 1, exact envelope fields, identifier shape, allowlisted message kinds, object payloads, and strict per-direction sequence order. Unit tests cover valid/invalid messages and replay/gap rejection.
3. **Handshake state machine — implemented, not connected to a pipe.** `src-tauri/src/protocol/handshake.rs` validates handshake phases, session ID, PID, challenge echo and exact payload fields. The caller must supply an OS-observed client PID from GetNamedPipeClientProcessId; no transport currently provides it.
4. **Worker lifecycle state machine — implemented, not connected to an OS child process.** `src-tauri/src/worker/supervisor.rs` models generations, startup, readiness, heartbeat timeout, bounded restarts, shutdown and the dispatch gate.
5. Implement the Windows Named Pipe server/client, restricted ACL, unpredictable endpoint, system-random session/nonce generation, Core-owned Worker launch and OS PID verification in both directions.
6. Connect framing, envelope validation, handshake and lifecycle supervisor to the duplex Named Pipe transport; implement heartbeat, process monitoring, graceful shutdown and bounded recovery.
7. **Task domain and permission policy — implemented as pure Core contracts, not yet connected to storage or Tool Gateway.** Task transitions enforce five active tasks, one GUI lease, explicit runtime selection, Owner review and revision attempt history. The policy engine returns role-based allow / Owner-approval / deny decisions but does not yet enforce execution.
8. Add Windows integration and fault-injection tests for ACL, wrong PID, challenge replay, malformed frames, disconnect, crash, heartbeat timeout and shutdown.
9. Only then connect Tool Gateway, runtime execution and Task Router.

**Current security boundary:** No Windows Named Pipe is created and no Worker executable is launched. The handshake state machine is not an authentication mechanism by itself; OS ACL and OS-observed PID checks are not yet wired. No task may be dispatched. No Worker execution capability or runtime permission enforcement is claimed operational.
