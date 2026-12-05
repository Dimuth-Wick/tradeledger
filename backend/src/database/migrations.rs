//! Schema migrations, oldest first.
//!
//! Rules:
//! - Never edit or reorder a migration that has shipped; users' DBs already
//!   ran it. Add a new one at the end instead.
//! - SQLite's `PRAGMA user_version` stores how many have been applied, so on
//!   startup only the new ones run.
//!
//! Storage conventions (all tables are STRICT, so SQLite enforces types):
//! - Money / quantities / prices: TEXT holding a `rust_decimal` string
//!   ("0.00012345"). Exact, unlike REAL (floating point).
//! - Times: INTEGER milliseconds since 1970-01-01 UTC. Time zones are a
//!   display concern, handled in the UI layer.
//! - Enums: TEXT with a CHECK list, so a typo can never be stored.
//! - Booleans: INTEGER 0/1 with a CHECK.

use rusqlite_migration::{M, Migrations};

/// Bump together with adding a migration below; tests check they agree.
/// Test-only: the app itself just runs `to_latest()` and needn't know the number.
#[cfg(test)]
pub const LATEST_VERSION: u32 = 7;

pub fn migrations() -> Migrations<'static> {
    Migrations::new(vec![
        // v1: key → JSON value store for preferences (theme, dashboard layout…).
        M::up(
            "CREATE TABLE settings (
                key   TEXT PRIMARY KEY NOT NULL,
                value TEXT NOT NULL
            ) STRICT;",
        ),
        // v2: trading data (fills, trades, funding, tags, journal tables).
        M::up(V2_TRADING_SCHEMA),
        // v3: fills ↔ trades becomes many-to-many (a flip fill belongs to two
        // trades), and imported trades get a stable identity for regrouping.
        M::up(V3_ALLOCATIONS),
        // v4: the user's manual merge/split rules, kept across regroups.
        M::up(
            "CREATE TABLE grouping_overrides (
                id        INTEGER PRIMARY KEY,
                exchange  TEXT NOT NULL,
                market    TEXT NOT NULL CHECK (market IN ('spot', 'usdm')),
                symbol    TEXT NOT NULL,
                -- dedupe_hash of the fill the rule applies to (stable on re-import)
                fill_hash TEXT NOT NULL,
                kind      TEXT NOT NULL CHECK (kind IN ('merge', 'split')),
                -- one rule per fill: a newer merge/split replaces the older one
                UNIQUE (exchange, market, symbol, fill_hash)
            ) STRICT;",
        ),
        // v5: two take profits and two exits (sell part at each level).
        // JSON like {"firstPercent":"50","second":"115"}; NULL = one level.
        M::up(
            "ALTER TABLE trades ADD COLUMN target_split TEXT;
             ALTER TABLE trades ADD COLUMN exit_split TEXT;",
        ),
        // v6: playbooks become "trading rules": one formatted note plus
        // images. Old checklist rules are folded into the note as a list.
        M::up(V6_RULE_NOTES),
        // v7: trade plans made before entering (saved, then taken or deleted).
        M::up(V7_TRADE_PLANS),
    ])
}

