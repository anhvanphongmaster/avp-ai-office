use super::domain::{
    compare_queue_order, validate_admission, AgentPlan, OwnerDecision, PlannedWorkItem,
    RequiredCapability, RuntimeKind, RuntimePreference, Task, TaskDomainError, TaskPriority,
    TaskStatus, MAX_ACTIVE_TASKS, MAX_PLAN_TASKS,
};
use super::routing::route_owner_task;
use serde::{Deserialize, Serialize};
use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TaskRepositoryError {
    Conflict,
    Storage(String),
}

impl fmt::Display for TaskRepositoryError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Conflict => formatter.write_str("task repository reported a conflicting write"),
            Self::Storage(message) => write!(formatter, "task repository failed: {message}"),
        }
    }
}

impl std::error::Error for TaskRepositoryError {}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum TaskEventKind {
    Created,
    AgentAssigned {
        from_agent_id: String,
        to_agent_id: String,
    },
    PriorityChanged {
        priority: TaskPriority,
    },
    AttemptStarted {
        attempt_id: String,
        runtime: RuntimeKind,
    },
    ExecutionSucceeded {
        attempt_id: String,
    },
    ExecutionFailed {
        attempt_id: String,
        #[serde(default)]
        error_message: Option<String>,
    },
    ExecutionRetryRequested {
        previous_attempt_id: String,
    },
    OwnerDecisionApplied {
        decision: OwnerDecision,
    },
    AgentPlanApproved {
        created_task_ids: Vec<String>,
    },
    Cancelled,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TaskEvent {
    pub task_id: String,
    pub task_revision: u64,
    pub sequence: u64,
    pub kind: TaskEventKind,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TaskServiceError {
    Domain(TaskDomainError),
    Repository(TaskRepositoryError),
    TaskNotFound(String),
    DuplicateAttemptId,
    SimulationNotSelected,
    UnsupportedRuntimeRequirements,
    InvalidRepositorySequence,
    RevisionExhausted,
    InvalidAgentPlan(String),
}

impl fmt::Display for TaskServiceError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Domain(error) => write!(formatter, "{error}"),
            Self::Repository(error) => write!(formatter, "{error}"),
            Self::TaskNotFound(task_id) => write!(formatter, "task {task_id} was not found"),
            Self::DuplicateAttemptId => {
                formatter.write_str("execution attempt ID is already used by another task")
            }
            Self::SimulationNotSelected => {
                formatter.write_str("simulation execution is allowed only for tasks explicitly created in Simulation/Test mode")
            }
            Self::UnsupportedRuntimeRequirements => {
                formatter.write_str("the selected runtime cannot satisfy this task's GUI-control requirement")
            }
            Self::InvalidRepositorySequence => {
                formatter.write_str("task repository returned an invalid event sequence")
            }
            Self::RevisionExhausted => formatter.write_str("task revision counter is exhausted"),
            Self::InvalidAgentPlan(message) => write!(formatter, "CEO Agent plan is invalid: {message}"),
        }
    }
}

impl std::error::Error for TaskServiceError {}

impl From<TaskDomainError> for TaskServiceError {
    fn from(error: TaskDomainError) -> Self {
        Self::Domain(error)
    }
}

/// Transaction-scoped operations required by the application service.
///
/// Implementations must keep all operations in one transaction. A successful
/// transaction must commit all task mutations and events together; any error
/// must roll the entire transaction back. The production adapter must also
/// serialize capacity and GUI-lease admission across concurrent Core calls.
pub trait TaskRepositoryTransaction {
    fn list_tasks(&mut self) -> Result<Vec<Task>, TaskRepositoryError>;
    fn find_task(&mut self, task_id: &str) -> Result<Option<Task>, TaskRepositoryError>;
    fn insert_task(&mut self, task: Task) -> Result<(), TaskRepositoryError>;
    /// Compare-and-swap update against the previously read aggregate version.
    fn update_task(
        &mut self,
        task: Task,
        expected_revision: u64,
    ) -> Result<(), TaskRepositoryError>;
    fn next_created_order(&mut self) -> Result<u64, TaskRepositoryError>;
    fn next_event_sequence(&mut self, task_id: &str) -> Result<u64, TaskRepositoryError>;
    fn append_event(&mut self, event: TaskEvent) -> Result<(), TaskRepositoryError>;
    fn list_events(&mut self, task_id: &str) -> Result<Vec<TaskEvent>, TaskRepositoryError>;
}

/// Repository boundary. The production desktop adapter is SQLite, owned by Core.
pub trait TaskRepository: Send + Sync {
    fn transaction<T, F>(&self, operation: F) -> Result<T, TaskServiceError>
    where
        F: FnOnce(&mut dyn TaskRepositoryTransaction) -> Result<T, TaskServiceError>;
}

pub struct TaskService<R: TaskRepository> {
    repository: R,
}

