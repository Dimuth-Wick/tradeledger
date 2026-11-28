//! The app's "vibe": a color mood for backgrounds, lines and glows (text
//! colors never change). Plain is the default. Saved in `settings.vibe`;
//! the UI sets `<html data-vibe="…">` from what Rust returns.

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::database::{DbError, settings};

const KEY: &str = "vibe";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Vibe {
    /// Clean white (or dark) with no tint.
    Plain,
    Orange,
    Purple,
    Blue,
    Green,
    Pink,
    Teal,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct VibeChoice {
    pub id: Vibe,
    pub name: &'static str,
    /// Swatch color for the picker ("#rrggbb").
    pub swatch: &'static str,
}

/// The picker's choices, Plain first.
pub const CHOICES: [VibeChoice; 7] = [
    VibeChoice {
        id: Vibe::Plain,
        name: "Plain",
        swatch: "#e6e6e6",
    },
    VibeChoice {
        id: Vibe::Orange,
        name: "Orange",
        swatch: "#ff7a18",
    },
    VibeChoice {
        id: Vibe::Purple,
        name: "Purple",
        swatch: "#7c4dff",
    },
    VibeChoice {
        id: Vibe::Blue,
        name: "Blue",
        swatch: "#2f6fe0",
    },
    VibeChoice {
        id: Vibe::Green,
        name: "Green",
        swatch: "#1fb978",
    },
    VibeChoice {
        id: Vibe::Pink,
        name: "Pink",
        swatch: "#ff4d8d",
    },
    VibeChoice {
        id: Vibe::Teal,
        name: "Teal",
        swatch: "#0fb5b5",
    },
];

/// Saved vibe; Plain if none is saved or the value is unknown.
pub fn load(conn: &Connection) -> Result<Vibe, DbError> {
    Ok(settings::get(conn, KEY)?
        .and_then(|v| serde_json::from_value(v).ok())
        .unwrap_or(Vibe::Plain))
}

pub fn save(conn: &Connection, vibe: Vibe) -> Result<Vibe, DbError> {
    settings::set(conn, KEY, &json!(vibe))?;
    Ok(vibe)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::open_in_memory;

    #[test]
    fn plain_by_default_and_remembered() {
        let conn = open_in_memory().unwrap();
        assert_eq!(load(&conn).unwrap(), Vibe::Plain);
        save(&conn, Vibe::Purple).unwrap();
        assert_eq!(load(&conn).unwrap(), Vibe::Purple);
    }

    #[test]
    fn unknown_saved_value_falls_back_to_plain() {
        let conn = open_in_memory().unwrap();
        settings::set(&conn, KEY, &json!("neon")).unwrap();
        assert_eq!(load(&conn).unwrap(), Vibe::Plain);
    }

    #[test]
    fn choices_start_with_plain_and_are_unique() {
        assert_eq!(CHOICES[0].id, Vibe::Plain);
        let ids: std::collections::HashSet<_> = CHOICES.iter().map(|c| c.id).collect();
        assert_eq!(ids.len(), CHOICES.len());
        assert_eq!(serde_json::to_value(Vibe::Orange).unwrap(), json!("orange"));
    }
}
