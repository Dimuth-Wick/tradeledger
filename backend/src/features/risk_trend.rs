//! Money at risk per trade, over time (dashboard "Risk per trade" chart).
//!
//! For each trade with a valid stop: what you stood to lose if the stop was
//! hit (`risk::amount_at_risk`), plus the average of that over the 30 days
//! up to the trade's open (the trade itself included). Trades are in open
//! order, open ones included: the risk is decided when you enter.

use rust_decimal::{Decimal, RoundingStrategy};
use serde::Serialize;

use crate::features::risk;
use crate::models::{TimestampMs, Trade};

/// Length of the rolling average window.
pub const WINDOW_DAYS: i64 = 30;
const DAY_MS: i64 = 24 * 60 * 60 * 1000;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RiskPoint {
    pub trade_id: i64,
    /// Open time of the trade.
    pub time: TimestampMs,
    pub symbol: String,
    /// USD lost if the stop was hit (fees not included).
    pub risk: Decimal,
    /// Average risk of the trades opened in the 30 days up to this one.
    pub avg_30d: Decimal,
}

/// One point per trade that has a valid stop, oldest open first.
pub fn series(trades: &[(i64, &Trade)]) -> Vec<RiskPoint> {
    let mut with_risk: Vec<(i64, &Trade, Decimal)> = trades
        .iter()
        .filter_map(|&(id, t)| {
            let entry = t.planned_entry.unwrap_or(t.avg_entry);
            risk::amount_at_risk(t.direction, entry, t.stop_loss, t.qty).map(|r| (id, t, r))
        })
        .collect();
    with_risk.sort_by_key(|(id, t, _)| (t.open_time, *id));

    let mut out = Vec::with_capacity(with_risk.len());
    let mut start = 0; // first trade still inside the window
    let mut sum = Decimal::ZERO;
    for (i, &(id, t, r)) in with_risk.iter().enumerate() {
        sum += r;
        while with_risk[start].1.open_time <= t.open_time - WINDOW_DAYS * DAY_MS {
            sum -= with_risk[start].2;
            start += 1;
        }
        let count = Decimal::from(i - start + 1);
        out.push(RiskPoint {
            trade_id: id,
            time: t.open_time,
            symbol: t.symbol.clone(),
            risk: r,
            avg_30d: (sum / count)
                .round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero)
                .normalize(),
        });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::test_data;
    use crate::models::Direction;
    use rust_decimal_macros::dec;

    /// Fake long at 100 with `qty`, stop at `stop`, opened on `day`.
    fn trade(day: i64, qty: Decimal, stop: Option<Decimal>) -> Trade {
        Trade {
            direction: Direction::Long,
            open_time: day * DAY_MS,
            avg_entry: dec!(100),
            planned_entry: None,
            qty,
            stop_loss: stop,
            ..test_data::trade()
        }
    }

    fn run(trades: &[Trade]) -> Vec<RiskPoint> {
        let refs: Vec<(i64, &Trade)> = trades
            .iter()
            .enumerate()
            .map(|(i, t)| (i as i64 + 1, t))
            .collect();
        series(&refs)
    }

    #[test]
    fn risk_and_rolling_average() {
        let s = run(&[
            trade(0, dec!(2), Some(dec!(95))),  // 10
            trade(10, dec!(4), Some(dec!(95))), // 20
            trade(20, dec!(1), None),           // no stop: left out
            trade(29, dec!(6), Some(dec!(95))), // 30 → avg (10+20+30)/3 = 20
            trade(35, dec!(1), Some(dec!(90))), // 10 → day 0 dropped: (20+30+10)/3
        ]);
        let got: Vec<(i64, Decimal, Decimal)> =
            s.iter().map(|p| (p.trade_id, p.risk, p.avg_30d)).collect();
        assert_eq!(
            got,
            [
                (1, dec!(10), dec!(10)),
                (2, dec!(20), dec!(15)),
                (4, dec!(30), dec!(20)),
                (5, dec!(10), dec!(20)),
            ]
        );
    }

    #[test]
    fn window_is_exactly_30_days() {
        // Day 0 is out of the window of a trade on day 30, in for day 29.9.
        let s = run(&[
            trade(0, dec!(1), Some(dec!(90))),  // 10
            trade(30, dec!(3), Some(dec!(90))), // 30
        ]);
        assert_eq!(s[1].avg_30d, dec!(30));
        let mut late = trade(0, dec!(3), Some(dec!(90)));
        late.open_time = 30 * DAY_MS - 1;
        let s = run(&[trade(0, dec!(1), Some(dec!(90))), late]);
        assert_eq!(s[1].avg_30d, dec!(20));
    }

    #[test]
    fn open_order_and_planned_entry() {
        // Given out of order; the planned entry (102) sets the risk.
        let mut planned = trade(5, dec!(1), Some(dec!(95)));
        planned.planned_entry = Some(dec!(102));
        let s = run(&[planned, trade(1, dec!(1), Some(dec!(99)))]);
        let got: Vec<(i64, Decimal)> = s.iter().map(|p| (p.trade_id, p.risk)).collect();
        assert_eq!(got, [(2, dec!(1)), (1, dec!(7))]);
        assert_eq!(s[1].avg_30d, dec!(4));
    }

    #[test]
    fn nothing_without_stops() {
        assert!(run(&[trade(0, dec!(1), None)]).is_empty());
        assert!(run(&[]).is_empty());
    }
}