impl<R: TaskRepository> TaskService<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub fn create_task(
        &self,
        task_id: impl Into<String>,
        description: impl Into<String>,
        agent_id: impl Into<String>,
        priority: TaskPriority,
        requires_gui: bool,
    ) -> Result<Task, TaskServiceError> {
        self.create_task_with_runtime(
            task_id,
            description,
            agent_id,
            priority,
            requires_gui,
            RuntimePreference::Auto,
        )
    }

    pub fn create_task_with_runtime(
        &self,
        task_id: impl Into<String>,
        description: impl Into<String>,
        agent_id: impl Into<String>,
        priority: TaskPriority,
        requires_gui: bool,
        runtime_preference: RuntimePreference,
    ) -> Result<Task, TaskServiceError> {
        let task_id = task_id.into();
        let description = description.into();
        let agent_id = agent_id.into();
        validate_runtime_requirements(runtime_preference, requires_gui)?;

        self.repository.transaction(|transaction| {
            let existing = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;
            let active_count = existing
                .iter()
                .filter(|task| task.status.is_active())
                .count();
            validate_admission(active_count)?;
            let created_order = transaction
                .next_created_order()
                .map_err(TaskServiceError::Repository)?;
            let mut task = Task::queue(
                task_id,
                description,
                agent_id,
                priority,
                created_order,
                requires_gui,
            )?;
            task.runtime_preference = runtime_preference;
            transaction
                .insert_task(task.clone())
                .map_err(TaskServiceError::Repository)?;
            append_event(transaction, &task, TaskEventKind::Created)?;
            Ok(task)
        })
    }

    /// Creates an Owner task, records its arrival, then automatically routes it
    /// to a specialist using the transparent first-pass routing rules.
    pub fn create_owner_task(
        &self,
        task_id: impl Into<String>,
        description: impl Into<String>,
        priority: TaskPriority,
        requires_gui: bool,
        runtime_preference: RuntimePreference,
    ) -> Result<Task, TaskServiceError> {
        let task_id = task_id.into();
        let description = description.into();
        validate_runtime_requirements(runtime_preference, requires_gui)?;
        let route = route_owner_task(&description);

        self.repository.transaction(|transaction| {
            let existing = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;
            let active_count = existing
                .iter()
                .filter(|task| task.status.is_active())
                .count();
            validate_admission(active_count)?;

            let created_order = transaction
                .next_created_order()
                .map_err(TaskServiceError::Repository)?;
            let mut task = Task::queue(
                task_id,
                description,
                "ceo",
                priority,
                created_order,
                requires_gui,
            )?;
            task.runtime_preference = runtime_preference;

            transaction
                .insert_task(task.clone())
                .map_err(TaskServiceError::Repository)?;
            append_event(transaction, &task, TaskEventKind::Created)?;

            let from_agent_id = task.agent_id.clone();
            task.assign_agent(route.agent_id)?;
            task.routing_reason = Some(route.reason);
            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::AgentAssigned {
                    from_agent_id,
                    to_agent_id: task.agent_id.clone(),
                },
            )?;
            Ok(task)
        })
    }

    /// Persists a completed CEO planning turn as a normal, auditable Task
    /// awaiting Owner review. Planning is performed by the OpenAI adapter in
    /// Core; no child work is dispatched before the Owner approves this record.
    pub fn create_ceo_plan_task(
        &self,
        task_id: impl Into<String>,
        description: impl Into<String>,
        plan: AgentPlan,
        priority: TaskPriority,
        runtime_preference: RuntimePreference,
        attempt_id: impl Into<String>,
    ) -> Result<Task, TaskServiceError> {
        let task_id = task_id.into();
        let description = description.into();
        let attempt_id = attempt_id.into();
        validate_agent_plan(&plan)?;
        let plan_json = serde_json::to_string(&plan).map_err(|error| {
            TaskServiceError::Repository(TaskRepositoryError::Storage(error.to_string()))
        })?;

        self.repository.transaction(|transaction| {
            let existing = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;
            let active_count = existing
                .iter()
                .filter(|task| task.status.is_active())
                .count();
            validate_admission(active_count)?;

            let created_order = transaction
                .next_created_order()
                .map_err(TaskServiceError::Repository)?;
            let mut task =
                Task::queue(task_id, description, "ceo", priority, created_order, false)?;
            task.runtime_preference = runtime_preference;
            task.plan_id = Some(task.id.clone());
            task.plan_title = Some(plan.title.clone());
            task.plan_summary = Some(plan.summary.clone());
            task.plan_step = Some(0);
            task.plan_total = Some(plan.tasks.len() as u8);

            transaction
                .insert_task(task.clone())
                .map_err(TaskServiceError::Repository)?;
            append_event(transaction, &task, TaskEventKind::Created)?;

            task.start_attempt(attempt_id.clone(), RuntimeKind::OpenAiApi, 0)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::AttemptStarted {
                    attempt_id: attempt_id.clone(),
                    runtime: RuntimeKind::OpenAiApi,
                },
            )?;
            task.mark_execution_succeeded()?;
            task.execution_output = Some(plan_json);
            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::ExecutionSucceeded { attempt_id },
            )?;
            Ok(task)
        })
    }

    /// Revises a CEO plan after explicit Owner feedback. The Owner decision,
    /// new attempt and replacement plan are committed atomically; a failed
    /// planning API request never mutates the reviewed plan.
    pub fn revise_ceo_plan_task(
        &self,
        task_id: &str,
        plan: AgentPlan,
        attempt_id: impl Into<String>,
    ) -> Result<Task, TaskServiceError> {
        let attempt_id = attempt_id.into();
        validate_agent_plan(&plan)?;
        let plan_json = serde_json::to_string(&plan).map_err(|error| {
            TaskServiceError::Repository(TaskRepositoryError::Storage(error.to_string()))
        })?;

        self.repository.transaction(|transaction| {
            let tasks = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;
            if tasks
                .iter()
                .flat_map(|task| task.attempts())
                .any(|attempt| attempt.id == attempt_id)
            {
                return Err(TaskServiceError::DuplicateAttemptId);
            }
            let mut task = transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))?;
            if task.agent_id != "ceo" || task.status != TaskStatus::AwaitingReview {
                return Err(TaskServiceError::InvalidAgentPlan(
                    "chỉ kế hoạch CEO đang chờ Owner duyệt mới được yêu cầu sửa".to_owned(),
                ));
            }

            task.apply_owner_decision(OwnerDecision::RequestRevision)?;
            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::OwnerDecisionApplied {
                    decision: OwnerDecision::RequestRevision,
                },
            )?;

            let mut task = task;
            task.start_revision_attempt(attempt_id.clone(), RuntimeKind::OpenAiApi, 0)?;
            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::AttemptStarted {
                    attempt_id: attempt_id.clone(),
                    runtime: RuntimeKind::OpenAiApi,
                },
            )?;

            let mut task = task;
            task.mark_execution_succeeded()?;
            task.execution_output = Some(plan_json.clone());
            task.plan_title = Some(plan.title.clone());
            task.plan_summary = Some(plan.summary.clone());
            task.plan_total = Some(plan.tasks.len() as u8);
            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::ExecutionSucceeded { attempt_id },
            )?;
            Ok(task)
        })
    }

    /// Converts an Owner-approved CEO plan into specialist tasks in one SQLite
    /// transaction. Unsupported capabilities remain queued with an explicit
    /// blocker; they are never silently run by a weaker runtime.
    pub fn approve_ceo_plan(
        &self,
        plan_task_id: &str,
        child_task_ids: Vec<String>,
    ) -> Result<Vec<Task>, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut plan_task = transaction
                .find_task(plan_task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(plan_task_id.to_owned()))?;
            if plan_task.agent_id != "ceo" || plan_task.status != TaskStatus::AwaitingReview {
                return Err(TaskServiceError::InvalidAgentPlan(
                    "chỉ kế hoạch CEO đang chờ Owner duyệt mới được phân công".to_owned(),
                ));
            }
            let plan_json = plan_task.execution_output.as_deref().ok_or_else(|| {
                TaskServiceError::InvalidAgentPlan("bản ghi kế hoạch không có nội dung".to_owned())
            })?;
            let plan: AgentPlan = serde_json::from_str(plan_json).map_err(|error| {
                TaskServiceError::InvalidAgentPlan(format!("không đọc được JSON kế hoạch: {error}"))
            })?;
            validate_agent_plan(&plan)?;
            if child_task_ids.len() != plan.tasks.len() {
                return Err(TaskServiceError::InvalidAgentPlan(
                    "số ID task con không khớp với số bước trong kế hoạch".to_owned(),
                ));
            }

            let plan_id = plan_task
                .plan_id
                .clone()
                .unwrap_or_else(|| plan_task.id.clone());
            let mut unique_ids = std::collections::HashSet::new();
            if child_task_ids
                .iter()
                .any(|id| !unique_ids.insert(id.clone()) || id == plan_task_id)
            {
                return Err(TaskServiceError::InvalidAgentPlan(
                    "ID task con bị trùng hoặc trùng ID kế hoạch".to_owned(),
                ));
            }

            plan_task.apply_owner_decision(OwnerDecision::Accept)?;
            let plan_task = persist_updated_task(transaction, plan_task)?;
            append_event(
                transaction,
                &plan_task,
                TaskEventKind::OwnerDecisionApplied {
                    decision: OwnerDecision::Accept,
                },
            )?;

            // The accepted plan is terminal now, so only live execution tasks
            // consume the five-task capacity.
            let existing = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;
            let mut active_count = existing
                .iter()
                .filter(|task| task.status.is_active())
                .count();
            if active_count + plan.tasks.len() > MAX_ACTIVE_TASKS {
                return Err(TaskServiceError::Domain(
                    TaskDomainError::ActiveTaskCapacityReached {
                        maximum: MAX_ACTIVE_TASKS,
                    },
                ));
            }

            let mut created = Vec::with_capacity(plan.tasks.len());
            for (index, (item, task_id)) in plan
                .tasks
                .iter()
                .zip(child_task_ids.into_iter())
                .enumerate()
            {
                validate_planned_work_item(item)?;
                validate_admission(active_count)?;
                let created_order = transaction
                    .next_created_order()
                    .map_err(TaskServiceError::Repository)?;
                let requires_gui = item.required_capability == RequiredCapability::WindowsGui;
                let runtime_preference = match item.required_capability {
                    RequiredCapability::TextOnly => plan_task.runtime_preference,
                    RequiredCapability::LocalFiles | RequiredCapability::WindowsGui => {
                        RuntimePreference::Auto
                    }
                    RequiredCapability::CodeWorkspace => RuntimePreference::CodexLocal,
                };
                validate_runtime_requirements(runtime_preference, requires_gui)?;

                let mut task = Task::queue(
                    task_id,
                    item.description.clone(),
                    item.agent_id.clone(),
                    plan_task.priority,
                    created_order,
                    requires_gui,
                )?;
                task.runtime_preference = runtime_preference;
                task.title = Some(item.title.clone());
                task.routing_reason = Some(format!("CEO AI Planner: {}", item.reason));
                task.plan_id = Some(plan_id.clone());
                task.plan_title = Some(plan.title.clone());
                task.plan_summary = Some(plan.summary.clone());
                task.plan_step = Some((index + 1) as u8);
                task.plan_total = Some(plan.tasks.len() as u8);
                task.required_capability = Some(item.required_capability);
                task.blocked_reason =
                    capability_blocker(item.required_capability).map(str::to_owned);

                transaction
                    .insert_task(task.clone())
                    .map_err(TaskServiceError::Repository)?;
                append_event(transaction, &task, TaskEventKind::Created)?;
                append_event(
                    transaction,
                    &task,
                    TaskEventKind::AgentAssigned {
                        from_agent_id: "ceo".to_owned(),
                        to_agent_id: item.agent_id.clone(),
                    },
                )?;
                created.push(task);
                active_count += 1;
            }

            append_event(
                transaction,
                &plan_task,
                TaskEventKind::AgentPlanApproved {
                    created_task_ids: created.iter().map(|task| task.id.clone()).collect(),
                },
            )?;
            Ok(created)
        })
    }

    /// Repairs queued tasks created by earlier versions that left the Agent as
    /// the CEO intake placeholder. Running or reviewed tasks are never rewritten.
    pub fn route_pending_owner_tasks(&self) -> Result<usize, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let tasks = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;
            let mut routed = 0_usize;

            for mut task in tasks {
                if task.status != TaskStatus::Queued
                    || task.agent_id != "ceo"
                    || task.routing_reason.is_some()
                {
                    continue;
                }

                let route = route_owner_task(&task.description);
                let from_agent_id = task.agent_id.clone();
                task.assign_agent(route.agent_id)?;
                task.routing_reason = Some(route.reason);
                let task = persist_updated_task(transaction, task)?;
                append_event(
                    transaction,
                    &task,
                    TaskEventKind::AgentAssigned {
                        from_agent_id,
                        to_agent_id: task.agent_id.clone(),
                    },
                )?;
                routed = routed.saturating_add(1);
            }

            Ok(routed)
        })
    }

    pub fn list_tasks(&self) -> Result<Vec<Task>, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut tasks = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;
            tasks.sort_by(|left, right| {
                left.created_order
                    .cmp(&right.created_order)
                    .then_with(|| left.id.cmp(&right.id))
            });
            Ok(tasks)
        })
    }

    pub fn list_queue(&self) -> Result<Vec<Task>, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut queue: Vec<Task> = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?
                .into_iter()
                .filter(|task| task.status == TaskStatus::Queued)
                .collect();
            queue.sort_by(compare_queue_order);
            Ok(queue)
        })
    }

    /// Returns queued tasks and explicit Owner revision requests in priority order.
    pub fn list_execution_candidates(&self) -> Result<Vec<Task>, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut candidates: Vec<Task> = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?
                .into_iter()
                .filter(|task| {
                    matches!(
                        task.status,
                        TaskStatus::Queued | TaskStatus::RevisionRequested
                    )
                })
                .collect();
            candidates.sort_by(compare_queue_order);
            Ok(candidates)
        })
    }

    /// Marks in-flight attempts as failed after an unclean Core/Worker exit.
    /// A completed provider response cannot be assumed when the IPC result was lost.
    pub fn recover_interrupted_attempts(&self) -> Result<usize, TaskServiceError> {
        const RECOVERY_ERROR: &str =
            "Execution was interrupted by application shutdown or Worker failure. Review the task and explicitly retry it.";

        self.repository.transaction(|transaction| {
            let tasks = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;
            let mut recovered = 0_usize;

            for mut task in tasks {
                if task.status != TaskStatus::Running {
                    continue;
                }

                let attempt_id = task
                    .latest_attempt()
                    .map(|attempt| attempt.id.clone())
                    .ok_or(TaskServiceError::Domain(
                        TaskDomainError::MissingExecutionAttempt,
                    ))?;

                task.mark_execution_failed()?;
                if let Some(attempt) = task.attempts.last_mut() {
                    attempt.error_message = Some(RECOVERY_ERROR.to_owned());
                }

                let task = persist_updated_task(transaction, task)?;
                append_event(
                    transaction,
                    &task,
                    TaskEventKind::ExecutionFailed {
                        attempt_id,
                        error_message: Some(RECOVERY_ERROR.to_owned()),
                    },
                )?;
                recovered = recovered.saturating_add(1);
            }

            Ok(recovered)
        })
    }

    pub fn list_events(&self, task_id: &str) -> Result<Vec<TaskEvent>, TaskServiceError> {
        self.repository.transaction(|transaction| {
            if transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .is_none()
            {
                return Err(TaskServiceError::TaskNotFound(task_id.to_owned()));
            }
            transaction
                .list_events(task_id)
                .map_err(TaskServiceError::Repository)
        })
    }

    pub fn start_attempt(
        &self,
        task_id: &str,
        attempt_id: impl Into<String>,
        runtime: RuntimeKind,
    ) -> Result<Task, TaskServiceError> {
        self.start_attempt_inner(task_id, attempt_id.into(), runtime, false)
    }

    pub fn start_revision_attempt(
        &self,
        task_id: &str,
        attempt_id: impl Into<String>,
        runtime: RuntimeKind,
    ) -> Result<Task, TaskServiceError> {
        self.start_attempt_inner(task_id, attempt_id.into(), runtime, true)
    }

    fn start_attempt_inner(
        &self,
        task_id: &str,
        attempt_id: String,
        runtime: RuntimeKind,
        revision: bool,
    ) -> Result<Task, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let tasks = transaction
                .list_tasks()
                .map_err(TaskServiceError::Repository)?;

            if tasks
                .iter()
                .flat_map(|task| task.attempts())
                .any(|attempt| attempt.id == attempt_id)
            {
                return Err(TaskServiceError::DuplicateAttemptId);
            }

            let active_gui_leases = tasks
                .iter()
                .filter(|task| task.requires_gui && task.status == TaskStatus::Running)
                .count();

            let mut task = tasks
                .into_iter()
                .find(|task| task.id == task_id)
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))?;

            if revision {
                task.start_revision_attempt(attempt_id.clone(), runtime, active_gui_leases)?;
            } else {
                task.start_attempt(attempt_id.clone(), runtime, active_gui_leases)?;
            }

            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::AttemptStarted {
                    attempt_id,
                    runtime,
                },
            )?;
            Ok(task)
        })
    }

    /// Changes queue priority atomically and records the resulting task revision.
    /// A no-op priority assignment does not create a new revision or event.
    pub fn change_priority(
        &self,
        task_id: &str,
        priority: TaskPriority,
    ) -> Result<Task, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut task = transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))?;

            if task.priority == priority {
                return Ok(task);
            }
            task.change_priority(priority)?;

            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::PriorityChanged { priority },
            )?;
            Ok(task)
        })
    }

    /// Reassigns a queued task and persists its revision and event atomically.
    pub fn assign_agent(
        &self,
        task_id: &str,
        agent_id: impl Into<String>,
    ) -> Result<Task, TaskServiceError> {
        let agent_id = agent_id.into();
        self.repository.transaction(|transaction| {
            let mut task = transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))?;
            let from_agent_id = task.agent_id.clone();
            if from_agent_id == agent_id {
                return Ok(task);
            }
            task.assign_agent(agent_id.clone())?;
            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::AgentAssigned {
                    from_agent_id,
                    to_agent_id: agent_id,
                },
            )?;
            Ok(task)
        })
    }

    /// Executes deterministic state transitions for tests without invoking Worker or an AI provider.
    pub fn simulate_task(
        &self,
        task_id: &str,
        attempt_id: impl Into<String>,
    ) -> Result<Task, TaskServiceError> {
        let snapshot = self.repository.transaction(|transaction| {
            transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))
        })?;
        if snapshot.runtime_preference != RuntimePreference::Simulation {
            return Err(TaskServiceError::SimulationNotSelected);
        }
        match snapshot.status {
            TaskStatus::Queued => {
                self.start_attempt(task_id, attempt_id, RuntimeKind::Simulation)?;
            }
            TaskStatus::RevisionRequested => {
                self.start_revision_attempt(task_id, attempt_id, RuntimeKind::Simulation)?;
            }
            current => {
                return Err(TaskServiceError::Domain(
                    TaskDomainError::InvalidTransition {
                        current,
                        action: "run a simulation attempt",
                    },
                ))
            }
        }
        self.mark_execution_succeeded(task_id)
    }

    pub fn mark_execution_succeeded(&self, task_id: &str) -> Result<Task, TaskServiceError> {
        self.finish_attempt(task_id, true, None, None)
    }

    /// Marks the attempt successful and persists its bounded textual result for Owner review.
    pub fn mark_execution_succeeded_with_output(
        &self,
        task_id: &str,
        output: impl Into<String>,
    ) -> Result<Task, TaskServiceError> {
        let output = output.into();
        if output.trim().is_empty() || output.chars().count() > 100_000 {
            return Err(TaskServiceError::Repository(TaskRepositoryError::Storage(
                "execution output must contain 1 to 100000 characters".to_owned(),
            )));
        }
        self.finish_attempt(task_id, true, None, Some(output))
    }

    pub fn mark_execution_failed(&self, task_id: &str) -> Result<Task, TaskServiceError> {
        self.finish_attempt(task_id, false, None, None)
    }

    pub fn mark_execution_failed_with_error(
        &self,
        task_id: &str,
        error_message: impl Into<String>,
    ) -> Result<Task, TaskServiceError> {
        let error_message = error_message.into();
        if error_message.trim().is_empty() || error_message.chars().count() > 8_000 {
            return Err(TaskServiceError::Repository(TaskRepositoryError::Storage(
                "execution error detail must contain 1 to 8000 characters".to_owned(),
            )));
        }
        self.finish_attempt(task_id, false, Some(error_message), None)
    }

    fn finish_attempt(
        &self,
        task_id: &str,
        succeeded: bool,
        error_message: Option<String>,
        execution_output: Option<String>,
    ) -> Result<Task, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut task = transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))?;
            let attempt_id = task
                .latest_attempt()
                .map(|attempt| attempt.id.clone())
                .ok_or(TaskServiceError::Domain(
                    TaskDomainError::MissingExecutionAttempt,
                ))?;

            let event_kind = if succeeded {
                task.mark_execution_succeeded()?;
                if let Some(output) = execution_output {
                    task.execution_output = Some(output);
                }
                TaskEventKind::ExecutionSucceeded { attempt_id }
            } else {
                task.mark_execution_failed()?;
                if let Some(attempt) = task.attempts.last_mut() {
                    attempt.error_message = error_message.clone();
                }
                TaskEventKind::ExecutionFailed {
                    attempt_id,
                    error_message,
                }
            };

            let task = persist_updated_task(transaction, task)?;
            append_event(transaction, &task, event_kind)?;
            Ok(task)
        })
    }

    pub fn apply_owner_decision(
        &self,
        task_id: &str,
        decision: OwnerDecision,
    ) -> Result<Task, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut task = transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))?;
            task.apply_owner_decision(decision)?;
            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::OwnerDecisionApplied { decision },
            )?;
            Ok(task)
        })
    }

    /// Records an Owner-approved retry of a failed task. Prior attempts are retained.
    pub fn retry_failed_task(&self, task_id: &str) -> Result<Task, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut task = transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))?;
            let previous_attempt_id = task
                .latest_attempt()
                .map(|attempt| attempt.id.clone())
                .ok_or(TaskServiceError::Domain(
                    TaskDomainError::MissingExecutionAttempt,
                ))?;
            task.retry_failed()?;
            let task = persist_updated_task(transaction, task)?;
            append_event(
                transaction,
                &task,
                TaskEventKind::ExecutionRetryRequested {
                    previous_attempt_id,
                },
            )?;
            Ok(task)
        })
    }

    pub fn cancel_queued(&self, task_id: &str) -> Result<Task, TaskServiceError> {
        self.repository.transaction(|transaction| {
            let mut task = transaction
                .find_task(task_id)
                .map_err(TaskServiceError::Repository)?
                .ok_or_else(|| TaskServiceError::TaskNotFound(task_id.to_owned()))?;
            task.cancel_queued()?;
            let task = persist_updated_task(transaction, task)?;
            append_event(transaction, &task, TaskEventKind::Cancelled)?;
            Ok(task)
        })
    }
}

