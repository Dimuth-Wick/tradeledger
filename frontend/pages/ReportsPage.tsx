import { useEffect, useMemo, useState } from "react";
import StatsFilters from "../components/shared/StatsFilters";
import {
  getTagShares,
  type ShareRow,
  type TagShares,
} from "../connection/backend";
import { EMPTY_DASH, dashQuery, type DashFilters } from "../logic/dashboard";
import { pnlClass, usd } from "../logic/format";
import { barWidth, percentText, tradesText } from "../logic/reports";

/** Mistakes as a share of losing trades; setups as a share of all trades. */
export default function ReportsPage() {
  const [filters, setFilters] = useState<DashFilters>(EMPTY_DASH);
  const [shares, setShares] = useState<TagShares | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => dashQuery(filters), [filters]);

  useEffect(() => {
    let cancelled = false;
    getTagShares(query).then(
      (s) => {
        if (cancelled) return;
        setShares(s);
        setError(null);
      },
      (err) => !cancelled && setError(String(err)),
    );
    return () => {
      cancelled = true;
    };
  }, [query]);

  return (
    <main className="page reports">
      <StatsFilters filters={filters} onChange={setFilters} />

      {error && <p className="status error">{error}</p>}

      {shares && (
        <>
          <div className="share-grid">
            <ShareCard
              title="Mistakes in losing trades"
              base={`Out of ${tradesText(shares.losingTrades)} that lost money`}
              rows={shares.mistakes}
              missing='Add a tag group called "Mistake" in Settings to see this.'
              empty="No losing trades match these filters."
              tone="neg"
            />
            <ShareCard
              title="Setups"
              base={`Out of ${tradesText(shares.closedTrades)} closed`}
              rows={shares.setups}
              missing='Add a tag group called "Setup" (Bullish, Bearish, Ranging…) in Settings to see this.'
              empty="No closed trades match these filters."
              tone="accent"
              showResult
            />
          </div>
          <p className="chart-note">
            Closed trades only
            {shares.openTrades > 0 &&
              ` (${tradesText(shares.openTrades)} still open, left out)`}
            . A trade with two mistakes counts under both, so mistakes can add
            up to more than 100%.
          </p>
        </>
      )}
    </main>
  );
}

function ShareCard({
  title,
  base,
  rows,
  missing,
  empty,
  tone,
  showResult = false,
}: {
  title: string;
  base: string;
  rows: ShareRow[] | null;
  missing: string;
  empty: string;
  tone: "neg" | "accent";
  showResult?: boolean;
}) {
  const nothing = rows !== null && rows.every((r) => r.percent === null);
  return (
    <section className="card share-card">
      <h2>{title}</h2>
      <p className="hint">{base}</p>
      {rows === null ? (
        <p className="chart-empty">{missing}</p>
      ) : nothing || rows.length === 0 ? (
        <p className="chart-empty">{empty}</p>
      ) : (
        <ul className="share-list">
          {rows.map((r) => (
            <li key={r.key} className={r.key === "none" ? "untagged" : ""}>
              <div className="share-head">
                <span className="share-label">{r.label}</span>
                <span className="share-pct">{percentText(r.percent)}</span>
              </div>
              <div className="share-track" aria-hidden="true">
                <span
                  className={`share-fill ${tone}`}
                  style={{ width: `${barWidth(r.percent)}%` }}
                />
              </div>
              <div className="share-meta">
                <span>{tradesText(r.trades)}</span>
                {showResult && r.trades > 0 && (
                  <span>win rate {percentText(r.winRate)}</span>
                )}
                {r.trades > 0 && (
                  <span className={pnlClass(r.netPnl)}>
                    {usd(r.netPnl, { round: true })}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
