use super::domain::Task;
use super::service::{
    TaskEvent, TaskRepository, TaskRepositoryError, TaskRepositoryTransaction, TaskServiceError,
};
use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use std::path::Path;
use std::sync::Mutex;

const SCHEMA_VERSION: i64 = 1;

/// Core-owned durable task store. The connection is never shared with the
/// Execution Worker; all writes use BEGIN IMMEDIATE and commit task + event
/// changes atomically.
pub struct SqliteTaskRepository {
    connection: Mutex<Connection>,
}

impl SqliteTaskRepository {
    pub fn open(path: impl AsRef<Path>) -> Result<Self, String> {
        let connection = Connection::open(path).map_err(|error| error.to_string())?;
        Self::initialize(connection)
    }

    pub fn open_in_memory() -> Result<Self, String> {
        let connection = Connection::open_in_memory().map_err(|error| error.to_string())?;
        Self::initialize(connection)
    }

    fn initialize(mut connection: Connection) -> Result<Self, String> {
        connection
            .busy_timeout(std::time::Duration::from_secs(5))
            .map_err(|error| error.to_string())?;
        connection
            .pragma_update(None, "foreign_keys", "ON")
            .map_err(|error| error.to_string())?;
        connection
            .pragma_update(None, "journal_mode", "WAL")
            .map_err(|error| error.to_string())?;
        connection
            .pragma_update(None, "synchronous", "FULL")
            .map_err(|error| error.to_string())?;

        let version: i64 = connection
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .map_err(|error| error.to_string())?;
        if version > SCHEMA_VERSION {
            return Err(format!(
                "database schema version {version} is newer than this application supports ({SCHEMA_VERSION})"
            ));
        }

        if version == 0 {
            let transaction = connection
                .transaction_with_behavior(TransactionBehavior::Immediate)
                .map_err(|error| error.to_string())?;
            transaction
                .execute_batch(
                    "CREATE TABLE IF NOT EXISTS tasks (
                        task_id TEXT PRIMARY KEY NOT NULL,
                        revision INTEGER NOT NULL CHECK (revision >= 0),
                        created_order INTEGER NOT NULL UNIQUE CHECK (created_order > 0),
                        status TEXT NOT NULL,
                        agent_id TEXT NOT NULL,
                        priority TEXT NOT NULL,
                        requires_gui INTEGER NOT NULL CHECK (requires_gui IN (0, 1)),
                        payload_json TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_tasks_status_order
                        ON tasks(status, created_order);
                    CREATE TABLE IF NOT EXISTS task_events (
                        task_id TEXT NOT NULL,
                        sequence INTEGER NOT NULL CHECK (sequence > 0),
                        task_revision INTEGER NOT NULL CHECK (task_revision >= 0),
                        kind_json TEXT NOT NULL,
                        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY(task_id, sequence),
                        FOREIGN KEY(task_id) REFERENCES tasks(task_id) ON DELETE RESTRICT
                    );
                    CREATE INDEX IF NOT EXISTS idx_task_events_created
                        ON task_events(created_at);",
                )
                .map_err(|error| error.to_string())?;
            transaction
                .pragma_update(None, "user_version", SCHEMA_VERSION)
                .map_err(|error| error.to_string())?;
            transaction.commit().map_err(|error| error.to_string())?;
        }

        Ok(Self {
            connection: Mutex::new(connection),
        })
    }
}

struct SqliteTransaction<'tx, 'conn> {
    transaction: &'tx Transaction<'conn>,
}

impl TaskRepository for SqliteTaskRepository {
    fn transaction<T, F>(&self, operation: F) -> Result<T, TaskServiceError>
    where
        F: FnOnce(&mut dyn TaskRepositoryTransaction) -> Result<T, TaskServiceError>,
    {
        let mut connection = self
            .connection
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let transaction = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(storage_error)?;
        let mut adapter = SqliteTransaction {
            transaction: &transaction,
        };
        let result = operation(&mut adapter);
        drop(adapter);

        match result {
            Ok(value) => {
                transaction.commit().map_err(storage_error)?;
                Ok(value)
            }
            Err(error) => {
                // Dropping the uncommitted transaction rolls every mutation back.
                drop(transaction);
                Err(error)
            }
        }
    }
}

