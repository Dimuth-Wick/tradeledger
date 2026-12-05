//! Trade plans: written down before entering, when there's no time to work
//! out the size at the moment of the trade. Saved, then taken (turned into
//! a trade on the form) or deleted.

use rusqlite::Connection;
use rust_decimal::Decimal;
use serde::Serialize;

use crate::database::plans::{self as db, PlanFields};
use crate::features::trade_entry::{
    PlanInput, PlanPreview, SizeInput, TradeError, plan_preview, size_for_risk,
};
use crate::models::{Market, TimestampMs};

/// A saved plan with its numbers (R:R, loss at stop, profit at target).
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedPlan {
    pub id: i64,
    pub created_at: TimestampMs,
    #[serde(flatten)]
    pub plan: PlanFields,
    /// The typed size, or the one worked out from max loss.
    pub size: Option<Decimal>,
    pub numbers: PlanPreview,
}

fn invalid(msg: &str) -> TradeError {
    TradeError::Invalid(msg.to_string())
}

/// Checks a plan and tidies it: the symbol in capitals, no leverage on
/// spot. A size left empty stays empty (it follows max loss).
pub fn tidy(mut p: PlanFields) -> Result<PlanFields, TradeError> {
    p.symbol = p.symbol.trim().to_uppercase();
    if p.symbol.is_empty() {
        return Err(invalid("choose a pair"));
    }
    if p.stop_loss.is_none() && p.take_profit.is_none() {
        return Err(invalid("add a stop loss or take profit to the plan"));
    }
    if p.max_loss.is_some_and(|v| v <= Decimal::ZERO) {
        return Err(invalid("max loss must be greater than 0"));
    }
    if p.market == Market::Spot {
        p.leverage = None;
    }
    if p.leverage == Some(0) {
        return Err(invalid("leverage must be at least 1"));
    }
    // Same checks as the risk-plan boxes: prices > 0, stop and targets on
    // the right side of the entry.
    numbers(&p)?;
    Ok(p)
}

/// The size the plan trades: the typed one, else worked out from max loss
/// (when there is a stop loss), else none.
pub fn size(p: &PlanFields) -> Result<Option<Decimal>, TradeError> {
    if p.position_size.is_some() {
        return Ok(p.position_size);
    }
    let (Some(max_loss), Some(stop_loss)) = (p.max_loss, p.stop_loss) else {
        return Ok(None);
    };
    let sized = size_for_risk(&SizeInput {
        direction: p.direction,
        entry: p.entry,
        stop_loss,
        max_loss,
    })?;
    Ok(Some(sized.position_size))
}

/// The size used and the plan's numbers at that size.
fn numbers(p: &PlanFields) -> Result<(Option<Decimal>, PlanPreview), TradeError> {
    let size = size(p)?;
    let preview = plan_preview(&PlanInput {
        direction: p.direction,
        entry: p.entry,
        stop_loss: p.stop_loss,
        take_profit: p.take_profit,
        position_size: size,
        target_split: p.target_split,
    })?;
    Ok((size, preview))
}

pub fn save(conn: &Connection, p: PlanFields, now: TimestampMs) -> Result<SavedPlan, TradeError> {
    let plan = tidy(p)?;
    let (size, numbers) = numbers(&plan)?;
    let id = db::insert(conn, &plan, now)?;
    Ok(SavedPlan {
        id,
        created_at: now,
        plan,
        size,
        numbers,
    })
}

/// Every saved plan, newest first. A plan whose numbers no longer work out
/// still shows, without numbers.
pub fn list(conn: &Connection) -> Result<Vec<SavedPlan>, TradeError> {
    Ok(db::list(conn)?
        .into_iter()
        .map(|(id, created_at, plan)| {
            let (size, numbers) = numbers(&plan).unwrap_or((
                None,
                PlanPreview {
                    planned_rr: None,
                    loss_at_stop: None,
                    profit_at_target: None,
                    fees: None,
                },
            ));
            SavedPlan {
                id,
                created_at,
                plan,
                size,
                numbers,
            }
        })
        .collect())
}

pub fn delete(conn: &Connection, id: i64) -> Result<(), TradeError> {
    if db::delete(conn, id)? {
        Ok(())
    } else {
        Err(invalid(&format!("plan {id} not found")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::open_in_memory;
    use crate::models::{Direction, TargetSplit};
    use rust_decimal_macros::dec;

    // Fake plan, not real data.
    fn plan() -> PlanFields {
        PlanFields {
            market: Market::Usdm,
            symbol: " btcusdt ".into(),
            direction: Direction::Long,
            entry: dec!(100),
            stop_loss: Some(dec!(95)),
            take_profit: Some(dec!(110)),
            target_split: None,
            position_size: None,
            max_loss: Some(dec!(1.5)),
            leverage: Some(10),
            notes: "wait for the retest".into(),
        }
    }

    #[test]
    fn size_comes_from_max_loss_when_none_is_typed() {
        let p = tidy(plan()).unwrap();
        assert_eq!(p.symbol, "BTCUSDT");
        // Stored empty, so taking the plan still follows max loss.
        assert_eq!(p.position_size, None);
        // 1.5 / (5% move + 0.1% fee) = 29.41 (rounded down).
        assert_eq!(size(&p).unwrap(), Some(dec!(29.41)));
        let (_, n) = numbers(&p).unwrap();
        assert_eq!(n.loss_at_stop, Some(dec!(-1.5)));
    }

    #[test]
    fn a_typed_size_wins_over_max_loss() {
        let p = PlanFields {
            position_size: Some(dec!(500)),
            ..plan()
        };
        assert_eq!(size(&p).unwrap(), Some(dec!(500)));
        let no_stop = PlanFields {
            stop_loss: None,
            ..plan()
        };
        assert_eq!(size(&no_stop).unwrap(), None);
    }

    #[test]
    fn spot_plans_drop_leverage() {
        let p = tidy(PlanFields {
            market: Market::Spot,
            ..plan()
        })
        .unwrap();
        assert_eq!(p.leverage, None);
    }

    #[test]
    fn bad_plans_are_refused() {
        let no_pair = PlanFields {
            symbol: "  ".into(),
            ..plan()
        };
        assert!(tidy(no_pair).is_err());
        let no_levels = PlanFields {
            stop_loss: None,
            take_profit: None,
            ..plan()
        };
        assert!(tidy(no_levels).is_err());
        let stop_above_long = PlanFields {
            stop_loss: Some(dec!(105)),
            ..plan()
        };
        assert!(tidy(stop_above_long).is_err());
    }

    #[test]
    fn save_list_and_delete() {
        let conn = open_in_memory().unwrap();
        let first = save(&conn, plan(), 1_000).unwrap();
        let second = save(
            &conn,
            PlanFields {
                take_profit: Some(dec!(105)),
                target_split: Some(TargetSplit {
                    first_percent: dec!(50),
                    second: dec!(115),
                }),
                ..plan()
            },
            2_000,
        )
        .unwrap();
        assert_eq!(first.numbers.planned_rr, Some(dec!(2)));

        let all = list(&conn).unwrap();
        assert_eq!(
            all.iter().map(|p| p.id).collect::<Vec<_>>(),
            vec![second.id, first.id]
        );
        assert_eq!(all[0], second);
        assert_eq!(all[1].plan.notes, "wait for the retest");

        delete(&conn, first.id).unwrap();
        assert_eq!(list(&conn).unwrap().len(), 1);
        assert!(delete(&conn, first.id).is_err());
    }
}