const V7_TRADE_PLANS: &str = "
CREATE TABLE trade_plans (
    id            INTEGER PRIMARY KEY,
    created_at    INTEGER NOT NULL,
    market        TEXT    NOT NULL CHECK (market IN ('spot', 'usdm')),
    symbol        TEXT    NOT NULL,
    direction     TEXT    NOT NULL CHECK (direction IN ('long', 'short')),
    entry         TEXT    NOT NULL,
    stop_loss     TEXT,
    take_profit   TEXT,
    -- JSON like {\"firstPercent\":\"50\",\"second\":\"115\"}; NULL = one target
    target_split  TEXT,
    position_size TEXT,
    max_loss      TEXT,
    leverage      INTEGER,
    notes         TEXT    NOT NULL DEFAULT ''
) STRICT;
";

const V6_RULE_NOTES: &str = "
CREATE TABLE playbook_images (
    id          INTEGER PRIMARY KEY,
    playbook_id INTEGER NOT NULL REFERENCES playbooks(id) ON DELETE CASCADE,
    file_name   TEXT    NOT NULL,
    caption     TEXT    NOT NULL DEFAULT '',
    created_at  INTEGER NOT NULL
) STRICT;

UPDATE playbooks
   SET description = trim(
         description || char(10) || char(10) ||
         (SELECT group_concat('- ' || r.text, char(10) ORDER BY r.position, r.id)
            FROM playbook_rules r WHERE r.playbook_id = playbooks.id),
         char(10))
 WHERE EXISTS (SELECT 1 FROM playbook_rules r WHERE r.playbook_id = playbooks.id);

DELETE FROM playbook_checks;
DELETE FROM playbook_rules;
";

const V3_ALLOCATIONS: &str = "
-- SQLite can't drop a column that has a foreign key, so fills is rebuilt
-- without trade_id. Nothing references fills yet, so this is safe.
CREATE TABLE fills_v3 (
    id              INTEGER PRIMARY KEY,
    exchange        TEXT    NOT NULL,
    market          TEXT    NOT NULL CHECK (market IN ('spot', 'usdm')),
    symbol          TEXT    NOT NULL,
    side            TEXT    NOT NULL CHECK (side IN ('buy', 'sell')),
    qty             TEXT    NOT NULL,
    price           TEXT    NOT NULL,
    fee             TEXT    NOT NULL DEFAULT '0',
    fee_asset       TEXT    NOT NULL DEFAULT '',
    realized_pnl    TEXT,
    time            INTEGER NOT NULL,
    dedupe_hash     TEXT    NOT NULL UNIQUE,
    import_batch_id INTEGER REFERENCES import_batches(id) ON DELETE SET NULL
) STRICT;
INSERT INTO fills_v3
    SELECT id, exchange, market, symbol, side, qty, price, fee, fee_asset,
           realized_pnl, time, dedupe_hash, import_batch_id
    FROM fills;
DROP TABLE fills;
ALTER TABLE fills_v3 RENAME TO fills;
CREATE INDEX idx_fills_grouping ON fills(exchange, market, symbol, time);

-- Which part of a fill belongs to which trade. Rebuilt on every regroup.
CREATE TABLE fill_allocations (
    fill_id  INTEGER NOT NULL REFERENCES fills(id)  ON DELETE CASCADE,
    trade_id INTEGER NOT NULL REFERENCES trades(id) ON DELETE CASCADE,
    qty      TEXT    NOT NULL,
    is_entry INTEGER NOT NULL CHECK (is_entry IN (0, 1)),
    PRIMARY KEY (fill_id, trade_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX idx_alloc_trade ON fill_allocations(trade_id);

-- Imported trades: dedupe_hash of the fill that opened them. Lets a regroup
-- find the same trade again and keep the user's notes, plan and tags.
-- NULL for manual trades (several NULLs are allowed by a UNIQUE index).
ALTER TABLE trades ADD COLUMN group_key TEXT;
CREATE UNIQUE INDEX idx_trades_group_key ON trades(group_key);
";

const V2_TRADING_SCHEMA: &str = "
-- One row per imported file, so the user can see what came from where.
CREATE TABLE import_batches (
    id             INTEGER PRIMARY KEY,
    exchange       TEXT    NOT NULL,
    market         TEXT    NOT NULL CHECK (market IN ('spot', 'usdm')),
    file_name      TEXT    NOT NULL,
    imported_at    INTEGER NOT NULL,
    rows_total     INTEGER NOT NULL DEFAULT 0,
    rows_inserted  INTEGER NOT NULL DEFAULT 0,
    rows_duplicate INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE playbooks (
    id          INTEGER PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT ''
) STRICT;

CREATE TABLE playbook_rules (
    id          INTEGER PRIMARY KEY,
    playbook_id INTEGER NOT NULL REFERENCES playbooks(id) ON DELETE CASCADE,
    text        TEXT    NOT NULL,
    position    INTEGER NOT NULL DEFAULT 0
) STRICT;

-- A trade = one position from open to flat (built from fills, or manual).
CREATE TABLE trades (
    id            INTEGER PRIMARY KEY,
    exchange      TEXT    NOT NULL,
    market        TEXT    NOT NULL CHECK (market IN ('spot', 'usdm')),
    symbol        TEXT    NOT NULL,
    direction     TEXT    NOT NULL CHECK (direction IN ('long', 'short')),
    status        TEXT    NOT NULL CHECK (status IN ('open', 'closed')),
    open_time     INTEGER NOT NULL,
    close_time    INTEGER,
    qty           TEXT    NOT NULL,
    avg_entry     TEXT    NOT NULL,
    avg_exit      TEXT,
    leverage      INTEGER,
    gross_pnl     TEXT    NOT NULL DEFAULT '0',
    fees          TEXT    NOT NULL DEFAULT '0',
    funding       TEXT    NOT NULL DEFAULT '0',
    net_pnl       TEXT    NOT NULL DEFAULT '0',
    planned_entry TEXT,
    stop_loss     TEXT,
    take_profit   TEXT,
    planned_rr    TEXT,
    r_multiple    TEXT,
    notes         TEXT    NOT NULL DEFAULT '',
    -- Deleting a playbook keeps its trades, just unlinked.
    playbook_id   INTEGER REFERENCES playbooks(id) ON DELETE SET NULL,
    is_manual     INTEGER NOT NULL DEFAULT 0 CHECK (is_manual IN (0, 1))
) STRICT;
CREATE INDEX idx_trades_open_time ON trades(open_time);
CREATE INDEX idx_trades_symbol    ON trades(exchange, market, symbol);

-- Raw executions from the exchange. dedupe_hash makes re-importing the same
-- CSV harmless: a second copy of a row is rejected by the UNIQUE index.
CREATE TABLE fills (
    id              INTEGER PRIMARY KEY,
    exchange        TEXT    NOT NULL,
    market          TEXT    NOT NULL CHECK (market IN ('spot', 'usdm')),
    symbol          TEXT    NOT NULL,
    side            TEXT    NOT NULL CHECK (side IN ('buy', 'sell')),
    qty             TEXT    NOT NULL,
    price           TEXT    NOT NULL,
    fee             TEXT    NOT NULL DEFAULT '0',
    fee_asset       TEXT    NOT NULL DEFAULT '',
    realized_pnl    TEXT,
    time            INTEGER NOT NULL,
    dedupe_hash     TEXT    NOT NULL UNIQUE,
    -- Deleting a trade un-groups its fills (they stay, ready to regroup).
    trade_id        INTEGER REFERENCES trades(id) ON DELETE SET NULL,
    import_batch_id INTEGER REFERENCES import_batches(id) ON DELETE SET NULL
) STRICT;
CREATE INDEX idx_fills_grouping ON fills(exchange, market, symbol, time);
CREATE INDEX idx_fills_trade    ON fills(trade_id);

-- Futures funding payments (negative = paid, positive = received).
CREATE TABLE funding_events (
    id              INTEGER PRIMARY KEY,
    exchange        TEXT    NOT NULL,
    symbol          TEXT    NOT NULL,
    amount          TEXT    NOT NULL,
    time            INTEGER NOT NULL,
    dedupe_hash     TEXT    NOT NULL UNIQUE,
    trade_id        INTEGER REFERENCES trades(id) ON DELETE SET NULL,
    import_batch_id INTEGER REFERENCES import_batches(id) ON DELETE SET NULL
) STRICT;
CREATE INDEX idx_funding_trade ON funding_events(trade_id);

-- User-defined tags, e.g. group 'Mistake' → tags 'FOMO', 'Moved stop'.
CREATE TABLE tag_groups (
    id       INTEGER PRIMARY KEY,
    name     TEXT    NOT NULL UNIQUE,
    color    TEXT    NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE tags (
    id       INTEGER PRIMARY KEY,
    group_id INTEGER NOT NULL REFERENCES tag_groups(id) ON DELETE CASCADE,
    name     TEXT    NOT NULL,
    color    TEXT    NOT NULL DEFAULT '',
    UNIQUE (group_id, name)
) STRICT;

-- Link tables: rows vanish automatically when either side is deleted.
CREATE TABLE trade_tags (
    trade_id INTEGER NOT NULL REFERENCES trades(id) ON DELETE CASCADE,
    tag_id   INTEGER NOT NULL REFERENCES tags(id)   ON DELETE CASCADE,
    PRIMARY KEY (trade_id, tag_id)
) STRICT, WITHOUT ROWID;

-- Only the file name is stored; the image lives in the app-data folder.
CREATE TABLE screenshots (
    id         INTEGER PRIMARY KEY,
    trade_id   INTEGER NOT NULL REFERENCES trades(id) ON DELETE CASCADE,
    file_name  TEXT    NOT NULL,
    caption    TEXT    NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE custom_fields (
    id         INTEGER PRIMARY KEY,
    name       TEXT    NOT NULL UNIQUE,
    field_type TEXT    NOT NULL CHECK (field_type IN ('text', 'number', 'select', 'checkbox')),
    -- JSON array of choices for 'select' fields.
    options    TEXT    NOT NULL DEFAULT '[]',
    position   INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE custom_values (
    trade_id INTEGER NOT NULL REFERENCES trades(id)        ON DELETE CASCADE,
    field_id INTEGER NOT NULL REFERENCES custom_fields(id) ON DELETE CASCADE,
    value    TEXT    NOT NULL,
    PRIMARY KEY (trade_id, field_id)
) STRICT, WITHOUT ROWID;

CREATE TABLE playbook_checks (
    trade_id INTEGER NOT NULL REFERENCES trades(id)         ON DELETE CASCADE,
    rule_id  INTEGER NOT NULL REFERENCES playbook_rules(id) ON DELETE CASCADE,
    checked  INTEGER NOT NULL DEFAULT 0 CHECK (checked IN (0, 1)),
    PRIMARY KEY (trade_id, rule_id)
) STRICT, WITHOUT ROWID;
";

#[cfg(test)]
mod tests {
    use super::*;

    /// Catches SQL syntax errors and broken ordering in every migration.
    #[test]
    fn migrations_are_valid() {
        migrations().validate().unwrap();
    }

    #[test]
    fn latest_version_matches_migration_count() {
        let mut conn = rusqlite::Connection::open_in_memory().unwrap();
        migrations().to_latest(&mut conn).unwrap();
        let v: u32 = conn
            .pragma_query_value(None, "user_version", |r| r.get(0))
            .unwrap();
        assert_eq!(v, LATEST_VERSION);
    }

    #[test]
    fn all_planned_tables_exist() {
        let mut conn = rusqlite::Connection::open_in_memory().unwrap();
        migrations().to_latest(&mut conn).unwrap();
        let mut stmt = conn
            .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
            .unwrap();
        let tables: Vec<String> = stmt
            .query_map([], |r| r.get(0))
            .unwrap()
            .collect::<Result<_, _>>()
            .unwrap();
        for expected in [
            "custom_fields",
            "custom_values",
            "fill_allocations",
            "fills",
            "funding_events",
            "grouping_overrides",
            "import_batches",
            "playbook_checks",
            "playbook_images",
            "playbook_rules",
            "playbooks",
            "screenshots",
            "settings",
            "tag_groups",
            "tags",
            "trade_plans",
            "trade_tags",
            "trades",
        ] {
            assert!(tables.iter().any(|t| t == expected), "missing {expected}");
        }
    }

    /// v2 → v3 rebuilds `fills`; existing rows must survive with the same ids.
    #[test]
    fn upgrades_from_v2_keeping_fills() {
        let mut conn = rusqlite::Connection::open_in_memory().unwrap();
        conn.pragma_update(None, "foreign_keys", "ON").unwrap();
        migrations().to_version(&mut conn, 2).unwrap();
        conn.execute_batch(
            "INSERT INTO trades (id, exchange, market, symbol, direction, status, open_time, qty, avg_entry)
                 VALUES (7, 'binance', 'spot', 'ETHUSDT', 'long', 'open', 1, '1', '2000');
             INSERT INTO fills (id, exchange, market, symbol, side, qty, price, time, dedupe_hash, trade_id)
                 VALUES (42, 'binance', 'spot', 'ETHUSDT', 'buy', '1', '2000', 1, 'h', 7);",
        )
        .unwrap();

        migrations().to_latest(&mut conn).unwrap();

        let (id, hash): (i64, String) = conn
            .query_row("SELECT id, dedupe_hash FROM fills", [], |r| {
                Ok((r.get(0)?, r.get(1)?))
            })
            .unwrap();
        assert_eq!((id, hash.as_str()), (42, "h"));
        let has_trade_id: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM pragma_table_info('fills') WHERE name = 'trade_id'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(has_trade_id, 0);
        // The trade survives; its group_key starts empty.
        let key: Option<String> = conn
            .query_row("SELECT group_key FROM trades WHERE id = 7", [], |r| {
                r.get(0)
            })
            .unwrap();
        assert_eq!(key, None);
    }

    /// A v1 database (only `settings`) must upgrade to v2 and keep its data.
    #[test]
    fn upgrades_from_v1_keeping_settings() {
        let mut conn = rusqlite::Connection::open_in_memory().unwrap();
        migrations().to_version(&mut conn, 1).unwrap();
        conn.execute("INSERT INTO settings VALUES ('theme', '\"dark\"')", [])
            .unwrap();

        migrations().to_latest(&mut conn).unwrap();

        let theme: String = conn
            .query_row("SELECT value FROM settings WHERE key = 'theme'", [], |r| {
                r.get(0)
            })
            .unwrap();
        assert_eq!(theme, "\"dark\"");
    }

    /// v5 → v6 folds checklist rules into the playbook note, in order.
    #[test]
    fn upgrades_to_v6_folding_rules_into_the_note() {
        let mut conn = rusqlite::Connection::open_in_memory().unwrap();
        conn.pragma_update(None, "foreign_keys", "ON").unwrap();
        migrations().to_version(&mut conn, 5).unwrap();
        conn.execute_batch(
            "INSERT INTO playbooks (id, name, description) VALUES (1, 'Breakout', 'Clean range');
             INSERT INTO playbooks (id, name, description) VALUES (2, 'Empty', 'Just text');
             INSERT INTO playbook_rules (playbook_id, text, position) VALUES (1, 'Second', 1);
             INSERT INTO playbook_rules (playbook_id, text, position) VALUES (1, 'First', 0);",
        )
        .unwrap();

        migrations().to_latest(&mut conn).unwrap();

        let note = |id: i64| -> String {
            conn.query_row(
                "SELECT description FROM playbooks WHERE id = ?1",
                [id],
                |r| r.get(0),
            )
            .unwrap()
        };
        assert_eq!(
            note(1),
            "Clean range

- First
- Second"
        );
        assert_eq!(note(2), "Just text");
        let rules: i64 = conn
            .query_row("SELECT COUNT(*) FROM playbook_rules", [], |r| r.get(0))
            .unwrap();
        assert_eq!(rules, 0);
    }
}
