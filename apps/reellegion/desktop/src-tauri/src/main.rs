#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD, Engine};
use std::io::Write;
use tauri::Manager;
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
fn open_link(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let target = tauri::Url::parse(&url).map_err(|e| e.to_string())?;
    if target.scheme() != "https"
        || !matches!(target.host_str(), Some("256btc.com" | "store.steampowered.com"))
    {
        return Err("Invalid destination".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_card(app: tauri::AppHandle, data: String) -> Result<(), String> {
    let png = STANDARD
        .decode(data.strip_prefix("data:image/png;base64,").ok_or("Missing PNG")?)
        .map_err(|e| e.to_string())?;
    if !png.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("Invalid PNG".into());
    }
    let folder = app.path().download_dir().map_err(|e| e.to_string())?;
    for n in 1..10000 {
        let path = folder.join(format!("ReelLegion-{n}.png"));
        match std::fs::File::create_new(&path) {
            Ok(mut file) => {
                file.write_all(&png).map_err(|e| e.to_string())?;
                return app.opener().reveal_item_in_dir(path).map_err(|e| e.to_string());
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("Download directory full".into())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![open_link, save_card])
        .run(tauri::generate_context!())
        .expect("ReelLegion");
}