fn validate_agent_plan(plan: &AgentPlan) -> Result<(), TaskServiceError> {
    if plan.title.trim().is_empty()
        || plan.title.chars().count() > 160
        || plan.summary.trim().is_empty()
        || plan.summary.chars().count() > 4_000
        || plan.tasks.is_empty()
        || plan.tasks.len() > MAX_PLAN_TASKS
    {
        return Err(TaskServiceError::InvalidAgentPlan(
            "cần tiêu đề, tóm tắt và từ 1 đến 5 task".to_owned(),
        ));
    }
    for item in &plan.tasks {
        validate_planned_work_item(item)?;
    }
    Ok(())
}

fn validate_planned_work_item(item: &PlannedWorkItem) -> Result<(), TaskServiceError> {
    if item.required_capability == RequiredCapability::CodeWorkspace
        && item.agent_id != "technology"
    {
        return Err(TaskServiceError::InvalidAgentPlan(
            "Code Workspace chỉ được phân công cho Agent Web & Technology.".to_owned(),
        ));
    }
    if item.title.trim().is_empty()
        || item.title.chars().count() > 160
        || item.description.trim().is_empty()
        || item.description.chars().count() > 6_000
        || item.reason.trim().is_empty()
        || item.reason.chars().count() > 1_000
        || item.agent_id == "ceo"
        || item.agent_id == "executive"
    {
        return Err(TaskServiceError::InvalidAgentPlan(
            "một bước có tiêu đề, mô tả, lý do hoặc Agent không hợp lệ".to_owned(),
        ));
    }
    Ok(())
}

