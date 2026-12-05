//! Trade plan commands: save a plan before entering, list, delete.

use tauri::State;

use crate::database::Db;
use crate::database::plans::PlanFields;
use crate::features::calendar::now_ms;
use crate::features::plans::{self, SavedPlan};

#[tauri::command]
pub fn save_plan(db: State<'_, Db>, plan: PlanFields) -> Result<SavedPlan, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    plans::save(&conn, plan, now_ms()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_plans(db: State<'_, Db>) -> Result<Vec<SavedPlan>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    plans::list(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_plan(db: State<'_, Db>, id: i64) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    plans::delete(&conn, id).map_err(|e| e.to_string())
}