impl TaskRepositoryTransaction for SqliteTransaction<'_, '_> {
    fn list_tasks(&mut self) -> Result<Vec<Task>, TaskRepositoryError> {
        let mut statement = self
            .transaction
            .prepare("SELECT payload_json FROM tasks ORDER BY created_order, task_id")
            .map_err(storage_error)?;
        let rows = statement
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(storage_error)?;
        rows.map(|row| {
            let payload = row.map_err(storage_error)?;
            serde_json::from_str(&payload).map_err(storage_error)
        })
        .collect()
    }

    fn find_task(&mut self, task_id: &str) -> Result<Option<Task>, TaskRepositoryError> {
        let payload = self
            .transaction
            .query_row(
                "SELECT payload_json FROM tasks WHERE task_id = ?1",
                [task_id],
                |row| row.get::<_, String>(0),
            )
            .optional()
            .map_err(storage_error)?;
        payload
            .map(|value| serde_json::from_str(&value).map_err(storage_error))
            .transpose()
    }

    fn insert_task(&mut self, task: Task) -> Result<(), TaskRepositoryError> {
        let payload = serde_json::to_string(&task).map_err(storage_error)?;
        let revision = to_i64(task.revision)?;
        let created_order = to_i64(task.created_order)?;
        self.transaction
            .execute(
                "INSERT INTO tasks
                 (task_id, revision, created_order, status, agent_id, priority, requires_gui, payload_json)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    task.id,
                    revision,
                    created_order,
                    format!("{:?}", task.status).to_ascii_lowercase(),
                    task.agent_id,
                    format!("{:?}", task.priority).to_ascii_lowercase(),
                    task.requires_gui,
                    payload
                ],
            )
            .map_err(map_write_error)?;
        Ok(())
    }

    fn update_task(
        &mut self,
        task: Task,
        expected_revision: u64,
    ) -> Result<(), TaskRepositoryError> {
        let payload = serde_json::to_string(&task).map_err(storage_error)?;
        let expected = to_i64(expected_revision)?;
        let next = to_i64(task.revision)?;
        let changed = self
            .transaction
            .execute(
                "UPDATE tasks SET revision = ?1, status = ?2, agent_id = ?3,
                 priority = ?4, requires_gui = ?5, payload_json = ?6
                 WHERE task_id = ?7 AND revision = ?8",
                params![
                    next,
                    format!("{:?}", task.status).to_ascii_lowercase(),
                    task.agent_id,
                    format!("{:?}", task.priority).to_ascii_lowercase(),
                    task.requires_gui,
                    payload,
                    task.id,
                    expected
                ],
            )
            .map_err(storage_error)?;
        if changed != 1 {
            return Err(TaskRepositoryError::Conflict);
        }
        Ok(())
    }

    fn next_created_order(&mut self) -> Result<u64, TaskRepositoryError> {
        let current: i64 = self
            .transaction
            .query_row(
                "SELECT COALESCE(MAX(created_order), 0) FROM tasks",
                [],
                |row| row.get(0),
            )
            .map_err(storage_error)?;
        u64::try_from(current)
            .ok()
            .and_then(|value| value.checked_add(1))
            .ok_or_else(|| TaskRepositoryError::Storage("task creation order exhausted".to_owned()))
    }

    fn next_event_sequence(&mut self, task_id: &str) -> Result<u64, TaskRepositoryError> {
        let current: Option<i64> = self
            .transaction
            .query_row(
                "SELECT MAX(sequence) FROM task_events WHERE task_id = ?1",
                [task_id],
                |row| row.get(0),
            )
            .map_err(storage_error)?;
        current
            .unwrap_or(0)
            .try_into()
            .ok()
            .and_then(|value: u64| value.checked_add(1))
            .ok_or_else(|| TaskRepositoryError::Storage("task event sequence exhausted".to_owned()))
    }

    fn append_event(&mut self, event: TaskEvent) -> Result<(), TaskRepositoryError> {
        let kind = serde_json::to_string(&event.kind).map_err(storage_error)?;
        self.transaction
            .execute(
                "INSERT INTO task_events (task_id, sequence, task_revision, kind_json)
                 VALUES (?1, ?2, ?3, ?4)",
                params![
                    event.task_id,
                    to_i64(event.sequence)?,
                    to_i64(event.task_revision)?,
                    kind
                ],
            )
            .map_err(map_write_error)?;
        Ok(())
    }

    fn list_events(&mut self, task_id: &str) -> Result<Vec<TaskEvent>, TaskRepositoryError> {
        let mut statement = self
            .transaction
            .prepare(
                "SELECT sequence, task_revision, kind_json
                 FROM task_events WHERE task_id = ?1 ORDER BY sequence",
            )
            .map_err(storage_error)?;
        let rows = statement
            .query_map([task_id], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, String>(2)?,
                ))
            })
            .map_err(storage_error)?;
        rows.map(|row| {
            let (sequence, task_revision, kind_json) = row.map_err(storage_error)?;
            let sequence = u64::try_from(sequence).map_err(storage_error)?;
            let task_revision = u64::try_from(task_revision).map_err(storage_error)?;
            let kind = serde_json::from_str(&kind_json).map_err(storage_error)?;
            Ok(TaskEvent {
                task_id: task_id.to_owned(),
                task_revision,
                sequence,
                kind,
            })
        })
        .collect()
    }
}