fn capability_blocker(capability: RequiredCapability) -> Option<&'static str> {
    match capability {
        RequiredCapability::TextOnly => None,
        RequiredCapability::LocalFiles => Some(
            "Cần Tool Gateway / quyền workspace file; chưa được phép chạy bằng OpenAI text-only.",
        ),
        RequiredCapability::CodeWorkspace => Some(
            "Cần Codex Local Adapter; task được giữ trong hàng đợi cho tới khi Codex được kết nối.",
        ),
        RequiredCapability::WindowsGui => {
            Some("Cần Windows GUI Automation và phiên desktop tương tác; chưa có adapter khả dụng.")
        }
    }
}

fn validate_runtime_requirements(
    runtime_preference: RuntimePreference,
    requires_gui: bool,
) -> Result<(), TaskServiceError> {
    if requires_gui && runtime_preference == RuntimePreference::OpenAiApi {
        return Err(TaskServiceError::UnsupportedRuntimeRequirements);
    }
    Ok(())
}

fn persist_updated_task(
    transaction: &mut dyn TaskRepositoryTransaction,
    mut task: Task,
) -> Result<Task, TaskServiceError> {
    let expected_revision = task.revision;
    task.revision = expected_revision
        .checked_add(1)
        .ok_or(TaskServiceError::RevisionExhausted)?;
    transaction
        .update_task(task.clone(), expected_revision)
        .map_err(TaskServiceError::Repository)?;
    Ok(task)
}

fn append_event(
    transaction: &mut dyn TaskRepositoryTransaction,
    task: &Task,
    kind: TaskEventKind,
) -> Result<(), TaskServiceError> {
    let sequence = transaction
        .next_event_sequence(&task.id)
        .map_err(TaskServiceError::Repository)?;
    if sequence == 0 {
        return Err(TaskServiceError::InvalidRepositorySequence);
    }
    transaction
        .append_event(TaskEvent {
            task_id: task.id.clone(),
            task_revision: task.revision,
            sequence,
            kind,
        })
        .map_err(TaskServiceError::Repository)
}

