import type { Trade } from "../../connection/backend";
import { pnlClass } from "../../logic/format";
import { priceBar } from "../../logic/priceBar";

/** Marks closer than this (in % of the bar) put their labels on two sides. */
const CROWDED = 12;

/**
 * The trade's stop, entry, exit and targets on an upright price scale, like
 * the chart beside it: red from the entry to the stop, green to the
 * target, the exit as a dot.
 */
export default function PriceBar({ trade }: { trade: Trade }) {
  const bar = priceBar(trade);
  if (!bar) return null;

  // Labels of marks that sit close together alternate right / left.
  const sorted = [...bar.marks].sort((a, b) => a.at - b.at);
  const side = new Map<string, "right" | "left">();
  sorted.forEach((m, i) => {
    const prev = sorted[i - 1];
    const crowded = prev && m.at - prev.at < CROWDED;
    side.set(
      m.kind,
      crowded && side.get(prev.kind) === "right" ? "left" : "right",
    );
  });
  const exitCls = pnlClass(trade.netPnl);

  return (
    <div
      className="price-bar"
      role="img"
      aria-label={[...sorted]
        .reverse()
        .map((m) => `${m.label} ${m.price}`)
        .join(", ")}
    >
      <div className="pb-track">
        {bar.loss && (
          <span
            className="pb-zone pb-loss"
            style={{
              bottom: `${bar.loss.from}%`,
              height: `${bar.loss.to - bar.loss.from}%`,
            }}
          />
        )}
        {bar.win && (
          <span
            className="pb-zone pb-win"
            style={{
              bottom: `${bar.win.from}%`,
              height: `${bar.win.to - bar.win.from}%`,
            }}
          />
        )}
        {bar.marks.map((m) => (
          <span
            key={m.kind}
            className={`pb-mark pb-${m.kind} ${m.kind === "exit" ? exitCls : ""}`}
            style={{ bottom: `${m.at}%` }}
          />
        ))}
        {bar.marks.map((m) => (
          <span
            key={`label-${m.kind}`}
            className={`pb-label pb-label-${m.kind} ${side.get(m.kind)} ${m.kind === "exit" ? exitCls : ""}`}
            style={{ bottom: `${m.at}%` }}
          >
            <span className="pb-name">{m.label}</span>
            <span className="pb-price">{m.price}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