fn to_i64(value: u64) -> Result<i64, TaskRepositoryError> {
    i64::try_from(value)
        .map_err(|_| TaskRepositoryError::Storage("numeric value exceeds SQLite integer range".to_owned()))
}

fn storage_error(error: impl std::fmt::Display) -> TaskRepositoryError {
    TaskRepositoryError::Storage(error.to_string())
}

fn map_write_error(error: rusqlite::Error) -> TaskRepositoryError {
    match error {
        rusqlite::Error::SqliteFailure(ref code, _)
            if code.code == rusqlite::ErrorCode::ConstraintViolation =>
        {
            TaskRepositoryError::Conflict
        }
        other => storage_error(other),
    }
}

#[cfg(test)]
mod tests {
    use super::SqliteTaskRepository;
    use crate::tasks::{
        domain::{OwnerDecision, RuntimeKind, TaskPriority, TaskStatus},
        service::TaskService,
    };

    #[test]
    fn sqlite_persists_tasks_and_ordered_events_across_reopen() {
        let path = std::env::temp_dir().join(format!(
            "avp-task-store-{}-{}.sqlite3",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        {
            let repository = SqliteTaskRepository::open(&path).unwrap();
            let service = TaskService::new(repository);
            service
                .create_task("task-1", "Create a lesson", "content", TaskPriority::Normal, false)
                .unwrap();
            service
                .start_attempt("task-1", "attempt-1", RuntimeKind::CodexLocal)
                .unwrap();
            service.mark_execution_succeeded("task-1").unwrap();
            service
                .apply_owner_decision("task-1", OwnerDecision::RequestRevision)
                .unwrap();
            assert_eq!(service.list_events("task-1").unwrap().len(), 4);
        }
        {
            let repository = SqliteTaskRepository::open(&path).unwrap();
            let service = TaskService::new(repository);
            let tasks = service.list_tasks().unwrap();
            assert_eq!(tasks.len(), 1);
            assert_eq!(tasks[0].status, TaskStatus::RevisionRequested);
            assert_eq!(tasks[0].attempts().len(), 1);
            assert_eq!(tasks[0].attempts()[0].id, "attempt-1");
            assert_eq!(service.list_events("task-1").unwrap().len(), 4);
        }
        let _ = std::fs::remove_file(&path);
        let _ = std::fs::remove_file(path.with_extension("sqlite3-wal"));
        let _ = std::fs::remove_file(path.with_extension("sqlite3-shm"));
    }

    #[test]
    fn failed_transaction_rolls_back_task_and_event_together() {
        use crate::tasks::service::{
            TaskEvent, TaskEventKind, TaskRepository, TaskRepositoryError,
            TaskRepositoryTransaction, TaskServiceError,
        };
        let repository = SqliteTaskRepository::open_in_memory().unwrap();
        let service = TaskService::new(repository);
        service
            .create_task("task-rollback", "Create a lesson", "content", TaskPriority::Normal, false)
            .unwrap();

        // A domain transition failure must not partially mutate the aggregate or append an event.
        assert!(service.mark_execution_succeeded("task-rollback").is_err());
        assert_eq!(service.list_tasks().unwrap()[0].status, TaskStatus::Queued);
        assert_eq!(service.list_events("task-rollback").unwrap().len(), 1);

        // Keep imports exercised by the repository contract test.
        let _ = std::marker::PhantomData::<(TaskEvent, TaskEventKind, TaskRepositoryError, TaskRepositoryTransaction, TaskRepository, TaskServiceError)>;
    }
}
