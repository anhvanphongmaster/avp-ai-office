use std::time::{Duration, Instant};

pub const MAX_RESTARTS: u8 = 3;
pub const DEFAULT_HEARTBEAT_TIMEOUT: Duration = Duration::from_secs(15);

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum WorkerState {
    Dormant,
    Starting {
        generation: u64,
    },
    AwaitingHandshake {
        generation: u64,
        process_id: u32,
    },
    AwaitingHeartbeat {
        generation: u64,
        process_id: u32,
        session_id: String,
    },
    Ready {
        generation: u64,
        process_id: u32,
        session_id: String,
    },
    Degraded {
        generation: u64,
        reason: String,
    },
    Stopping {
        generation: u64,
    },
    Stopped,
}

impl WorkerState {
    fn name(&self) -> &'static str {
        match self {
            Self::Dormant => "dormant",
            Self::Starting { .. } => "starting",
            Self::AwaitingHandshake { .. } => "awaiting_handshake",
            Self::AwaitingHeartbeat { .. } => "awaiting_heartbeat",
            Self::Ready { .. } => "ready",
            Self::Degraded { .. } => "degraded",
            Self::Stopping { .. } => "stopping",
            Self::Stopped => "stopped",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SupervisorError {
    InvalidTransition {
        operation: &'static str,
        state: &'static str,
    },
    StaleGeneration {
        expected: u64,
        actual: u64,
    },
    InvalidProcessId,
    ProcessIdMismatch {
        expected: u32,
        actual: u32,
    },
    InvalidSessionId,
    SessionIdMismatch,
    RestartLimitReached {
        maximum: u8,
    },
    GenerationExhausted,
}

impl std::fmt::Display for SupervisorError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidTransition { operation, state } => {
                write!(formatter, "cannot {operation} while Worker is {state}")
            }
            Self::StaleGeneration { expected, actual } => write!(
                formatter,
                "stale Worker generation {actual}; current generation is {expected}"
            ),
            Self::InvalidProcessId => formatter.write_str("Worker process ID must be nonzero"),
            Self::ProcessIdMismatch { expected, actual } => write!(
                formatter,
                "Worker process ID mismatch: expected {expected}, received {actual}"
            ),
            Self::InvalidSessionId => formatter.write_str("Worker session ID is invalid"),
            Self::SessionIdMismatch => formatter.write_str("Worker session ID does not match"),
            Self::RestartLimitReached { maximum } => {
                write!(
                    formatter,
                    "Worker restart limit ({maximum}) has been reached"
                )
            }
            Self::GenerationExhausted => formatter.write_str("Worker generation counter exhausted"),
        }
    }
}

impl std::error::Error for SupervisorError {}

/// Core-owned Worker lifecycle gate.
///
/// This state machine does not perform OS process or pipe I/O. It is the
/// authority that the future process supervisor must update only after
/// checking the OS process ID and completing the authenticated handshake.
/// Task dispatch is permitted only while the authenticated session is fresh.
#[derive(Debug, Clone)]
pub struct WorkerSupervisor {
    state: WorkerState,
    generation: u64,
    restart_count: u8,
    heartbeat_timeout: Duration,
    last_heartbeat: Option<Instant>,
}

impl Default for WorkerSupervisor {
    fn default() -> Self {
        Self::new(DEFAULT_HEARTBEAT_TIMEOUT)
    }
}

impl WorkerSupervisor {
    pub fn new(heartbeat_timeout: Duration) -> Self {
        Self {
            state: WorkerState::Dormant,
            generation: 0,
            restart_count: 0,
            heartbeat_timeout,
            last_heartbeat: None,
        }
    }

    pub fn state(&self) -> &WorkerState {
        &self.state
    }

    pub fn restart_count(&self) -> u8 {
        self.restart_count
    }

