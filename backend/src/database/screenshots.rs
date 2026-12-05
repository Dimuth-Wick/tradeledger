//! Image rows: trade screenshots and trading-rule images. The image files
//! themselves are handled by `crate::features::screenshots`; the DB only
//! stores the generated file name.

use rusqlite::{Connection, OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};

use super::DbError;
use crate::models::TimestampMs;

/// What an image belongs to: a trade or a trading-rules card (playbook).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Trade,
    Rule,
}

impl Kind {
    // Fixed table/column names only, never user input, so formatting them
    // into SQL is safe.
    fn table(self) -> &'static str {
        match self {
            Kind::Trade => "screenshots",
            Kind::Rule => "playbook_images",
        }
    }

    fn owner_column(self) -> &'static str {
        match self {
            Kind::Trade => "trade_id",
            Kind::Rule => "playbook_id",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Screenshot {
    pub id: i64,
    /// The trade id, or the playbook id for a rule image.
    pub owner_id: i64,
    pub file_name: String,
    pub caption: String,
    pub created_at: TimestampMs,
}

fn from_row(r: &Row<'_>) -> rusqlite::Result<Screenshot> {
    Ok(Screenshot {
        id: r.get("id")?,
        owner_id: r.get("owner_id")?,
        file_name: r.get("file_name")?,
        caption: r.get("caption")?,
        created_at: r.get("created_at")?,
    })
}

fn select(kind: Kind) -> String {
    format!(
        "SELECT id, {} AS owner_id, file_name, caption, created_at FROM {}",
        kind.owner_column(),
        kind.table()
    )
}

pub fn insert(
    conn: &Connection,
    kind: Kind,
    owner_id: i64,
    file_name: &str,
    caption: &str,
    created_at: TimestampMs,
) -> Result<i64, DbError> {
    conn.execute(
        &format!(
            "INSERT INTO {} ({}, file_name, caption, created_at) VALUES (?1, ?2, ?3, ?4)",
            kind.table(),
            kind.owner_column()
        ),
        params![owner_id, file_name, caption, created_at],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn get(conn: &Connection, kind: Kind, id: i64) -> Result<Option<Screenshot>, DbError> {
    Ok(conn
        .query_row(&format!("{} WHERE id = ?1", select(kind)), [id], from_row)
        .optional()?)
}

/// Oldest first, so the order matches when they were added.
pub fn list_for(conn: &Connection, kind: Kind, owner_id: i64) -> Result<Vec<Screenshot>, DbError> {
    let mut stmt = conn.prepare(&format!(
        "{} WHERE {} = ?1 ORDER BY created_at, id",
        select(kind),
        kind.owner_column()
    ))?;
    let rows = stmt.query_map([owner_id], from_row)?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

pub fn set_caption(conn: &Connection, kind: Kind, id: i64, caption: &str) -> Result<bool, DbError> {
    Ok(conn.execute(
        &format!("UPDATE {} SET caption = ?1 WHERE id = ?2", kind.table()),
        params![caption, id],
    )? > 0)
}

pub fn delete(conn: &Connection, kind: Kind, id: i64) -> Result<bool, DbError> {
    Ok(conn.execute(&format!("DELETE FROM {} WHERE id = ?1", kind.table()), [id])? > 0)
}

/// Every file name still referenced, both kinds (to find leftover files).
pub fn all_file_names(conn: &Connection) -> Result<Vec<String>, DbError> {
    let mut stmt = conn.prepare(
        "SELECT file_name FROM screenshots UNION ALL SELECT file_name FROM playbook_images",
    )?;
    let rows = stmt.query_map([], |r| r.get(0))?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}
