#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Desktop shell: a window, durable saves, and read-only media. It opens no network connection.
mod media;
mod saves;
mod wave;

use std::fs::{self, File};
use std::path::PathBuf;
use tauri::{AppHandle, Manager, State, Window};
use tauri_plugin_dialog::DialogExt;

/// Held for the life of the program, so two windows can never write the same slot.
struct Shell {
    saves: PathBuf,
    _lock: File,
}

#[tauri::command(async)]
fn save_read(s: State<Shell>, slot: u8) -> Result<saves::Copies, String> {
    saves::read(&s.saves, slot)
}
#[tauri::command(async)]
fn save_write(s: State<Shell>, slot: u8, text: String) -> Result<(), String> {
    saves::write(&s.saves, slot, &text)
}
#[tauri::command(async)]
fn save_replace(s: State<Shell>, slot: u8, text: Option<String>) -> Result<(), String> {
    saves::replace(&s.saves, slot, text.as_deref())
}
#[tauri::command(async)]
fn save_quarantine(s: State<Shell>, slot: u8, text: String) -> Result<(), String> {
    saves::quarantine(&s.saves, slot, &text)
}
#[tauri::command(async)]
fn meta_get(s: State<Shell>, key: String) -> Result<Option<String>, String> {
    saves::meta_get(&s.saves, &key)
}
#[tauri::command(async)]
fn meta_set(s: State<Shell>, key: String, value: String) -> Result<(), String> {
    saves::meta_set(&s.saves, &key, &value)
}

/// Writes text to a file the player picks. Returns false when the player closes the dialog.
#[tauri::command(async)]
fn export_text(window: Window, name: String, text: String) -> Result<bool, String> {
    let name: String = name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .take(80)
        .collect();
    let pick = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("Go to Hell : GOD Won't Follow", &["json"])
        .set_file_name(name)
        .blocking_save_file();
    let Some(path) = pick.and_then(|p| p.into_path().ok()) else {
        return Ok(false);
    };
    fs::write(path, text).map_err(|e| format!("The file could not be written ({}).", e.kind()))?;
    Ok(true)
}
/// Largest picture the photo mode can produce, with room to spare.
const IMAGE_LIMIT: usize = 64 * 1024 * 1024;
/// True for a PNG file of an acceptable size.
fn is_png(bytes: &[u8]) -> bool {
    bytes.len() <= IMAGE_LIMIT && bytes.starts_with(b"\x89PNG\r\n\x1a\n")
}
/// Writes a photo to a file the player picks. Returns false when the player closes the dialog.
#[tauri::command(async)]
fn export_image(window: Window, request: tauri::ipc::Request<'_>) -> Result<bool, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("The picture did not arrive.".into());
    };
    if !is_png(bytes) {
        return Err("This is not a picture the game can save.".into());
    }
    let name: String = request
        .headers()
        .get("x-name")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("go-to-hell.png")
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .take(80)
        .collect();
    let pick = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("PNG", &["png"])
        .set_file_name(name)
        .blocking_save_file();
    let Some(path) = pick.and_then(|p| p.into_path().ok()) else {
        return Ok(false);
    };
    fs::write(path, bytes).map_err(|e| format!("The file could not be written ({}).", e.kind()))?;
    Ok(true)
}
/// Reads a file the player picks.
#[tauri::command(async)]
fn import_text(window: Window) -> Result<Option<String>, String> {
    let pick = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("Go to Hell : GOD Won't Follow", &["json"])
        .blocking_pick_file();
    let Some(path) = pick.and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    let text = saves::text_of(&path)?;
    match text {
        Some(t) if t.len() as u64 > saves::MAX_BYTES => Err("This file is larger than 8 MiB.".into()),
        t => Ok(t),
    }
}
#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .register_asynchronous_uri_scheme_protocol("media", |ctx, request, responder| {
            let app = ctx.app_handle().clone();
            // Large sound files are read off the window's thread.
            std::thread::spawn(move || {
                let root = if cfg!(debug_assertions) {
                    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../public")
                } else {
                    app.path().resource_dir().unwrap_or_default().join("media")
                };
                responder.respond(media::serve(&root, request.uri().path()));
            });
        })
        .setup(|app| {
            // Another folder can be named for testing or for a portable copy, so tests never touch real saves.
            let data = match std::env::var_os("VERTICAL_VANIA_DATA").map(PathBuf::from) {
                Some(folder) if folder.is_absolute() => folder,
                _ => app.path().app_data_dir()?,
            };
            fs::create_dir_all(&data)?;
            let lock = File::create(data.join("instance.lock"))?;
            if lock.try_lock().is_err() {
                use tauri_plugin_dialog::MessageDialogKind;
                let handle = app.handle().clone();
                app.dialog()
                    .message("Go to Hell : GOD Won't Follow is already open.")
                    .title("Go to Hell : GOD Won't Follow")
                    .kind(MessageDialogKind::Info)
                    .show(move |_| handle.exit(0));
                return Ok(());
            }
            app.manage(Shell {
                saves: data.join("saves"),
                _lock: lock,
            });
            // The window is made here and not by the configuration, because the page must not start before the lock is held.
            let window = app.config().app.windows.first().cloned().ok_or("the window is not configured")?;
            tauri::WebviewWindowBuilder::from_config(app.handle(), &window)?.build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            save_read,
            save_write,
            save_replace,
            save_quarantine,
            meta_get,
            meta_set,
            export_text,
            export_image,
            import_text,
            quit
        ])
        .run(tauri::generate_context!())
        .expect("Go to Hell : GOD Won't Follow could not open its window");
}
