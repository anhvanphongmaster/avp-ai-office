# Execution Worker — Process & Named Pipe Protocol v1

- Status: Design baseline for implementation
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
- Both sides exchange protocol version, per-launch nonce, and role identity before the channel becomes Ready. A failed or timed-out handshake closes the pipe and terminates that Worker attempt.
- Pipe ACL plus OS process-ID checks establish the local process boundary; the nonce prevents stale-session replay. The protocol must not treat a secret passed only in command-line arguments as authentication.

## 3. Framing and message envelope

- Transport: duplex byte-mode Named Pipe.
- Framing: 4-byte unsigned little-endian payload length followed by UTF-8 JSON.
- Maximum frame size: 1 MiB. Reject zero-length, oversized, malformed, unknown-version, and out-of-order messages.
- Every message carries: protocol_version, message_id, session_id, sequence, kind, and payload.
- Sequence numbers are strictly increasing per direction and session. Duplicate or stale sequence numbers close the session.
- No credentials, API keys, recovery phrases, or unrestricted prompt context may be placed in diagnostic logs.

## 4. Initial handshake

1. Core creates the pipe endpoint and launches exactly one Worker child.
2. Worker connects and sends WORKER_HELLO with supported protocol versions and its process metadata.
3. Core verifies the OS client PID against the child PID, validates the protocol, and sends CORE_CHALLENGE with a fresh session nonce.
4. Worker returns WORKER_PROOF bound to the nonce and session metadata.
5. Core validates the proof and sends SESSION_ACCEPTED.
6. Worker sends WORKER_READY; only then does Core mark the Worker Ready.

The proof construction must use a reviewed cryptographic primitive and a secret established through a protected OS mechanism or inherited private handle. Do not invent a custom hash/MAC scheme. Until this is implemented, the Worker must not receive executable tasks.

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

## 8. Implementation order

1. Implement pipe ACL, instance-scoped endpoint, child launch, and OS PID verification.
2. Implement versioned handshake using a reviewed cryptographic primitive.
3. Implement framed protocol parser with strict size and sequence validation.
4. Implement Worker Supervisor state machine and health/heartbeat.
5. Implement graceful shutdown and bounded crash recovery.
6. Add Windows integration tests and fault-injection tests.
7. Only then connect Tool Gateway and runtime execution.

Until all acceptance tests pass on Windows, this protocol is a design contract only; no Worker execution capability is claimed operational.
