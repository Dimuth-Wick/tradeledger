//! Reports command.

use tauri::State;

use crate::database::Db;
use crate::features::reports::{self, GroupBy, Report, TagShares};
use crate::features::trade_query::TradeQuery;

/// Stats per group for the trades matching `query` (sort/page ignored).
/// `tag_group` limits a tag report to one tag group.
#[tauri::command]
pub fn get_report(
    db: State<'_, Db>,
    query: TradeQuery,
    group_by: GroupBy,
    tag_group: Option<i64>,
) -> Result<Report, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    reports::query(&conn, &query, group_by, tag_group).map_err(|e| e.to_string())
}

/// Mistakes as a share of losing trades, setups as a share of all trades.
#[tauri::command]
pub fn get_tag_shares(db: State<'_, Db>, query: TradeQuery) -> Result<TagShares, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    reports::query_shares(&conn, &query).map_err(|e| e.to_string())
}