#[cfg(test)]
mod tests {
    use super::{
        TaskEvent, TaskEventKind, TaskRepository, TaskRepositoryError, TaskRepositoryTransaction,
        TaskService, TaskServiceError,
    };
    use crate::tasks::domain::{
        OwnerDecision, RuntimeKind, RuntimePreference, Task, TaskDomainError, TaskPriority,
        TaskStatus, MAX_ACTIVE_TASKS,
    };
    use std::collections::HashMap;
    use std::sync::Mutex;

    #[derive(Clone, Default)]
    struct MemoryState {
        tasks: HashMap<String, Task>,
        events: HashMap<String, Vec<TaskEvent>>,
        next_order: u64,
    }

    #[derive(Default)]
    struct MemoryRepository {
        state: Mutex<MemoryState>,
    }

    struct MemoryTransaction<'a> {
        state: &'a mut MemoryState,
    }

    impl TaskRepository for MemoryRepository {
        fn transaction<T, F>(&self, operation: F) -> Result<T, TaskServiceError>
        where
            F: FnOnce(&mut dyn TaskRepositoryTransaction) -> Result<T, TaskServiceError>,
        {
            let mut current = self
                .state
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            let mut working_copy = current.clone();
            let mut transaction = MemoryTransaction {
                state: &mut working_copy,
            };
            let result = operation(&mut transaction)?;
            *current = working_copy;
            Ok(result)
        }
    }

    impl TaskRepositoryTransaction for MemoryTransaction<'_> {
        fn list_tasks(&mut self) -> Result<Vec<Task>, TaskRepositoryError> {
            Ok(self.state.tasks.values().cloned().collect())
        }

        fn find_task(&mut self, task_id: &str) -> Result<Option<Task>, TaskRepositoryError> {
            Ok(self.state.tasks.get(task_id).cloned())
        }

        fn insert_task(&mut self, task: Task) -> Result<(), TaskRepositoryError> {
            if self.state.tasks.contains_key(&task.id) {
                return Err(TaskRepositoryError::Conflict);
            }
            self.state.tasks.insert(task.id.clone(), task);
            Ok(())
        }

        fn update_task(
            &mut self,
            task: Task,
            expected_revision: u64,
        ) -> Result<(), TaskRepositoryError> {
            let Some(current) = self.state.tasks.get(&task.id) else {
                return Err(TaskRepositoryError::Conflict);
            };
            if current.revision != expected_revision
                || task.revision != expected_revision.saturating_add(1)
            {
                return Err(TaskRepositoryError::Conflict);
            }
            self.state.tasks.insert(task.id.clone(), task);
            Ok(())
        }

        fn next_created_order(&mut self) -> Result<u64, TaskRepositoryError> {
            self.state.next_order =
                self.state.next_order.checked_add(1).ok_or_else(|| {
                    TaskRepositoryError::Storage("task order exhausted".to_owned())
                })?;
            Ok(self.state.next_order)
        }

        fn next_event_sequence(&mut self, task_id: &str) -> Result<u64, TaskRepositoryError> {
            if !self.state.tasks.contains_key(task_id) {
                return Err(TaskRepositoryError::Storage("unknown task".to_owned()));
            }
            Ok(self
                .state
                .events
                .get(task_id)
                .map_or(1, |events| events.len() as u64 + 1))
        }

        fn append_event(&mut self, event: TaskEvent) -> Result<(), TaskRepositoryError> {
            let events = self.state.events.entry(event.task_id.clone()).or_default();
            if event.sequence != events.len() as u64 + 1 {
                return Err(TaskRepositoryError::Conflict);
            }
            events.push(event);
            Ok(())
        }

        fn list_events(&mut self, task_id: &str) -> Result<Vec<TaskEvent>, TaskRepositoryError> {
            Ok(self.state.events.get(task_id).cloned().unwrap_or_default())
        }
    }

    fn service() -> TaskService<MemoryRepository> {
        TaskService::new(MemoryRepository::default())
    }

    #[test]
    fn queued_assignment_persists_revisioned_event() {
        let service = service();
        service
            .create_task(
                "task-assign",
                "Research topic",
                "ceo",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        let assigned = service
            .assign_agent("task-assign", "research-data")
            .unwrap();
        assert_eq!(assigned.agent_id, "research-data");
        assert_eq!(assigned.revision, 1);
        let events = service.list_events("task-assign").unwrap();
        assert_eq!(events.len(), 2);
        assert!(matches!(
            &events[1].kind,
            TaskEventKind::AgentAssigned { from_agent_id, to_agent_id }
                if from_agent_id == "ceo" && to_agent_id == "research-data"
        ));
    }

    #[test]
    fn simulation_runs_task_lifecycle_and_persists_attempt_events() {
        let service = service();
        let created = service
            .create_task_with_runtime(
                "task-sim",
                "Validate task flow",
                "ceo",
                TaskPriority::Normal,
                false,
                RuntimePreference::Simulation,
            )
            .unwrap();
        assert_eq!(created.runtime_preference, RuntimePreference::Simulation);
        let finished = service.simulate_task("task-sim", "sim-attempt-1").unwrap();
        assert_eq!(finished.status, TaskStatus::AwaitingReview);
        assert_eq!(finished.attempts().len(), 1);
        assert_eq!(finished.attempts()[0].runtime, RuntimeKind::Simulation);
        assert_eq!(
            finished.attempts()[0].status,
            super::super::domain::AttemptStatus::Succeeded
        );
        let events = service.list_events("task-sim").unwrap();
        assert_eq!(events.len(), 3);
        assert!(matches!(
            &events[1].kind,
            TaskEventKind::AttemptStarted {
                runtime: RuntimeKind::Simulation,
                ..
            }
        ));
        assert!(matches!(
            &events[2].kind,
            TaskEventKind::ExecutionSucceeded { .. }
        ));
    }

    #[test]
    fn simulation_is_rejected_for_tasks_not_created_in_test_mode() {
        let service = service();
        service
            .create_task(
                "task-auto",
                "No runtime",
                "ceo",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        assert_eq!(
            service.simulate_task("task-auto", "sim-attempt"),
            Err(TaskServiceError::SimulationNotSelected)
        );
    }

    #[test]
    fn creates_tasks_with_atomic_capacity_and_event_recording() {
        let service = service();
        for index in 0..MAX_ACTIVE_TASKS {
            service
                .create_task(
                    format!("task-{index}"),
                    "Prepare a report",
                    "content",
                    TaskPriority::Normal,
                    false,
                )
                .unwrap();
        }

        assert_eq!(service.list_tasks().unwrap().len(), MAX_ACTIVE_TASKS);
        assert_eq!(
            service.create_task(
                "task-overflow",
                "Overflow",
                "content",
                TaskPriority::Normal,
                false
            ),
            Err(TaskServiceError::Domain(
                TaskDomainError::ActiveTaskCapacityReached {
                    maximum: MAX_ACTIVE_TASKS
                }
            ))
        );
        assert_eq!(service.list_events("task-0").unwrap().len(), 1);
    }

    #[test]
    fn exclusive_gui_lease_is_reserved_only_while_execution_is_running() {
        let service = service();
        service
            .create_task(
                "gui-1",
                "Use the desktop",
                "technology",
                TaskPriority::Normal,
                true,
            )
            .unwrap();
        service
            .create_task(
                "gui-2",
                "Use the desktop too",
                "technology",
                TaskPriority::Normal,
                true,
            )
            .unwrap();

        service
            .start_attempt("gui-1", "attempt-1", RuntimeKind::CodexLocal)
            .unwrap();
        assert_eq!(
            service.start_attempt("gui-2", "attempt-2", RuntimeKind::CodexLocal),
            Err(TaskServiceError::Domain(TaskDomainError::GuiLeaseBusy))
        );

        service.mark_execution_succeeded("gui-1").unwrap();
        service
            .start_attempt("gui-2", "attempt-2", RuntimeKind::OpenAiApi)
            .unwrap();
    }

    #[test]
    fn high_priority_is_returned_before_normal_and_preserves_fifo() {
        let service = service();
        service
            .create_task("normal", "Normal", "content", TaskPriority::Normal, false)
            .unwrap();
        service
            .create_task("high-2", "High 2", "content", TaskPriority::High, false)
            .unwrap();
        service
            .create_task("high-1", "High 1", "content", TaskPriority::High, false)
            .unwrap();

        let queue = service.list_queue().unwrap();
        let ids: Vec<&str> = queue.iter().map(|task| task.id.as_str()).collect();
        assert_eq!(ids, ["high-2", "high-1", "normal"]);
    }

    #[test]
    fn changing_queued_task_priority_updates_queue_order_and_event_history() {
        let service = service();
        service
            .create_task(
                "normal-1",
                "Normal 1",
                "content",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        service
            .create_task(
                "normal-2",
                "Normal 2",
                "content",
                TaskPriority::Normal,
                false,
            )
            .unwrap();

        let reprioritized = service
            .change_priority("normal-2", TaskPriority::High)
            .unwrap();
        assert_eq!(reprioritized.priority, TaskPriority::High);
        assert_eq!(reprioritized.revision, 1);

        let queue = service.list_queue().unwrap();
        let ids: Vec<&str> = queue.iter().map(|task| task.id.as_str()).collect();
        assert_eq!(ids, ["normal-2", "normal-1"]);

        let events = service.list_events("normal-2").unwrap();
        assert_eq!(events.len(), 2);
        assert_eq!(events[1].task_revision, 1);
        assert_eq!(
            &events[1].kind,
            super::TaskEventKind::PriorityChanged {
                priority: TaskPriority::High
            }
        );

        let unchanged = service
            .change_priority("normal-2", TaskPriority::High)
            .unwrap();
        assert_eq!(unchanged.revision, 1);
        assert_eq!(service.list_events("normal-2").unwrap().len(), 2);
    }

    #[test]
    fn priority_cannot_change_after_a_task_starts_running() {
        let service = service();
        service
            .create_task("task-1", "One", "content", TaskPriority::Normal, false)
            .unwrap();
        service
            .start_attempt("task-1", "attempt-1", RuntimeKind::CodexLocal)
            .unwrap();

        assert_eq!(
            service.change_priority("task-1", TaskPriority::High),
            Err(TaskServiceError::Domain(
                TaskDomainError::InvalidTransition {
                    current: TaskStatus::Running,
                    action: "change task priority"
                }
            ))
        );

        let task = service.list_tasks().unwrap().remove(0);
        assert_eq!(task.priority, TaskPriority::Normal);
        assert_eq!(task.revision, 1);
        assert_eq!(service.list_events("task-1").unwrap().len(), 2);
    }

    #[test]
    fn execution_revision_appends_attempt_history_and_events() {
        let service = service();
        service
            .create_task(
                "task-1",
                "Prepare report",
                "content",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        service
            .start_attempt("task-1", "attempt-1", RuntimeKind::CodexLocal)
            .unwrap();
        service.mark_execution_succeeded("task-1").unwrap();
        service
            .apply_owner_decision("task-1", OwnerDecision::RequestRevision)
            .unwrap();
        service
            .start_revision_attempt("task-1", "attempt-2", RuntimeKind::OpenAiApi)
            .unwrap();

        let task = service
            .list_tasks()
            .unwrap()
            .into_iter()
            .find(|task| task.id == "task-1")
            .unwrap();
        assert_eq!(task.attempts().len(), 2);
        assert_eq!(
            task.attempts()[0].status,
            super::super::domain::AttemptStatus::Succeeded
        );
        assert_eq!(task.attempts()[1].runtime, RuntimeKind::OpenAiApi);
        assert_eq!(task.status, TaskStatus::Running);
        assert_eq!(service.list_events("task-1").unwrap().len(), 5);
    }

    #[test]
    fn duplicate_attempt_ids_are_rejected_across_the_task_store() {
        let service = service();
        service
            .create_task("task-1", "One", "content", TaskPriority::Normal, false)
            .unwrap();
        service
            .create_task("task-2", "Two", "content", TaskPriority::Normal, false)
            .unwrap();
        service
            .start_attempt("task-1", "shared-attempt", RuntimeKind::CodexLocal)
            .unwrap();

        assert_eq!(
            service.start_attempt("task-2", "shared-attempt", RuntimeKind::CodexLocal),
            Err(TaskServiceError::DuplicateAttemptId)
        );
    }

    #[test]
    fn failures_are_not_retried_or_switched_automatically() {
        let service = service();
        service
            .create_task("task-1", "One", "content", TaskPriority::Normal, false)
            .unwrap();
        service
            .start_attempt("task-1", "attempt-1", RuntimeKind::OpenAiApi)
            .unwrap();
        service.mark_execution_failed("task-1").unwrap();

        assert_eq!(
            service.start_attempt("task-1", "attempt-2", RuntimeKind::CodexLocal),
            Err(TaskServiceError::Domain(
                TaskDomainError::InvalidTransition {
                    current: TaskStatus::Failed,
                    action: "start an execution attempt"
                }
            ))
        );
    }

    #[test]
    fn revisions_increment_with_mutations_and_event_history_references_them() {
        let service = service();
        let created = service
            .create_task(
                "task-1",
                "Prepare report",
                "content",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        assert_eq!(created.revision, 0);

        let running = service
            .start_attempt("task-1", "attempt-1", RuntimeKind::CodexLocal)
            .unwrap();
        assert_eq!(running.revision, 1);

        let review = service.mark_execution_succeeded("task-1").unwrap();
        assert_eq!(review.revision, 2);

        let accepted = service
            .apply_owner_decision("task-1", OwnerDecision::Accept)
            .unwrap();
        assert_eq!(accepted.revision, 3);

        let events = service.list_events("task-1").unwrap();
        let revisions: Vec<u64> = events.iter().map(|event| event.task_revision).collect();
        assert_eq!(revisions, [0, 1, 2, 3]);
        assert_eq!(
            events
                .iter()
                .map(|event| event.sequence)
                .collect::<Vec<_>>(),
            [1, 2, 3, 4]
        );
    }

    #[test]
    fn stale_task_revision_cannot_overwrite_a_newer_state() {
        let service = service();
        service
            .create_task("task-1", "One", "content", TaskPriority::Normal, false)
            .unwrap();
        let stale_snapshot = service.list_tasks().unwrap().remove(0);

        service
            .start_attempt("task-1", "attempt-1", RuntimeKind::CodexLocal)
            .unwrap();

        let stale_update = service.repository.transaction(|transaction| {
            let mut stale = stale_snapshot;
            let expected_revision = stale.revision;
            stale.cancel_queued().unwrap();
            stale.revision = expected_revision + 1;
            transaction
                .update_task(stale, expected_revision)
                .map_err(TaskServiceError::Repository)
        });

        assert_eq!(
            stale_update,
            Err(TaskServiceError::Repository(TaskRepositoryError::Conflict))
        );
        let current = service.list_tasks().unwrap().remove(0);
        assert_eq!(current.status, TaskStatus::Running);
        assert_eq!(current.revision, 1);
    }

    #[test]
    fn repository_transaction_rolls_back_task_and_event_mutations_on_error() {
        let service = service();
        service
            .create_task("task-1", "One", "content", TaskPriority::Normal, false)
            .unwrap();

        let result: Result<(), TaskServiceError> = service.repository.transaction(|transaction| {
            let mut task = transaction
                .find_task("task-1")
                .map_err(TaskServiceError::Repository)?
                .unwrap();
            let expected_revision = task.revision;
            task.cancel_queued().unwrap();
            task.revision = expected_revision + 1;
            transaction
                .update_task(task, expected_revision)
                .map_err(TaskServiceError::Repository)?;
            Err(TaskServiceError::Repository(TaskRepositoryError::Storage(
                "forced rollback".to_owned(),
            )))
        });

        assert!(result.is_err());
        assert_eq!(service.list_tasks().unwrap()[0].status, TaskStatus::Queued);
        assert_eq!(service.list_events("task-1").unwrap().len(), 1);
    }
}

#[cfg(test)]
mod owner_task_routing_tests {
    use crate::tasks::{
        domain::{RuntimePreference, TaskPriority},
        service::{TaskEventKind, TaskService},
        sqlite::SqliteTaskRepository,
    };

    #[test]
    fn owner_task_is_auto_assigned_and_audited_in_sqlite() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        let task = service
            .create_owner_task(
                "owner-route-001",
                "Kiểm tra quy trình IPQC và lỗi chất lượng",
                TaskPriority::Normal,
                false,
                RuntimePreference::Simulation,
            )
            .unwrap();

        assert_eq!(task.agent_id, "research");
        assert_eq!(task.revision, 1);
        assert!(task
            .routing_reason
            .as_deref()
            .unwrap()
            .contains("Quality Assurance"));

        let events = service.list_events(&task.id).unwrap();
        assert_eq!(events.len(), 2);
        assert!(matches!(&events[0].kind, TaskEventKind::Created));
        assert!(matches!(
            &events[1].kind,
            TaskEventKind::AgentAssigned { from_agent_id, to_agent_id }
                if from_agent_id == "ceo" && to_agent_id == "research"
        ));
        assert_eq!(events[1].task_revision, 1);
    }
}

#[cfg(test)]
mod owner_task_routing_migration_tests {
    use crate::tasks::{
        domain::{RuntimePreference, TaskPriority, TaskStatus},
        service::{TaskEventKind, TaskService},
        sqlite::SqliteTaskRepository,
    };

    #[test]
    fn startup_migration_routes_only_queued_ceo_placeholders() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_task_with_runtime(
                "legacy-task",
                "Kiểm tra quy trình tạo và phân công task",
                "ceo",
                TaskPriority::Normal,
                false,
                RuntimePreference::Simulation,
            )
            .unwrap();
        service
            .create_task_with_runtime(
                "already-running",
                "Xây dựng bài học Excel",
                "ceo",
                TaskPriority::Normal,
                false,
                RuntimePreference::Simulation,
            )
            .unwrap();
        service
            .start_attempt(
                "already-running",
                "attempt-running",
                crate::tasks::domain::RuntimeKind::Simulation,
            )
            .unwrap();

        assert_eq!(service.route_pending_owner_tasks().unwrap(), 1);

        let tasks = service.list_tasks().unwrap();
        let legacy = tasks.iter().find(|task| task.id == "legacy-task").unwrap();
        assert_eq!(legacy.agent_id, "technology");
        assert_eq!(legacy.status, TaskStatus::Queued);
        let running = tasks
            .iter()
            .find(|task| task.id == "already-running")
            .unwrap();
        assert_eq!(running.agent_id, "ceo");
        assert_eq!(running.status, TaskStatus::Running);

        let events = service.list_events("legacy-task").unwrap();
        assert_eq!(events.len(), 2);
        assert!(matches!(
            &events[1].kind,
            TaskEventKind::AgentAssigned { from_agent_id, to_agent_id }
                if from_agent_id == "ceo" && to_agent_id == "technology"
        ));
    }
}

#[cfg(test)]
mod execution_output_tests {
    use crate::tasks::{
        domain::{RuntimeKind, TaskPriority},
        service::TaskService,
        sqlite::SqliteTaskRepository,
    };

    #[test]
    fn successful_attempt_persists_output_for_owner_review() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_task(
                "output-task",
                "Prepare an inspection checklist",
                "research",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        service
            .start_attempt("output-task", "output-attempt", RuntimeKind::OpenAiApi)
            .unwrap();

        let completed = service
            .mark_execution_succeeded_with_output(
                "output-task",
                "Checklist prepared for Owner review.",
            )
            .unwrap();

        assert_eq!(
            completed.execution_output.as_deref(),
            Some("Checklist prepared for Owner review.")
        );
        assert_eq!(
            completed.status,
            crate::tasks::domain::TaskStatus::AwaitingReview
        );
        assert_eq!(service.list_events("output-task").unwrap().len(), 3);
    }

    #[test]
    fn rejects_empty_or_oversized_execution_output() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_task(
                "output-limits",
                "Prepare an inspection checklist",
                "research",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        service
            .start_attempt(
                "output-limits",
                "output-limits-attempt",
                RuntimeKind::OpenAiApi,
            )
            .unwrap();

        assert!(service
            .mark_execution_succeeded_with_output("output-limits", "   ")
            .is_err());
        assert!(service
            .mark_execution_succeeded_with_output("output-limits", "x".repeat(100_001))
            .is_err());
        assert_eq!(
            service.list_tasks().unwrap()[0].status,
            crate::tasks::domain::TaskStatus::Running
        );
    }
}

#[cfg(test)]
mod interrupted_attempt_recovery_tests {
    use crate::tasks::{
        domain::{RuntimeKind, RuntimePreference, TaskPriority, TaskStatus},
        service::{TaskEventKind, TaskService, TaskServiceError},
        sqlite::SqliteTaskRepository,
    };

    #[test]
    fn startup_recovery_fails_running_attempts_and_records_the_reason() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_task_with_runtime(
                "recovery-task",
                "Prepare a quality report",
                "research",
                TaskPriority::High,
                false,
                RuntimePreference::OpenAiApi,
            )
            .unwrap();
        service
            .start_attempt("recovery-task", "recovery-attempt", RuntimeKind::OpenAiApi)
            .unwrap();

        assert_eq!(service.recover_interrupted_attempts().unwrap(), 1);
        assert_eq!(service.recover_interrupted_attempts().unwrap(), 0);

        let task = service.list_tasks().unwrap().remove(0);
        assert_eq!(task.status, TaskStatus::Failed);
        assert!(task.attempts[0]
            .error_message
            .as_deref()
            .unwrap()
            .contains("interrupted"));
        let events = service.list_events("recovery-task").unwrap();
        assert!(matches!(
            &events.last().unwrap().kind,
            TaskEventKind::ExecutionFailed { attempt_id, error_message }
                if attempt_id == "recovery-attempt"
                    && error_message.as_deref().unwrap().contains("interrupted")
        ));
    }

    #[test]
    fn openai_text_runtime_rejects_tasks_that_require_gui_control() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        let result = service.create_owner_task(
            "gui-openai-task",
            "Operate a Windows application",
            TaskPriority::Normal,
            true,
            RuntimePreference::OpenAiApi,
        );

        assert!(matches!(
            result,
            Err(TaskServiceError::UnsupportedRuntimeRequirements)
        ));
        assert!(service.list_tasks().unwrap().is_empty());
    }
}

