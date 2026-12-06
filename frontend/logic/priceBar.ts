import type { Trade } from "../connection/backend";

/** One price on the bar. `at` is 0–100: 0 = lowest price, 100 = highest. */
export interface BarMark {
  kind: "stop" | "entry" | "exit" | "tp1" | "tp2";
  label: string;
  price: string;
  at: number;
}

/** A stretch of the bar, `from` below `to` (both 0–100). */
export interface BarZone {
  from: number;
  to: number;
}

export interface PriceBar {
  marks: BarMark[];
  /** Red zone: entry to the stop (absent with no stop). */
  loss: BarZone | null;
  /** Green zone: entry to the furthest target (absent with no target). */
  win: BarZone | null;
}

/**
 * Where a trade's stop, entry, exit and targets sit on a price scale, like
 * on the chart: higher price = higher on the bar. A long has its target on
 * top, a short its stop. Null when there's no stop and no target.
 * Display only; the money math stays in Rust.
 */
export function priceBar(t: Trade): PriceBar | null {
  if (t.stopLoss === null && t.takeProfit === null) return null;
  const entry = t.plannedEntry ?? t.avgEntry;
  const raw: Omit<BarMark, "at">[] = [];
  if (t.stopLoss !== null)
    raw.push({ kind: "stop", label: "Stop", price: t.stopLoss });
  raw.push({ kind: "entry", label: "Entry", price: entry });
  if (t.takeProfit !== null)
    raw.push({
      kind: "tp1",
      label: t.targetSplit ? "TP1" : "Target",
      price: t.takeProfit,
    });
  if (t.targetSplit)
    raw.push({ kind: "tp2", label: "TP2", price: t.targetSplit.second });
  if (t.avgExit !== null)
    raw.push({ kind: "exit", label: "Exit", price: t.avgExit });

  const prices = raw.map((m) => Number(m.price));
  const lo = Math.min(...prices);
  const span = Math.max(...prices) - lo;
  const marks = raw.map((m, i) => ({
    ...m,
    at: span === 0 ? 50 : ((prices[i] - lo) / span) * 100,
  }));

  const pos = (k: BarMark["kind"]) => marks.find((m) => m.kind === k)?.at;
  const zone = (a: number, b: number) => ({
    from: Math.min(a, b),
    to: Math.max(a, b),
  });
  const e = pos("entry") ?? 0;
  const s = pos("stop");
  const targets = marks
    .filter((m) => m.kind === "tp1" || m.kind === "tp2")
    .map((m) => m.at);
  const furthest =
    t.direction === "long" ? Math.max(...targets) : Math.min(...targets);
  return {
    marks,
    loss: s === undefined ? null : zone(e, s),
    win: targets.length === 0 ? null : zone(e, furthest),
  };
}
