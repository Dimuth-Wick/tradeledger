//! The leverage quick picks on the trade form (e.g. 4x 5x 6x 7x). You pick
//! which numbers show in Settings; any other leverage can still be typed.
//! Saved in `settings.leverage_choices`.

use rusqlite::Connection;
use serde_json::json;
use thiserror::Error;

use crate::database::{DbError, settings};

const KEY: &str = "leverage_choices";

/// Shown until you choose your own.
pub const DEFAULT: [u32; 4] = [4, 5, 6, 7];

/// Highest leverage Binance USDT-M futures allow.
pub const MAX_LEVERAGE: u32 = 125;

/// More than this would crowd the form.
pub const MAX_CHOICES: usize = 8;

#[derive(Debug, Error)]
pub enum LeverageError {
    #[error("leverage must be between 1 and {MAX_LEVERAGE}")]
    OutOfRange,
    #[error("pick at most {MAX_CHOICES} quick picks")]
    TooMany,
    #[error(transparent)]
    Db(#[from] DbError),
}

/// Sorted, no repeats, each 1..=125, at most 8.
pub fn tidy(mut choices: Vec<u32>) -> Result<Vec<u32>, LeverageError> {
    if choices.iter().any(|&v| v == 0 || v > MAX_LEVERAGE) {
        return Err(LeverageError::OutOfRange);
    }
    choices.sort_unstable();
    choices.dedup();
    if choices.len() > MAX_CHOICES {
        return Err(LeverageError::TooMany);
    }
    Ok(choices)
}

/// Saved quick picks; the default if none are saved or the value is broken.
pub fn load(conn: &Connection) -> Result<Vec<u32>, DbError> {
    Ok(settings::get(conn, KEY)?
        .and_then(|v| serde_json::from_value::<Vec<u32>>(v).ok())
        .and_then(|v| tidy(v).ok())
        .unwrap_or_else(|| DEFAULT.to_vec()))
}

pub fn save(conn: &Connection, choices: Vec<u32>) -> Result<Vec<u32>, LeverageError> {
    let choices = tidy(choices)?;
    settings::set(conn, KEY, &json!(choices))?;
    Ok(choices)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::open_in_memory;

    #[test]
    fn default_until_saved_then_remembered_sorted() {
        let conn = open_in_memory().unwrap();
        assert_eq!(load(&conn).unwrap(), vec![4, 5, 6, 7]);
        assert_eq!(save(&conn, vec![6, 4, 6, 10]).unwrap(), vec![4, 6, 10]);
        assert_eq!(load(&conn).unwrap(), vec![4, 6, 10]);
        // No quick picks at all is allowed.
        save(&conn, vec![]).unwrap();
        assert_eq!(load(&conn).unwrap(), Vec::<u32>::new());
    }

    #[test]
    fn bad_choices_are_refused() {
        assert!(matches!(tidy(vec![0]), Err(LeverageError::OutOfRange)));
        assert!(matches!(tidy(vec![126]), Err(LeverageError::OutOfRange)));
        assert!(matches!(
            tidy((1..=9).collect()),
            Err(LeverageError::TooMany)
        ));
        assert_eq!(tidy(vec![125, 1]).unwrap(), vec![1, 125]);
    }

    #[test]
    fn broken_saved_value_falls_back_to_default() {
        let conn = open_in_memory().unwrap();
        settings::set(&conn, KEY, &json!("lots")).unwrap();
        assert_eq!(load(&conn).unwrap(), DEFAULT.to_vec());
        settings::set(&conn, KEY, &json!([500])).unwrap();
        assert_eq!(load(&conn).unwrap(), DEFAULT.to_vec());
    }
}
