//! Dashboard layout commands.

use tauri::State;

use crate::database::Db;
use crate::features::dashboard_layout::{self, LayoutItem};

#[tauri::command]
pub fn get_dashboard_layout(db: State<'_, Db>) -> Result<Vec<LayoutItem>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    dashboard_layout::load(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_dashboard_layout(
    db: State<'_, Db>,
    items: Vec<LayoutItem>,
) -> Result<Vec<LayoutItem>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    dashboard_layout::save(&conn, &items).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn reset_dashboard_layout(db: State<'_, Db>) -> Result<Vec<LayoutItem>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    dashboard_layout::reset(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_hidden_widgets(db: State<'_, Db>) -> Result<Vec<String>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    dashboard_layout::load_hidden(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_hidden_widgets(db: State<'_, Db>, ids: Vec<String>) -> Result<Vec<String>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    dashboard_layout::save_hidden(&conn, &ids).map_err(|e| e.to_string())
}
