import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { chartMotion } from "../../logic/motion";
import type { RiskRow } from "../../logic/dashboard";
import { formatDateTime, usd, usdTick } from "../../logic/format";

/** Money lost if the stop was hit, trade by trade (red line), and the
 *  average of the last 30 days (accent line), to see if risk stays steady. */
export default function RiskBars({
  rows,
  trades,
}: {
  rows: RiskRow[];
  /** All trades in the filter, to say how many have no stop. */
  trades: number;
}) {
  if (rows.length === 0) {
    return (
      <p className="chart-empty">
        No trades with a stop loss yet. Add one to a trade to see its risk.
      </p>
    );
  }
  const last = rows[rows.length - 1];
  return (
    <>
      <div className="risk-legend">
        <span>
          <span className="key key-risk" aria-hidden="true" />
          At risk per trade
        </span>
        <span>
          <span className="key key-line" aria-hidden="true" />
          30-day average{" "}
          <strong>{usd(last.avgText, { round: true, sign: false })}</strong>
        </span>
      </div>
      <div
        className="chart"
        role="img"
        aria-label={`Money at risk on each of ${rows.length} trades; 30-day average now ${usd(last.avgText, { sign: false })}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={rows}
            margin={{ top: 8, right: 16, bottom: 4, left: 0 }}
          >
            <CartesianGrid vertical={false} />
            <XAxis dataKey="n" />
            <YAxis width={64} tickFormatter={usdTick} />
            <Tooltip
              cursor={{ className: "chart-cursor" }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as RiskRow | undefined;
                if (!active || !row) return null;
                return (
                  <div className="chart-tip">
                    <div>
                      #{row.n} {row.symbol} · {formatDateTime(row.time)}
                    </div>
                    <div>
                      At risk{" "}
                      <strong>{usd(row.riskText, { sign: false })}</strong>
                    </div>
                    <div className="muted">
                      30-day average {usd(row.avgText, { sign: false })}
                    </div>
                  </div>
                );
              }}
            />
            <Line
              dataKey="risk"
              type="linear"
              className="risk-line"
              strokeWidth={2}
              dot={rows.length <= 60 ? { r: 3 } : false}
              activeDot={{ r: 5 }}
              {...chartMotion(650)}
            />
            <Line
              dataKey="avg"
              type="monotone"
              className="risk-avg-line"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
              activeDot={false}
              {...chartMotion(650)}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {rows.length < trades && (
        <p className="chart-note">
          {rows.length} of {trades} trades have a stop loss (the rest have no
          risk to show).
        </p>
      )}
    </>
  );
}
