//! Trade plans saved before entering. Plain SQL only; checks and the
//! plan's numbers live in `crate::features::plans`.

use rusqlite::{Connection, Row, params};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};

use super::DbError;
use super::sql::{SqlDec, dec, opt_dec};
use crate::models::{Direction, Market, TargetSplit, TimestampMs};

/// What a plan holds: what you would enter, where you'd get out, and how
/// much you're willing to lose.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanFields {
    pub market: Market,
    pub symbol: String,
    pub direction: Direction,
    pub entry: Decimal,
    pub stop_loss: Option<Decimal>,
    pub take_profit: Option<Decimal>,
    #[serde(default)]
    pub target_split: Option<TargetSplit>,
    pub position_size: Option<Decimal>,
    pub max_loss: Option<Decimal>,
    pub leverage: Option<u32>,
    #[serde(default)]
    pub notes: String,
}

pub fn insert(conn: &Connection, p: &PlanFields, created_at: TimestampMs) -> Result<i64, DbError> {
    let split = p
        .target_split
        .map(|s| serde_json::to_string(&s).unwrap_or_default());
    conn.execute(
        "INSERT INTO trade_plans
            (created_at, market, symbol, direction, entry, stop_loss, take_profit,
             target_split, position_size, max_loss, leverage, notes)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
        params![
            created_at,
            p.market,
            p.symbol,
            p.direction,
            SqlDec(p.entry),
            p.stop_loss.map(SqlDec),
            p.take_profit.map(SqlDec),
            split,
            p.position_size.map(SqlDec),
            p.max_loss.map(SqlDec),
            p.leverage,
            p.notes,
        ],
    )?;
    Ok(conn.last_insert_rowid())
}

fn read(r: &Row<'_>) -> rusqlite::Result<(i64, TimestampMs, PlanFields)> {
    let split: Option<String> = r.get("target_split")?;
    Ok((
        r.get("id")?,
        r.get("created_at")?,
        PlanFields {
            market: r.get("market")?,
            symbol: r.get("symbol")?,
            direction: r.get("direction")?,
            entry: dec(r, "entry")?,
            stop_loss: opt_dec(r, "stop_loss")?,
            take_profit: opt_dec(r, "take_profit")?,
            target_split: split.and_then(|t| serde_json::from_str(&t).ok()),
            position_size: opt_dec(r, "position_size")?,
            max_loss: opt_dec(r, "max_loss")?,
            leverage: r.get("leverage")?,
            notes: r.get("notes")?,
        },
    ))
}

/// Newest first.
pub fn list(conn: &Connection) -> Result<Vec<(i64, TimestampMs, PlanFields)>, DbError> {
    let mut stmt = conn.prepare("SELECT * FROM trade_plans ORDER BY created_at DESC, id DESC")?;
    let rows = stmt.query_map([], read)?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

/// True if a plan was deleted.
pub fn delete(conn: &Connection, id: i64) -> Result<bool, DbError> {
    Ok(conn.execute("DELETE FROM trade_plans WHERE id = ?1", [id])? > 0)
}