#[cfg(test)]
mod failed_task_retry_tests {
    use crate::tasks::{
        domain::{RuntimeKind, RuntimePreference, TaskPriority, TaskStatus},
        service::{TaskEventKind, TaskService},
        sqlite::SqliteTaskRepository,
    };

    #[test]
    fn owner_can_explicitly_retry_failed_openai_attempt_without_losing_history() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_task_with_runtime(
                "retry-task",
                "Prepare an inspection report",
                "research",
                TaskPriority::Normal,
                false,
                RuntimePreference::OpenAiApi,
            )
            .unwrap();
        service
            .start_attempt("retry-task", "retry-attempt-1", RuntimeKind::OpenAiApi)
            .unwrap();
        service
            .mark_execution_failed_with_error("retry-task", "API key is not configured.")
            .unwrap();

        let queued = service.retry_failed_task("retry-task").unwrap();
        assert_eq!(queued.status, TaskStatus::Queued);
        assert_eq!(queued.attempts.len(), 1);
        assert_eq!(service.list_execution_candidates().unwrap().len(), 1);

        let events = service.list_events("retry-task").unwrap();
        assert!(matches!(
            &events.last().unwrap().kind,
            TaskEventKind::ExecutionRetryRequested { previous_attempt_id }
                if previous_attempt_id == "retry-attempt-1"
        ));
    }

    #[test]
    fn owner_cannot_retry_a_task_that_is_not_failed() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_task_with_runtime(
                "retry-not-failed",
                "Prepare an inspection report",
                "research",
                TaskPriority::Normal,
                false,
                RuntimePreference::OpenAiApi,
            )
            .unwrap();
        assert!(service.retry_failed_task("retry-not-failed").is_err());
    }
}

