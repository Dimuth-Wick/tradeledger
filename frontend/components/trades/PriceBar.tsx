import type { Trade } from "../../connection/backend";
import { pnlClass } from "../../logic/format";
import {
  priceBar,
  sketchPath,
  SKETCH_END_X,
  SKETCH_START_X,
} from "../../logic/priceBar";

/** Levels closer than this (in % of the height) put labels on two sides. */
const CROWDED = 10;

/**
 * A small sketch of the trade next to its chart: stop, entry and targets as
 * price lines (higher price = higher up), red from entry to stop, green to
 * the target, and an example path from the entry to the exit dot.
 */
export default function PriceBar({ trade }: { trade: Trade }) {
  const bar = priceBar(trade);
  if (!bar) return null;

  // Labels of levels that sit close together alternate right / left.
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
  const entry = bar.marks.find((m) => m.kind === "entry");
  const exit = bar.marks.find((m) => m.kind === "exit");
  const path = entry && exit ? sketchPath(entry.at, exit.at) : [];

  return (
    <div
      className="price-bar"
      role="img"
      aria-label={[...sorted]
        .reverse()
        .map((m) => `${m.label} ${m.price}`)
        .join(", ")}
    >
      <span className="pb-hint">Example path</span>
      <div className="pb-plot">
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
        {bar.marks
          .filter((m) => m.kind !== "exit")
          .map((m) => (
            <span
              key={m.kind}
              className={`pb-line pb-${m.kind}`}
              style={{ bottom: `${m.at}%` }}
            />
          ))}
        {path.length > 0 && (
          <svg
            className={`pb-path ${exitCls}`}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              points={path.map((p) => `${p.x},${100 - p.y}`).join(" ")}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {entry && (
          <span
            className="pb-dot pb-dot-entry"
            style={{ left: `${SKETCH_START_X}%`, bottom: `${entry.at}%` }}
          />
        )}
        {exit && (
          <span
            className={`pb-dot pb-dot-exit ${exitCls}`}
            style={{ left: `${SKETCH_END_X}%`, bottom: `${exit.at}%` }}
          />
        )}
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