    /// Begins one process-start attempt. The initial start is not counted as
    /// a restart; later starts are bounded by MAX_RESTARTS.
    pub fn begin_start(&mut self) -> Result<u64, SupervisorError> {
        match &self.state {
            WorkerState::Dormant => {}
            WorkerState::Degraded { .. } | WorkerState::Stopped => {
                if self.restart_count >= MAX_RESTARTS {
                    return Err(SupervisorError::RestartLimitReached {
                        maximum: MAX_RESTARTS,
                    });
                }
                self.restart_count += 1;
            }
            _ => {
                return Err(SupervisorError::InvalidTransition {
                    operation: "start",
                    state: self.state.name(),
                });
            }
        }

        self.generation = self
            .generation
            .checked_add(1)
            .ok_or(SupervisorError::GenerationExhausted)?;
        self.last_heartbeat = None;
        self.state = WorkerState::Starting {
            generation: self.generation,
        };
        Ok(self.generation)
    }

    pub fn process_spawned(
        &mut self,
        generation: u64,
        process_id: u32,
    ) -> Result<(), SupervisorError> {
        self.check_generation(generation)?;
        if process_id == 0 {
            return Err(SupervisorError::InvalidProcessId);
        }
        if !matches!(&self.state, WorkerState::Starting { .. }) {
            return Err(self.invalid_transition("record process spawn"));
        }

        self.state = WorkerState::AwaitingHandshake {
            generation,
            process_id,
        };
        Ok(())
    }

    /// Completes the PID-bound session handshake but keeps dispatch closed
    /// until the first PING/PONG round-trip has been validated.
    pub fn handshake_accepted(
        &mut self,
        generation: u64,
        process_id: u32,
        session_id: String,
    ) -> Result<(), SupervisorError> {
        self.check_generation(generation)?;
        let expected_process_id = match &self.state {
            WorkerState::AwaitingHandshake { process_id, .. } => *process_id,
            _ => return Err(self.invalid_transition("accept handshake")),
        };

        if process_id != expected_process_id {
            return Err(SupervisorError::ProcessIdMismatch {
                expected: expected_process_id,
                actual: process_id,
            });
        }
        if !valid_session_id(&session_id) {
            return Err(SupervisorError::InvalidSessionId);
        }

        self.last_heartbeat = None;
        self.state = WorkerState::AwaitingHeartbeat {
            generation,
            process_id,
            session_id,
        };
        Ok(())
    }

    /// The first validated heartbeat moves AwaitingHeartbeat to Ready. Later
    /// heartbeats refresh the same dispatch lease.
    pub fn record_heartbeat(
        &mut self,
        generation: u64,
        process_id: u32,
        session_id: &str,
        now: Instant,
    ) -> Result<(), SupervisorError> {
        self.check_generation(generation)?;
        let (expected_process_id, expected_session_id) = match &self.state {
            WorkerState::AwaitingHeartbeat {
                process_id,
                session_id,
                ..
            }
            | WorkerState::Ready {
                process_id,
                session_id,
                ..
            } => (*process_id, session_id.clone()),
            _ => return Err(self.invalid_transition("record heartbeat")),
        };

        if process_id != expected_process_id {
            return Err(SupervisorError::ProcessIdMismatch {
                expected: expected_process_id,
                actual: process_id,
            });
        }
        if session_id != expected_session_id {
            return Err(SupervisorError::SessionIdMismatch);
        }

        self.last_heartbeat = Some(now);
        self.state = WorkerState::Ready {
            generation,
            process_id,
            session_id: expected_session_id,
        };
        Ok(())
    }

    /// Moves a stale or failed Worker out of Ready. This is a hard dispatch
    /// barrier: no attempt may be sent while the Worker is degraded.
    pub fn check_heartbeat(&mut self, now: Instant) -> bool {
        if !matches!(&self.state, WorkerState::Ready { .. }) {
            return false;
        }

        let stale = self.last_heartbeat.map_or(true, |last| {
            now.saturating_duration_since(last) > self.heartbeat_timeout
        });

        if stale {
            let generation = self.generation;
            self.last_heartbeat = None;
            self.state = WorkerState::Degraded {
                generation,
                reason: "heartbeat_timeout".to_owned(),
            };
        }
        !stale
    }

