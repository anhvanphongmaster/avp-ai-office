# Execution Worker — Process & Named Pipe Protocol v1

- Status: Partial implementation — Windows Core-owned child launch, restricted Named Pipe transport, handshake, PING/PONG heartbeat and bounded shutdown are wired in source; task execution, Task Service, authorization enforcement and runtime adapters are not implemented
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
- **Implemented in the transport module:** the pipe server builds an explicit protected DACL granting access to SYSTEM and the current user's SID, rejects remote clients, uses a random per-instance pipe name and has a bounded accept wait. Do not grant access to Everyone or Authenticated Users.
- Core must launch the child and record its OS process ID before calling the server accept method.
- **Implemented in the transport API:** the server reads the connected client PID with GetNamedPipeClientProcessId and checks it against the spawned Worker PID.
- **Implemented in the transport API:** the Worker-side connector reads GetNamedPipeServerProcessId and checks it against the expected Core PID supplied at launch.
- **Implemented in PipeConnection:** every inbound message is followed by a fresh GetNamedPipeClientProcessId/GetNamedPipeServerProcessId query on the live handle before the message is processed; the connection does not trust a cached peer PID.
- **Wired in the current Core runtime:** Core creates the pipe before child launch, stores the Child handle/PID, accepts only that PID and the Worker validates the actual server PID on connect. The Tauri setup starts the supervisor automatically.
- **Wired in the current Core runtime:** the pipe factory generates the per-launch session ID and 256-bit nonce through BCryptGenRandom; Core and Worker run bounded handshake reads.
- Core re-queries GetNamedPipeClientProcessId before processing each inbound Worker message, including HELLO, PROOF, READY and PONG, and requires an exact match with the spawned child PID. Worker re-queries GetNamedPipeServerProcessId before processing each inbound Core message and requires an exact match with the expected Core PID.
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

1. Core creates the pipe endpoint and security descriptor before it launches the Worker child.
2. Core launches the same desktop executable in private --avp-execution-worker mode, passing only pipe name, expected Core PID and per-launch session ID.
3. Worker connects, validates the actual Named Pipe server PID through GetNamedPipeServerProcessId and sends WORKER_HELLO with its process metadata and the bootstrap session marker.
4. Core accepts the connection only if GetNamedPipeClientProcessId matches the PID of its spawned child, then validates HELLO and sends CORE_CHALLENGE with the per-launch session ID and nonce.
5. Worker returns WORKER_PROOF with its PID, session ID and nonce echo. Core validates the message on the accepted PID-bound connection and sends SESSION_ACCEPTED.
6. Worker sends WORKER_READY; Core validates the final message and its connection PID before moving the Worker supervisor to the handshake-complete state.
7. Core sends PING and marks Worker health ready only after it receives a matching PONG with the expected session, sequence, ping sequence and Worker PID.

**Security distinction:** the current handshake state machine checks the OS-observed PID supplied by its caller and validates a fresh challenge echo. The nonce is sent to the Worker over the pipe, so echoing it is not proof of possession of a cryptographic secret. The actual local process identity check is the Windows PID re-queried from the live Named Pipe handle before each inbound message, together with the explicit pipe ACL. The handshake methods also verify the PID claimed in the JSON payload. The state machine is not a substitute for the OS transport.

Core now launches and supervises a Worker control process in source, but task execution remains disabled until Windows fault-injection tests, Task Service, permission enforcement, Tool Gateway and a reviewed execution boundary are complete.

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
- Worker is assigned to a private Windows Job Object with JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE. If Core terminates unexpectedly and its final Job Object handle closes, Windows terminates the Worker child.
- The desktop close callback prevents immediate window destruction, signals shutdown and joins the supervisor on a background thread; the UI thread is not blocked by pipe/heartbeat waits.
- Tray/background mode does not bypass approval gates or GUI-session requirements.

## 7. Acceptance tests before enabling task execution

