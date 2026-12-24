use std::sync::{
    atomic::{AtomicBool, Ordering},
    OnceLock,
};
use tauri::Manager;

static SHUTDOWN_IN_PROGRESS: AtomicBool = AtomicBool::new(false);

// Bounded framing codec and strict envelope validation for Worker transport.
pub(crate) mod protocol;
pub mod worker;

// Task lifecycle and admission rules; persistence is supplied by the future Task Service.
mod permissions;
mod tasks;

use tauri::Manager;

#[cfg(windows)]
use std::{ffi::c_void, time::Duration};

/// Keeps the named mutex handle alive for the lifetime of the main process.
/// The handle is intentionally not closed until process termination.
#[cfg(windows)]
static INSTANCE_MUTEX: OnceLock<usize> = OnceLock::new();

#[cfg(windows)]
const ERROR_ALREADY_EXISTS: u32 = 183;
#[cfg(windows)]
const SW_RESTORE: i32 = 9;

#[cfg(windows)]
#[link(name = "kernel32")]
extern "system" {
    fn CreateMutexW(attributes: *mut c_void, initial_owner: i32, name: *const u16) -> *mut c_void;
    fn GetLastError() -> u32;
}

#[cfg(windows)]
#[link(name = "user32")]
extern "system" {
    fn FindWindowW(class_name: *const u16, window_name: *const u16) -> *mut c_void;
    fn ShowWindow(window: *mut c_void, command: i32) -> i32;
    fn SetForegroundWindow(window: *mut c_void) -> i32;
}

/// Returns true only for the process that owns the application instance.
/// If another instance exists, its window is restored and brought forward.
#[cfg(windows)]
fn acquire_single_instance() -> Result<bool, String> {
    let mutex_name: Vec<u16> = "Local\\AVP_AI_OFFICE_SINGLE_INSTANCE_V1"
        .encode_utf16()
        .chain(std::iter::once(0))
        .collect();

    // SAFETY: the name is a valid, NUL-terminated UTF-16 string and the
    // default security descriptor applies the current user's default DACL.
    let handle = unsafe { CreateMutexW(std::ptr::null_mut(), 1, mutex_name.as_ptr()) };
    if handle.is_null() {
        // Do not start without the single-instance guard: duplicate Core/Worker
        // ownership would violate the desktop process model.
        return Err(format!(
            "Could not create the single-instance mutex (Win32 error {}).",
            unsafe { GetLastError() }
        ));
    }

    let last_error = unsafe { GetLastError() };
    if last_error == ERROR_ALREADY_EXISTS {
        let title: Vec<u16> = "AVP AI OFFICE"
            .encode_utf16()
            .chain(std::iter::once(0))
            .collect();

        // The first process may still be creating its WebView window.
        for _ in 0..30 {
            let window = unsafe { FindWindowW(std::ptr::null(), title.as_ptr()) };
            if !window.is_null() {
                unsafe {
                    ShowWindow(window, SW_RESTORE);
                    SetForegroundWindow(window);
                }
                break;
            }
            thread::sleep(Duration::from_millis(100));
        }
        return Ok(false);
    }

    INSTANCE_MUTEX
        .set(handle as usize)
        .map_err(|_| "The single-instance mutex was initialized twice.".to_string())?;
    Ok(true)
}

#[cfg(not(windows))]
fn acquire_single_instance() -> Result<bool, String> {
    Ok(true)
}

/// Returns the actual integration boundary currently available in this desktop build.
/// Only a successful invocation proves that the frontend can reach the Tauri Core.
fn desktop_health_snapshot() -> [&'static str; 5] {
    [
        "ready",
        worker::runtime::health_code(),
        "partial",
        "not_implemented",
        "not_implemented",
    ]
}

#[tauri::command]
fn get_desktop_health() -> Vec<&'static str> {
    desktop_health_snapshot().to_vec()
}

/// Restarts only the Core-owned Worker control process. This does not enable
/// task dispatch or change runtime/permission policy.
#[tauri::command]
fn restart_execution_worker() -> Result<(), String> {
    worker::runtime::restart_core_worker_supervisor()
}

#[cfg(test)]
mod tests {
    use super::desktop_health_snapshot;

    #[test]
    fn reports_only_the_native_core_as_ready() {
        assert_eq!(
            desktop_health_snapshot(),
            [
                "ready",
                crate::worker::runtime::health_code(),
                "partial",
                "not_implemented",
                "not_implemented",
            ]
        );
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    match acquire_single_instance() {
        Ok(true) => {}
        Ok(false) => return,
        Err(error) => {
            eprintln!("AVP AI OFFICE startup blocked: {error}");
            return;
        }
    }

    tauri::Builder::default()
        .setup(|_app| {
            worker::runtime::start_core_worker_supervisor();
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Keep the UI responsive while the Core asks Worker to shut
                // down, waits for the bounded grace period, and reaps the child.
                api.prevent_close();

                if !SHUTDOWN_IN_PROGRESS.swap(true, Ordering::AcqRel) {
                    let app = window.app_handle().clone();
                    std::thread::spawn(move || {
                        worker::runtime::stop_core_worker_supervisor();
                        app.exit(0);
                    });
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_desktop_health,
            restart_execution_worker
        ])
        .run(tauri::generate_context!())
        .expect("error while running AVP AI OFFICE");
}