    pub fn record_failure(
        &mut self,
        generation: u64,
        reason: impl Into<String>,
    ) -> Result<(), SupervisorError> {
        self.check_generation(generation)?;
        if !matches!(
            &self.state,
            WorkerState::Starting { .. }
                | WorkerState::AwaitingHandshake { .. }
                | WorkerState::AwaitingHeartbeat { .. }
                | WorkerState::Ready { .. }
        ) {
            return Err(self.invalid_transition("record failure"));
        }

        let reason = reason.into();
        let safe_reason = reason.chars().take(512).collect::<String>();
        self.last_heartbeat = None;
        self.state = WorkerState::Degraded {
            generation,
            reason: if safe_reason.is_empty() {
                "unspecified_failure".to_owned()
            } else {
                safe_reason
            },
        };
        Ok(())
    }

    pub fn begin_shutdown(&mut self) -> Result<(), SupervisorError> {
        if matches!(&self.state, WorkerState::Dormant | WorkerState::Stopped) {
            return Err(self.invalid_transition("begin shutdown"));
        }

        self.last_heartbeat = None;
        self.state = WorkerState::Stopping {
            generation: self.generation,
        };
        Ok(())
    }

    pub fn shutdown_complete(&mut self) -> Result<(), SupervisorError> {
        if !matches!(&self.state, WorkerState::Stopping { .. }) {
            return Err(self.invalid_transition("complete shutdown"));
        }

        self.state = WorkerState::Stopped;
        Ok(())
    }

    pub fn can_dispatch_at(&self, now: Instant) -> bool {
        matches!(&self.state, WorkerState::Ready { .. })
            && self
                .last_heartbeat
                .is_some_and(|last| now.saturating_duration_since(last) <= self.heartbeat_timeout)
    }

    fn check_generation(&self, actual: u64) -> Result<(), SupervisorError> {
        if actual != self.generation {
            return Err(SupervisorError::StaleGeneration {
                expected: self.generation,
                actual,
            });
        }
        Ok(())
    }

    fn invalid_transition(&self, operation: &'static str) -> SupervisorError {
        SupervisorError::InvalidTransition {
            operation,
            state: self.state.name(),
        }
    }
}

fn valid_session_id(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 128
        && value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
}

#[cfg(test)]
mod tests {
    use super::{SupervisorError, WorkerState, WorkerSupervisor, MAX_RESTARTS};
    use std::time::{Duration, Instant};

    fn start_waiting_for_handshake(supervisor: &mut WorkerSupervisor) -> (u64, u32) {
        let generation = supervisor.begin_start().unwrap();
        supervisor.process_spawned(generation, 4200).unwrap();
        (generation, 4200)
    }

    #[test]
    fn dispatch_is_blocked_until_first_heartbeat_is_validated() {
        let now = Instant::now();
        let mut supervisor = WorkerSupervisor::default();

        let (generation, process_id) = start_waiting_for_handshake(&mut supervisor);
        assert!(!supervisor.can_dispatch_at(now));

        supervisor
            .handshake_accepted(generation, process_id, "session-01".to_owned())
            .unwrap();
        assert!(!supervisor.can_dispatch_at(now));

        supervisor
            .record_heartbeat(generation, process_id, "session-01", now)
            .unwrap();
        assert!(supervisor.can_dispatch_at(now));
    }

    #[test]
    fn rejects_a_process_id_that_does_not_match_the_spawned_child() {
        let now = Instant::now();
        let mut supervisor = WorkerSupervisor::default();
        let (generation, _) = start_waiting_for_handshake(&mut supervisor);

        assert_eq!(
            supervisor.handshake_accepted(generation, 9999, "session-01".to_owned()),
            Err(SupervisorError::ProcessIdMismatch {
                expected: 4200,
                actual: 9999,
            })
        );
        assert!(!supervisor.can_dispatch_at(now));
    }

    #[test]
    fn rejects_invalid_session_ids() {
        let now = Instant::now();
        let mut supervisor = WorkerSupervisor::default();
        let (generation, process_id) = start_waiting_for_handshake(&mut supervisor);

        assert_eq!(
            supervisor.handshake_accepted(generation, process_id, "bad session".to_owned()),
            Err(SupervisorError::InvalidSessionId)
        );
    }