#[cfg(test)]
mod ceo_plan_tests {
    use crate::tasks::{
        domain::{
            AgentPlan, PlannedWorkItem, RequiredCapability, RuntimePreference, TaskPriority,
            TaskStatus,
        },
        service::{TaskEventKind, TaskService},
        sqlite::SqliteTaskRepository,
    };

    fn plan() -> AgentPlan {
        AgentPlan {
            title: "Báo cáo vận hành".to_owned(),
            summary: "Chia việc cho các Agent theo năng lực thực tế.".to_owned(),
            tasks: vec![
                PlannedWorkItem {
                    title: "Phân tích dữ liệu".to_owned(),
                    description: "Phân tích bảng dữ liệu đầu vào và nêu xu hướng.".to_owned(),
                    agent_id: "research-data".to_owned(),
                    reason: "Cần phân tích số liệu và tìm xu hướng.".to_owned(),
                    required_capability: RequiredCapability::TextOnly,
                },
                PlannedWorkItem {
                    title: "Tạo workbook".to_owned(),
                    description: "Tạo workbook Excel trong workspace đã cấp.".to_owned(),
                    agent_id: "technology".to_owned(),
                    reason: "Cần thao tác với workspace file.".to_owned(),
                    required_capability: RequiredCapability::CodeWorkspace,
                },
                PlannedWorkItem {
                    title: "Kiểm tra workbook".to_owned(),
                    description: "Mở workbook trong Excel và kiểm tra giao diện.".to_owned(),
                    agent_id: "research".to_owned(),
                    reason: "Cần kiểm thử trong ứng dụng Windows.".to_owned(),
                    required_capability: RequiredCapability::WindowsGui,
                },
            ],
        }
    }

