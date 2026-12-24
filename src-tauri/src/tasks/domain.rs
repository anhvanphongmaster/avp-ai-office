use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::fmt;

pub const MAX_ACTIVE_TASKS: usize = 5;
pub const MAX_PLAN_TASKS: usize = 5;
const MAX_DESCRIPTION_CHARACTERS: usize = 20_000;
const MAX_ID_CHARACTERS: usize = 128;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RequiredCapability {
    TextOnly,
    LocalFiles,
    CodeWorkspace,
    WindowsGui,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlannedWorkItem {
    pub title: String,
    pub description: String,
    pub agent_id: String,
    pub reason: String,
    pub required_capability: RequiredCapability,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentPlan {
    pub title: String,
    pub summary: String,
    pub tasks: Vec<PlannedWorkItem>,
}

const VALID_AGENT_IDS: [&str; 9] = [
    "executive",
    "ceo",
    "research-data",
    "research",
    "content",
    "media",
    "customer",
    "technology",
    "social",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TaskPriority {
    Normal,
    High,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TaskStatus {
    Queued,
    Running,
    AwaitingReview,
    Accepted,
    Rejected,
    RevisionRequested,
    Cancelled,
    Failed,
}

impl TaskStatus {
    pub fn is_active(self) -> bool {
        matches!(
            self,
            Self::Queued | Self::Running | Self::AwaitingReview | Self::RevisionRequested
        )
    }

    pub fn is_terminal(self) -> bool {
        matches!(
            self,
            Self::Accepted | Self::Rejected | Self::Cancelled | Self::Failed
        )
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RuntimeKind {
    CodexLocal,
    OpenAiApi,
    /// Deterministic Task Service test execution. Never invokes an AI provider.
    Simulation,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RuntimePreference {
    Auto,
    OpenAiApi,
    CodexLocal,
    Simulation,
}

impl Default for RuntimePreference {
    fn default() -> Self {
        Self::Auto
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AttemptStatus {
    Running,
    Succeeded,
    Failed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OwnerDecision {
    Accept,
    Reject,
    RequestRevision,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ExecutionAttempt {
    pub id: String,
    pub runtime: RuntimeKind,
    pub status: AttemptStatus,
    #[serde(default)]
    pub error_message: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Task {
    pub id: String,
    pub description: String,
    pub agent_id: String,
    /// Transparent explanation for the initial deterministic CEO routing decision.
    #[serde(default)]
    pub routing_reason: Option<String>,
    pub priority: TaskPriority,
    /// Owner-selected runtime preference. Old SQLite task payloads default to Auto.
    #[serde(default)]
    pub runtime_preference: RuntimePreference,
    /// Latest Worker output awaiting Owner review.
    #[serde(default)]
    pub execution_output: Option<String>,
    /// CEO plan identity shared by its child tasks. A CEO plan task points to itself.
    #[serde(default)]
    pub plan_id: Option<String>,
    #[serde(default)]
    pub plan_title: Option<String>,
    #[serde(default)]
    pub plan_summary: Option<String>,
    #[serde(default)]
    pub plan_step: Option<u8>,
    #[serde(default)]
    pub plan_total: Option<u8>,
    #[serde(default)]
    pub required_capability: Option<RequiredCapability>,
    /// Explains why a task is queued when its required adapter is unavailable.
    #[serde(default)]
    pub blocked_reason: Option<String>,
    pub created_order: u64,
    /// Monotonic optimistic-concurrency revision assigned by the repository.
    pub revision: u64,
    pub requires_gui: bool,
    pub status: TaskStatus,
    pub attempts: Vec<ExecutionAttempt>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TaskDomainError {
    InvalidTaskId,
    InvalidAttemptId,
    InvalidDescription,
    UnknownAgent(String),
    InvalidCreatedOrder,
    ActiveTaskCapacityReached {
        maximum: usize,
    },
    GuiLeaseBusy,
    InvalidTransition {
        current: TaskStatus,
        action: &'static str,
    },
    MissingExecutionAttempt,
    DuplicateAttemptId,
}

impl fmt::Display for TaskDomainError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidTaskId => formatter.write_str("task ID is invalid"),
            Self::InvalidAttemptId => formatter.write_str("execution attempt ID is invalid"),
            Self::InvalidDescription => {
                formatter.write_str("task description is empty or too long")
            }
            Self::UnknownAgent(agent) => write!(formatter, "unknown Agent ID: {agent}"),
            Self::InvalidCreatedOrder => {
                formatter.write_str("task creation order must be greater than zero")
            }
            Self::ActiveTaskCapacityReached { maximum } => {
                write!(formatter, "active task capacity reached ({maximum})")
            }
            Self::GuiLeaseBusy => {
                formatter.write_str("the exclusive GUI session is already in use")
            }
            Self::InvalidTransition { current, action } => {
                write!(formatter, "cannot {action} while task is {current:?}")
            }
            Self::MissingExecutionAttempt => {
                formatter.write_str("task has no execution attempt to update")
            }
            Self::DuplicateAttemptId => {
                formatter.write_str("execution attempt ID must be unique within a task")
            }
        }
    }
}

impl std::error::Error for TaskDomainError {}

impl Task {
    /// Creates a validated queued task. Persistence and capacity reservation
    /// are performed by the repository-backed Task Service.
    pub fn queue(
        id: impl Into<String>,
        description: impl Into<String>,
        agent_id: impl Into<String>,
        priority: TaskPriority,
        created_order: u64,
        requires_gui: bool,
    ) -> Result<Self, TaskDomainError> {
        let id = id.into();
        let description = description.into();
        let agent_id = agent_id.into();

        validate_identifier(&id).map_err(|_| TaskDomainError::InvalidTaskId)?;

        if description.trim().is_empty() || description.chars().count() > MAX_DESCRIPTION_CHARACTERS
        {
            return Err(TaskDomainError::InvalidDescription);
        }

        if !VALID_AGENT_IDS.contains(&agent_id.as_str()) {
            return Err(TaskDomainError::UnknownAgent(agent_id));
        }

        if created_order == 0 {
            return Err(TaskDomainError::InvalidCreatedOrder);
        }

        Ok(Self {
            id,
            description,
            agent_id,
            routing_reason: None,
            priority,
            runtime_preference: RuntimePreference::Auto,
            execution_output: None,
            plan_id: None,
            plan_title: None,
            plan_summary: None,
            plan_step: None,
            plan_total: None,
            required_capability: None,
            blocked_reason: None,
            created_order,
            revision: 0,
            requires_gui,
            status: TaskStatus::Queued,
            attempts: Vec::new(),
        })
    }

    /// Starts the first execution attempt using exactly one selected runtime.
    /// There is deliberately no implicit runtime fallback or retry path.
    pub fn start_attempt(
        &mut self,
        attempt_id: impl Into<String>,
        runtime: RuntimeKind,
        active_gui_leases: usize,
    ) -> Result<(), TaskDomainError> {
        self.start_attempt_from(
            TaskStatus::Queued,
            attempt_id.into(),
            runtime,
            active_gui_leases,
            "start an execution attempt",
        )
    }

    /// Starts a new attempt only after the Owner explicitly requested revision.
    /// Previous attempts remain in history and are never overwritten.
    pub fn start_revision_attempt(
        &mut self,
        attempt_id: impl Into<String>,
        runtime: RuntimeKind,
        active_gui_leases: usize,
    ) -> Result<(), TaskDomainError> {
        self.start_attempt_from(
            TaskStatus::RevisionRequested,
            attempt_id.into(),
            runtime,
            active_gui_leases,
            "start a revision attempt",
        )
    }

    pub fn attempts(&self) -> &[ExecutionAttempt] {
        &self.attempts
    }

    pub fn latest_attempt(&self) -> Option<&ExecutionAttempt> {
        self.attempts.last()
    }

    fn start_attempt_from(
        &mut self,
        expected_status: TaskStatus,
        attempt_id: String,
        runtime: RuntimeKind,
        active_gui_leases: usize,
        action: &'static str,
    ) -> Result<(), TaskDomainError> {
        if self.status != expected_status {
            return Err(TaskDomainError::InvalidTransition {
                current: self.status,
                action,
            });
        }

        validate_gui_lease(self.requires_gui, active_gui_leases)?;
        validate_identifier(&attempt_id).map_err(|_| TaskDomainError::InvalidAttemptId)?;

        if self.attempts.iter().any(|attempt| attempt.id == attempt_id) {
            return Err(TaskDomainError::DuplicateAttemptId);
        }

        self.attempts.push(ExecutionAttempt {
            id: attempt_id,
            runtime,
            status: AttemptStatus::Running,
            error_message: None,
        });
        self.status = TaskStatus::Running;
        Ok(())
    }

    /// Execution success is not Owner acceptance.
    pub fn mark_execution_succeeded(&mut self) -> Result<(), TaskDomainError> {
        self.ensure_running("complete execution")?;
        let attempt = self
            .attempts
            .last_mut()
            .ok_or(TaskDomainError::MissingExecutionAttempt)?;
        if attempt.status != AttemptStatus::Running {
            return Err(TaskDomainError::MissingExecutionAttempt);
        }
        attempt.status = AttemptStatus::Succeeded;
        self.status = TaskStatus::AwaitingReview;
        Ok(())
    }

    /// Failures are terminal here. A later retry requires a separate,
    /// explicitly authorized service operation after side-effect reconciliation.
    /// Returns a failed task to the queue only after an explicit Owner retry.
    /// The previous attempts and output remain available for audit and revision context.
    pub fn retry_failed(&mut self) -> Result<(), TaskDomainError> {
        if self.status != TaskStatus::Failed {
            return Err(TaskDomainError::InvalidTransition {
                current: self.status,
                action: "retry a failed task",
            });
        }
        if self
            .attempts
            .last()
            .is_none_or(|attempt| attempt.status != AttemptStatus::Failed)
        {
            return Err(TaskDomainError::MissingExecutionAttempt);
        }
        self.status = TaskStatus::Queued;
        Ok(())
    }

    pub fn mark_execution_failed(&mut self) -> Result<(), TaskDomainError> {
        self.ensure_running("fail execution")?;
        let attempt = self
            .attempts
            .last_mut()
            .ok_or(TaskDomainError::MissingExecutionAttempt)?;
        if attempt.status != AttemptStatus::Running {
            return Err(TaskDomainError::MissingExecutionAttempt);
        }
        attempt.status = AttemptStatus::Failed;
        self.status = TaskStatus::Failed;
        Ok(())
    }

    pub fn apply_owner_decision(&mut self, decision: OwnerDecision) -> Result<(), TaskDomainError> {
        if self.status != TaskStatus::AwaitingReview {
            return Err(TaskDomainError::InvalidTransition {
                current: self.status,
                action: "apply an Owner review decision",
            });
        }

        self.status = match decision {
            OwnerDecision::Accept => TaskStatus::Accepted,
            OwnerDecision::Reject => TaskStatus::Rejected,
            OwnerDecision::RequestRevision => TaskStatus::RevisionRequested,
        };
        Ok(())
    }

    /// Assigns a queued task to a declared Agent. Running tasks cannot be reassigned.
    pub fn assign_agent(&mut self, agent_id: impl Into<String>) -> Result<(), TaskDomainError> {
        if self.status != TaskStatus::Queued {
            return Err(TaskDomainError::InvalidTransition {
                current: self.status,
                action: "assign a queued task to an Agent",
            });
        }
        let agent_id = agent_id.into();
        if !VALID_AGENT_IDS.contains(&agent_id.as_str()) {
            return Err(TaskDomainError::UnknownAgent(agent_id));
        }
        self.agent_id = agent_id;
        Ok(())
    }

    /// Changes priority only while a task is waiting in the queue.
    pub fn change_priority(&mut self, priority: TaskPriority) -> Result<(), TaskDomainError> {
        if self.status != TaskStatus::Queued {
            return Err(TaskDomainError::InvalidTransition {
                current: self.status,
                action: "change task priority",
            });
        }
        self.priority = priority;
        Ok(())
    }

    pub fn cancel_queued(&mut self) -> Result<(), TaskDomainError> {
        if self.status != TaskStatus::Queued {
            return Err(TaskDomainError::InvalidTransition {
                current: self.status,
                action: "cancel a queued task",
            });
        }
        self.status = TaskStatus::Cancelled;
        Ok(())
    }

    fn ensure_running(&self, action: &'static str) -> Result<(), TaskDomainError> {
        if self.status != TaskStatus::Running {
            return Err(TaskDomainError::InvalidTransition {
                current: self.status,
                action,
            });
        }
        Ok(())
    }
}

pub fn validate_admission(active_task_count: usize) -> Result<(), TaskDomainError> {
    if active_task_count >= MAX_ACTIVE_TASKS {
        return Err(TaskDomainError::ActiveTaskCapacityReached {
            maximum: MAX_ACTIVE_TASKS,
        });
    }
    Ok(())
}

pub fn validate_gui_lease(
    requires_gui: bool,
    active_gui_leases: usize,
) -> Result<(), TaskDomainError> {
    if requires_gui && active_gui_leases > 0 {
        return Err(TaskDomainError::GuiLeaseBusy);
    }
    Ok(())
}

/// High priority first; FIFO is preserved within each priority.
pub fn compare_queue_order(left: &Task, right: &Task) -> Ordering {
    let priority_rank = |priority| match priority {
        TaskPriority::High => 0_u8,
        TaskPriority::Normal => 1_u8,
    };

    priority_rank(left.priority)
        .cmp(&priority_rank(right.priority))
        .then_with(|| left.created_order.cmp(&right.created_order))
        .then_with(|| left.id.cmp(&right.id))
}

fn validate_identifier(value: &str) -> Result<(), ()> {
    if value.is_empty()
        || value.len() > MAX_ID_CHARACTERS
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
    {
        return Err(());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{
        compare_queue_order, validate_admission, validate_gui_lease, AttemptStatus, OwnerDecision,
        RuntimeKind, Task, TaskDomainError, TaskPriority, TaskStatus, MAX_ACTIVE_TASKS,
    };

    fn task(id: &str, priority: TaskPriority, created_order: u64, requires_gui: bool) -> Task {
        Task::queue(
            id,
            "Prepare the requested report",
            "content",
            priority,
            created_order,
            requires_gui,
        )
        .unwrap()
    }

    #[test]
    fn accepts_only_declared_agent_ids() {
        let error = Task::queue(
            "task-1",
            "Do work",
            "unknown-agent",
            TaskPriority::Normal,
            1,
            false,
        )
        .unwrap_err();

        assert_eq!(
            error,
            TaskDomainError::UnknownAgent("unknown-agent".to_owned())
        );
    }

    #[test]
    fn rejects_blank_descriptions_and_invalid_ids() {
        assert_eq!(
            Task::queue("task-1", "  ", "content", TaskPriority::Normal, 1, false),
            Err(TaskDomainError::InvalidDescription)
        );
        assert_eq!(
            Task::queue(
                "bad id",
                "Do work",
                "content",
                TaskPriority::Normal,
                1,
                false
            ),
            Err(TaskDomainError::InvalidTaskId)
        );
    }

    #[test]
    fn enforces_five_active_tasks() {
        assert!(validate_admission(MAX_ACTIVE_TASKS - 1).is_ok());
        assert_eq!(
            validate_admission(MAX_ACTIVE_TASKS),
            Err(TaskDomainError::ActiveTaskCapacityReached {
                maximum: MAX_ACTIVE_TASKS
            })
        );
    }

    #[test]
    fn allows_one_gui_task_and_rejects_a_second_lease() {
        assert!(validate_gui_lease(false, 1).is_ok());
        assert!(validate_gui_lease(true, 0).is_ok());
        assert_eq!(
            validate_gui_lease(true, 1),
            Err(TaskDomainError::GuiLeaseBusy)
        );
    }

    #[test]
    fn assignment_requires_a_declared_agent_and_queued_state() {
        let mut item = task("task-assign", TaskPriority::Normal, 1, false);
        item.assign_agent("research-data").unwrap();
        assert_eq!(item.agent_id, "research-data");
        assert_eq!(
            item.assign_agent("unknown-agent"),
            Err(TaskDomainError::UnknownAgent("unknown-agent".to_owned()))
        );
        item.start_attempt("attempt-1", RuntimeKind::CodexLocal, 0)
            .unwrap();
        assert!(matches!(
            item.assign_agent("executive"),
            Err(TaskDomainError::InvalidTransition { .. })
        ));
    }

    #[test]
    fn high_priority_precedes_normal_and_keeps_fifo() {
        let mut queue = vec![
            task("normal-1", TaskPriority::Normal, 1, false),
            task("high-2", TaskPriority::High, 3, false),
            task("high-1", TaskPriority::High, 2, false),
            task("normal-2", TaskPriority::Normal, 4, false),
        ];
        queue.sort_by(compare_queue_order);

        let order: Vec<&str> = queue.iter().map(|item| item.id.as_str()).collect();
        assert_eq!(order, ["high-1", "high-2", "normal-1", "normal-2"]);
    }

    #[test]
    fn execution_success_waits_for_owner_acceptance() {
        let mut item = task("task-1", TaskPriority::Normal, 1, false);
        item.start_attempt("attempt-1", RuntimeKind::CodexLocal, 0)
            .unwrap();

        assert_eq!(item.status, TaskStatus::Running);
        assert_eq!(
            item.latest_attempt().unwrap().runtime,
            RuntimeKind::CodexLocal
        );

        item.mark_execution_succeeded().unwrap();
        assert_eq!(item.status, TaskStatus::AwaitingReview);
        assert_eq!(
            item.latest_attempt().unwrap().status,
            AttemptStatus::Succeeded
        );

        item.apply_owner_decision(OwnerDecision::Accept).unwrap();
        assert_eq!(item.status, TaskStatus::Accepted);
    }

    #[test]
    fn rejects_owner_review_before_execution_success() {
        let mut item = task("task-1", TaskPriority::Normal, 1, false);
        assert_eq!(
            item.apply_owner_decision(OwnerDecision::Accept),
            Err(TaskDomainError::InvalidTransition {
                current: TaskStatus::Queued,
                action: "apply an Owner review decision"
            })
        );
    }

    #[test]
    fn failed_attempt_is_not_automatically_retried_or_switched() {
        let mut item = task("task-1", TaskPriority::Normal, 1, false);
        item.start_attempt("attempt-1", RuntimeKind::OpenAiApi, 0)
            .unwrap();
        item.mark_execution_failed().unwrap();

        assert_eq!(item.status, TaskStatus::Failed);
        assert_eq!(
            item.latest_attempt().unwrap().runtime,
            RuntimeKind::OpenAiApi
        );
        assert_eq!(item.latest_attempt().unwrap().status, AttemptStatus::Failed);
        assert!(matches!(
            item.start_attempt("attempt-2", RuntimeKind::CodexLocal, 0),
            Err(TaskDomainError::InvalidTransition {
                current: TaskStatus::Failed,
                ..
            })
        ));
    }

    #[test]
    fn owner_can_request_revision_without_marking_task_accepted() {
        let mut item = task("task-1", TaskPriority::Normal, 1, false);
        item.start_attempt("attempt-1", RuntimeKind::CodexLocal, 0)
            .unwrap();
        item.mark_execution_succeeded().unwrap();
        item.apply_owner_decision(OwnerDecision::RequestRevision)
            .unwrap();

        assert_eq!(item.status, TaskStatus::RevisionRequested);
        assert!(item.status.is_active());
        assert!(!item.status.is_terminal());
    }

    #[test]
    fn revision_attempt_appends_history_without_overwriting_previous_attempt() {
        let mut item = task("task-1", TaskPriority::Normal, 1, false);
        item.start_attempt("attempt-1", RuntimeKind::CodexLocal, 0)
            .unwrap();
        item.mark_execution_succeeded().unwrap();
        item.apply_owner_decision(OwnerDecision::RequestRevision)
            .unwrap();

        item.start_revision_attempt("attempt-2", RuntimeKind::OpenAiApi, 0)
            .unwrap();
        assert_eq!(item.status, TaskStatus::Running);
        assert_eq!(item.attempts().len(), 2);
        assert_eq!(item.attempts()[0].id, "attempt-1");
        assert_eq!(item.attempts()[0].status, AttemptStatus::Succeeded);
        assert_eq!(item.attempts()[1].id, "attempt-2");
        assert_eq!(item.attempts()[1].runtime, RuntimeKind::OpenAiApi);
        assert_eq!(item.attempts()[1].status, AttemptStatus::Running);
    }

    #[test]
    fn revision_attempt_requires_owner_revision_request_and_unique_id() {
        let mut item = task("task-1", TaskPriority::Normal, 1, false);
        assert_eq!(
            item.start_revision_attempt("attempt-1", RuntimeKind::CodexLocal, 0),
            Err(TaskDomainError::InvalidTransition {
                current: TaskStatus::Queued,
                action: "start a revision attempt"
            })
        );

        item.start_attempt("attempt-1", RuntimeKind::CodexLocal, 0)
            .unwrap();
        item.mark_execution_succeeded().unwrap();
        item.apply_owner_decision(OwnerDecision::RequestRevision)
            .unwrap();

        assert_eq!(
            item.start_revision_attempt("attempt-1", RuntimeKind::OpenAiApi, 0),
            Err(TaskDomainError::DuplicateAttemptId)
        );
    }

    #[test]
    fn only_queued_tasks_can_be_cancelled() {
        let mut item = task("task-1", TaskPriority::Normal, 1, false);
        item.cancel_queued().unwrap();
        assert_eq!(item.status, TaskStatus::Cancelled);
        assert!(item.status.is_terminal());
    }
}