    #[test]
    fn heartbeat_check_never_reports_a_non_ready_worker_as_healthy() {
        let now = Instant::now();
        let mut supervisor = WorkerSupervisor::default();

        assert!(!supervisor.check_heartbeat(now));
        let generation = supervisor.begin_start().unwrap();
        assert!(!supervisor.check_heartbeat(now));
        assert!(matches!(
            supervisor.state(),
            WorkerState::Starting { generation: active } if *active == generation
        ));
    }

    #[test]
    fn heartbeat_timeout_degrades_worker_and_closes_dispatch_gate() {
        let started = Instant::now();
        let mut supervisor = WorkerSupervisor::new(Duration::from_secs(5));
        let (generation, process_id) = start_waiting_for_handshake(&mut supervisor);
        supervisor
            .handshake_accepted(generation, process_id, "session-01".to_owned())
            .unwrap();
        assert!(!supervisor.can_dispatch_at(started));
        supervisor
            .record_heartbeat(generation, process_id, "session-01", started)
            .unwrap();

        let stale = started + Duration::from_secs(6);
        assert!(!supervisor.check_heartbeat(stale));
        assert!(!supervisor.can_dispatch_at(stale));
        assert!(matches!(
            supervisor.state(),
            WorkerState::Degraded { reason, .. } if reason == "heartbeat_timeout"
        ));
    }

    #[test]
    fn heartbeat_must_match_both_process_and_session() {
        let now = Instant::now();
        let mut supervisor = WorkerSupervisor::default();
        let (generation, process_id) = start_waiting_for_handshake(&mut supervisor);
        supervisor
            .handshake_accepted(generation, process_id, "session-01".to_owned())
            .unwrap();

        assert_eq!(
            supervisor.record_heartbeat(generation, 9999, "session-01", now),
            Err(SupervisorError::ProcessIdMismatch {
                expected: process_id,
                actual: 9999,
            })
        );
        assert_eq!(
            supervisor.record_heartbeat(generation, process_id, "session-02", now),
            Err(SupervisorError::SessionIdMismatch)
        );
    }

    #[test]
    fn stale_generation_cannot_reactivate_a_replaced_worker() {
        let now = Instant::now();
        let mut supervisor = WorkerSupervisor::default();
        let (old_generation, _) = start_waiting_for_handshake(&mut supervisor);
        supervisor
            .record_failure(old_generation, "worker exited")
            .unwrap();

        let new_generation = supervisor.begin_start().unwrap();
        assert_ne!(old_generation, new_generation);
        assert_eq!(
            supervisor.handshake_accepted(old_generation, 4200, "old-session".to_owned()),
            Err(SupervisorError::StaleGeneration {
                expected: new_generation,
                actual: old_generation,
            })
        );
    }

    #[test]
    fn restart_attempts_are_bounded() {
        let mut supervisor = WorkerSupervisor::default();
        for restart in 0..=MAX_RESTARTS {
            let generation = supervisor.begin_start().unwrap();
            supervisor
                .record_failure(generation, "simulated process failure")
                .unwrap();
            assert_eq!(supervisor.restart_count(), restart);
        }

        assert_eq!(
            supervisor.begin_start(),
            Err(SupervisorError::RestartLimitReached {
                maximum: MAX_RESTARTS
            })
        );
    }

    #[test]
    fn shutdown_disables_dispatch_until_process_exit_is_confirmed() {
        let now = Instant::now();
        let mut supervisor = WorkerSupervisor::default();
        let (generation, process_id) = start_waiting_for_handshake(&mut supervisor);
        supervisor
            .handshake_accepted(generation, process_id, "session-01".to_owned())
            .unwrap();
        assert!(!supervisor.can_dispatch_at(now));
        supervisor
            .record_heartbeat(generation, process_id, "session-01", now)
            .unwrap();
        assert!(supervisor.can_dispatch_at(now));

        supervisor.begin_shutdown().unwrap();
        assert!(!supervisor.can_dispatch_at(now));
        supervisor.shutdown_complete().unwrap();
        assert_eq!(supervisor.state(), &WorkerState::Stopped);
    }
}
