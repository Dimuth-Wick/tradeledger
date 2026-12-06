import type { Trade } from "../../connection/backend";
import { pnlClass } from "../../logic/format";
import { priceBar } from "../../logic/priceBar";

/** Marks closer than this (in % of the bar) put their labels on two rows. */
const CROWDED = 14;

/**
 * The trade's stop, entry, exit and targets on one bar: red from the entry
 * back to the stop, green out to the target, the exit as a dot. Always
 * drawn "stop on the left", for longs and shorts alike.
 */
export default function PriceBar({ trade }: { trade: Trade }) {
  const bar = priceBar(trade);
  if (!bar) return null;

  // Labels of marks that sit close together alternate above / below.
  const sorted = [...bar.marks].sort((a, b) => a.at - b.at);
  const rows = new Map<string, number>();
  sorted.forEach((m, i) => {
    const prev = sorted[i - 1];
    const crowded = prev && m.at - prev.at < CROWDED;
    rows.set(m.kind, crowded && rows.get(prev.kind) === 0 ? 1 : 0);
  });

  return (
    <div
      className={`price-bar ${[...rows.values()].some((r) => r === 1) ? "two-rows" : ""}`}
      role="img"
      aria-label={bar.marks.map((m) => `${m.label} ${m.price}`).join(", ")}
    >
      <div className="pb-track">
        {bar.loss && (
          <span
            className="pb-zone pb-loss"
            style={{
              left: `${bar.loss.from}%`,
              width: `${bar.loss.to - bar.loss.from}%`,
            }}
          />
        )}
        {bar.win && (
          <span
            className="pb-zone pb-win"
            style={{
              left: `${bar.win.from}%`,
              width: `${bar.win.to - bar.win.from}%`,
            }}
          />
        )}
        {bar.marks.map((m) => (
          <span
            key={m.kind}
            className={`pb-mark pb-${m.kind} ${m.kind === "exit" ? pnlClass(trade.netPnl) : ""}`}
            style={{ left: `${m.at}%` }}
          />
        ))}
      </div>
      {bar.marks.map((m) => (
        <span
          key={m.kind}
          className={`pb-label pb-label-${m.kind} ${rows.get(m.kind) ? "below" : "above"} ${m.kind === "exit" ? pnlClass(trade.netPnl) : ""}`}
          // Shift the label by its own position so edge labels stay inside.
          style={{ left: `${m.at}%`, transform: `translateX(-${m.at}%)` }}
        >
          <span className="pb-name">{m.label}</span>
          <span className="pb-price">{m.price}</span>
        </span>
      ))}
    </div>
  );
}