    #[test]
    fn ceo_plan_is_persisted_as_owner_reviewable_task_before_dispatch() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        let task = service
            .create_ceo_plan_task(
                "ceo-plan-1",
                "Tạo báo cáo vận hành",
                plan(),
                TaskPriority::High,
                RuntimePreference::OpenAiApi,
                "plan-attempt-1",
            )
            .unwrap();

        assert_eq!(task.agent_id, "ceo");
        assert_eq!(task.status, TaskStatus::AwaitingReview);
        assert_eq!(task.plan_id.as_deref(), Some("ceo-plan-1"));
        assert_eq!(task.plan_step, Some(0));
        assert_eq!(task.plan_total, Some(3));
        assert!(task
            .execution_output
            .as_deref()
            .unwrap()
            .contains("Báo cáo vận hành"));
        let events = service.list_events("ceo-plan-1").unwrap();
        assert!(matches!(&events[0].kind, TaskEventKind::Created));
        assert!(matches!(
            &events[1].kind,
            TaskEventKind::AttemptStarted { .. }
        ));
        assert!(matches!(
            &events[2].kind,
            TaskEventKind::ExecutionSucceeded { .. }
        ));
    }

    #[test]
    fn owner_feedback_creates_a_new_ceo_plan_revision_and_preserves_attempt_history() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_ceo_plan_task(
                "ceo-revision-1",
                "Tạo báo cáo vận hành",
                plan(),
                TaskPriority::High,
                RuntimePreference::OpenAiApi,
                "plan-attempt-initial",
            )
            .unwrap();

        let mut revised = plan();
        revised.title = "Báo cáo vận hành đã bổ sung QA".to_owned();
        revised.summary = "Đã bổ sung bước kiểm tra chất lượng trước khi hoàn tất.".to_owned();
        let task = service
            .revise_ceo_plan_task("ceo-revision-1", revised, "plan-attempt-revision")
            .unwrap();

        assert_eq!(task.agent_id, "ceo");
        assert_eq!(task.status, TaskStatus::AwaitingReview);
        assert_eq!(
            task.plan_title.as_deref(),
            Some("Báo cáo vận hành đã bổ sung QA")
        );
        assert_eq!(task.attempts.len(), 2);
        let output: AgentPlan =
            serde_json::from_str(task.execution_output.as_deref().unwrap()).unwrap();
        assert_eq!(output.title, "Báo cáo vận hành đã bổ sung QA");

        let events = service.list_events("ceo-revision-1").unwrap();
        assert!(events.iter().any(|event| matches!(
            event.kind,
            TaskEventKind::OwnerDecisionApplied {
                decision: OwnerDecision::RequestRevision
            }
        )));
        assert!(matches!(
            &events.last().unwrap().kind,
            TaskEventKind::ExecutionSucceeded { .. }
        ));
    }

    #[test]
    fn owner_approval_creates_specialist_tasks_and_blocks_unsupported_capabilities() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_ceo_plan_task(
                "ceo-plan-2",
                "Tạo báo cáo vận hành",
                plan(),
                TaskPriority::High,
                RuntimePreference::OpenAiApi,
                "plan-attempt-2",
            )
            .unwrap();

        let created = service
            .approve_ceo_plan(
                "ceo-plan-2",
                vec![
                    "planned-task-1".to_owned(),
                    "planned-task-2".to_owned(),
                    "planned-task-3".to_owned(),
                ],
            )
            .unwrap();

        assert_eq!(created.len(), 3);
        assert_eq!(created[0].agent_id, "research-data");
        assert_eq!(created[0].runtime_preference, RuntimePreference::OpenAiApi);
        assert_eq!(created[0].plan_id.as_deref(), Some("ceo-plan-2"));
        assert_eq!(created[0].plan_step, Some(1));
        assert_eq!(created[1].runtime_preference, RuntimePreference::CodexLocal);
        assert!(created[1]
            .blocked_reason
            .as_deref()
            .unwrap()
            .contains("Codex Local"));
        assert_eq!(created[2].runtime_preference, RuntimePreference::Auto);
        assert!(created[2].requires_gui);
        assert!(created[2]
            .blocked_reason
            .as_deref()
            .unwrap()
            .contains("GUI Automation"));

        let plan_task = service
            .list_tasks()
            .unwrap()
            .into_iter()
            .find(|task| task.id == "ceo-plan-2")
            .unwrap();
        assert_eq!(plan_task.status, TaskStatus::Accepted);
        let events = service.list_events("ceo-plan-2").unwrap();
        assert!(matches!(
            &events.last().unwrap().kind,
            TaskEventKind::AgentPlanApproved { .. }
        ));
    }

    #[test]
    fn rejects_code_workspace_assignment_to_any_agent_other_than_technology() {
        let mut invalid = plan();
        invalid.tasks[1].agent_id = "research".to_owned();
        assert!(super::validate_agent_plan(&invalid).is_err());
    }

    #[test]
    fn invalid_plan_or_capacity_failure_never_partially_creates_child_tasks() {
        let service = TaskService::new(SqliteTaskRepository::open_in_memory().unwrap());
        service
            .create_ceo_plan_task(
                "ceo-plan-3",
                "Tạo báo cáo vận hành",
                plan(),
                TaskPriority::Normal,
                RuntimePreference::OpenAiApi,
                "plan-attempt-3",
            )
            .unwrap();
        service
            .create_task(
                "active-1",
                "Existing task 1",
                "content",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        service
            .create_task(
                "active-2",
                "Existing task 2",
                "content",
                TaskPriority::Normal,
                false,
            )
            .unwrap();
        service
            .create_task(
                "active-3",
                "Existing task 3",
                "content",
                TaskPriority::Normal,
                false,
            )
            .unwrap();

        let result = service.approve_ceo_plan(
            "ceo-plan-3",
            vec![
                "planned-task-1".to_owned(),
                "planned-task-2".to_owned(),
                "planned-task-3".to_owned(),
            ],
        );
        assert!(result.is_err());
        let tasks = service.list_tasks().unwrap();
        assert!(!tasks
            .iter()
            .any(|task| task.id.starts_with("planned-task-")));
        assert_eq!(
            tasks
                .into_iter()
                .find(|task| task.id == "ceo-plan-3")
                .unwrap()
                .status,
            TaskStatus::AwaitingReview,
        );
    }
}