- Worker starts only as a Core child and exits when Core exits.
- A separately launched Worker cannot connect or become Ready.
- A same-user unrelated process cannot impersonate the Worker by connecting to the pipe.
- Wrong PID, wrong nonce, unsupported protocol, malformed frame, oversized frame, replayed sequence, and handshake timeout are rejected.
- Core detects Worker crash and pipe disconnect.
- Worker does not accept tasks after Core disconnect.
- Shutdown is graceful; forced termination is bounded and logged.
- Closing the Core's final Job Object handle terminates the Worker child even if Core exits without running its Rust Drop path.
- No task is dispatched before the full handshake and health check complete.

## 8. Implementation order and code status

1. **Framing codec — implemented and used by the pipe transport.** `src-tauri/src/protocol/framing.rs` reads/writes a 4-byte little-endian length followed by the payload, rejects empty payloads, caps allocation at 1 MiB and has boundary/truncation tests.
2. **Message envelope validation — implemented and used by the pipe transport.** `src-tauri/src/protocol/message.rs` validates protocol version 1, exact envelope fields, identifier shape, allowlisted message kinds, object payloads and strict per-direction sequence order.
3. **Windows Named Pipe transport — implemented in source.** `src-tauri/src/protocol/windows_pipe.rs` creates a unique local-only server endpoint, applies a DACL for the current user and SYSTEM, rejects remote clients, generates session/nonce material with BCryptGenRandom, bounds accept/connect/read waits, checks client/server PIDs through Windows APIs and frames JSON messages.
4. **Worker private process entrypoint — implemented in source.** `src-tauri/src/main.rs` routes the private --avp-execution-worker switch to `src-tauri/src/worker/process.rs`; that process connects to Core, completes the Worker-side handshake and handles only PING/PONG and SHUTDOWN.
5. **Core-owned process supervisor — implemented in source.** `src-tauri/src/worker/runtime.rs` starts from Tauri setup, creates the pipe before spawning the child, captures the child handle/PID, assigns the child to a kill-on-close Job Object, completes the Core-side handshake, revalidates the live pipe PID for every inbound message, checks heartbeat and process exit, limits restarts, and gracefully shuts down/joins on a background thread when the window closes.
6. **Worker lifecycle state machine — implemented and used by the supervisor.** `src-tauri/src/worker/supervisor.rs` models generations, startup, handshake readiness, heartbeat timeout, bounded restarts, shutdown and the dispatch gate.
7. **Task domain and permission policy — implemented as pure Core contracts, not yet connected to storage or Tool Gateway.** Task transitions enforce five active tasks, one GUI lease, explicit runtime selection, Owner review and revision attempt history. The policy engine returns role-based allow / Owner-approval / deny decisions but does not yet enforce execution.
8. **Current functional boundary — Worker control channel only.** No EXECUTE_ATTEMPT handler exists; no task is dispatched. Worker is considered healthy only after a matching PONG heartbeat. Core health panel explicitly keeps task execution locked.
9. **Not implemented:** persistent Task Repository/Task Service, database schema/migrations, Tool Gateway, Owner approval tickets/workflow, sandbox, runtime adapters (Codex Local/OpenAI API), Task Router and end-to-end UI event/history/artifact connection.
10. Add Windows fault-injection tests for same-user impersonation, stale/replayed challenges, malformed/oversized frames, disconnect during each handshake phase, Worker crash, restart cap, shutdown timeout and GUI-session behavior. Perform interactive PC2 verification after CI succeeds.

**Current security and verification boundary:** The Core↔Worker control channel and process lifecycle are wired in source; no task execution or AI runtime is enabled. The nonce echo is not cryptographic proof of secret possession; local identity relies on the protected pipe ACL and repeated OS-observed client/server PID checks. Current branch HEAD `22d2b9d` is undergoing Windows validation; no successful result for that exact HEAD has been recorded yet, and no interactive test on PC2 has been performed.
