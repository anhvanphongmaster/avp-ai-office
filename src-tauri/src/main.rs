#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    #[cfg(windows)]
    {
        let args = std::env::args_os().skip(1).collect::<Vec<_>>();
        if args.first().and_then(|value| value.to_str()) == Some("--avp-worker") {
            let exit_code =
                avp_ai_office_lib::worker::process::run_worker_process(&args[1..]);
            std::process::exit(exit_code);
        }
    }

    // Worker mode is handled before acquiring the desktop single-instance
    // mutex, so the private child process never competes with the Core window.
    avp_ai_office_lib::run();
}
