import type { Trade } from "../connection/backend";

/** One price on the bar. `at` is 0–100: how far along the bar it sits. */
export interface BarMark {
  kind: "stop" | "entry" | "exit" | "tp1" | "tp2";
  label: string;
  price: string;
  at: number;
}

export interface PriceBar {
  marks: BarMark[];
  /** Red zone: entry back to the stop (absent with no stop). */
  loss: { from: number; to: number } | null;
  /** Green zone: entry out to the furthest target (absent with no target). */
  win: { from: number; to: number } | null;
}

/**
 * Where a trade's stop, entry, exit and targets sit, as positions along one
 * bar. The bar always runs "against you → in your favour", so a short is
 * drawn mirrored: stop on the left, targets on the right, for both sides.
 * Null when there's no stop and no target (nothing worth drawing).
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

  // "In your favour" as a number: price for a long, minus price for a short.
  const sign = t.direction === "long" ? 1 : -1;
  const favour = raw.map((m) => sign * Number(m.price));
  const lo = Math.min(...favour);
  const hi = Math.max(...favour);
  const span = hi - lo;
  const at = (v: number) => (span === 0 ? 50 : ((v - lo) / span) * 100);

  const marks = raw.map((m, i) => ({ ...m, at: at(favour[i]) }));
  const pos = (k: BarMark["kind"]) => marks.find((m) => m.kind === k)?.at;
  const e = pos("entry") ?? 0;
  const s = pos("stop");
  const targets = marks
    .filter((m) => m.kind === "tp1" || m.kind === "tp2")
    .map((m) => m.at);
  return {
    marks,
    loss: s === undefined ? null : { from: s, to: e },
    win: targets.length === 0 ? null : { from: e, to: Math.max(...targets) },
  };
}
