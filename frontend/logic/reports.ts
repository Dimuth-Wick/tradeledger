import type { Decimal, ReportRow } from "../connection/backend";

// Reports display helpers. Rust computes every figure; this file only
// labels them and sizes the bars.

/** "2.5", "∞" (wins, no losses) or "—" (nothing to compare). */
export function profitFactorText(r: ReportRow): string {
  if (r.profitFactor !== null) return r.profitFactor;
  return r.wins > 0 && r.losses === 0 ? "∞" : "—";
}

/** "45.5%", or "—" when there were no trades to compare with. */
export function percentText(p: Decimal | null): string {
  return p === null ? "—" : `${p}%`;
}

/** Bar width in percent, clamped to 0–100 (display only). */
export function barWidth(p: Decimal | null): number {
  if (p === null) return 0;
  return Math.min(100, Math.max(0, Number(p)));
}

/** "1 trade" / "3 trades". */
export function tradesText(n: number): string {
  return `${n} trade${n === 1 ? "" : "s"}`;
}
