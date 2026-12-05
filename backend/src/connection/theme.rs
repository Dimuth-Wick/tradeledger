//! Theme and preference commands for the Settings page.

use tauri::State;

use crate::database::Db;
use crate::features::leverage;
use crate::features::theme::{self, AccentPreset, Mode, Theme};
use crate::features::vibe::{self, Vibe, VibeChoice};

#[tauri::command]
pub fn get_theme(db: State<'_, Db>) -> Result<Theme, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    theme::load(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_theme(db: State<'_, Db>, mode: Mode, accent: String) -> Result<Theme, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    theme::save(&conn, mode, &accent).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_accent_presets() -> Result<Vec<AccentPreset>, String> {
    Ok(theme::PRESETS.to_vec())
}

/// The color mood (Plain by default).
#[tauri::command]
pub fn get_vibe(db: State<'_, Db>) -> Result<Vibe, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    vibe::load(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_vibe(db: State<'_, Db>, vibe: Vibe) -> Result<Vibe, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    vibe::save(&conn, vibe).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_vibes() -> Result<Vec<VibeChoice>, String> {
    Ok(vibe::CHOICES.to_vec())
}

/// The leverage quick picks shown on the trade form.
#[tauri::command]
pub fn get_leverage_choices(db: State<'_, Db>) -> Result<Vec<u32>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    leverage::load(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_leverage_choices(db: State<'_, Db>, choices: Vec<u32>) -> Result<Vec<u32>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    leverage::save(&conn, choices).map_err(|e| e.to_string())
}
