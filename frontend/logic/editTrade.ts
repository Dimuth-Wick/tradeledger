// The "Edit trade details" box on a saved manual trade. Only format checks
// here; Rust works out the quantity, fee, profit and R, and checks the rules.

import type { Direction, EditInput, Market } from "../connection/backend";
import { FormatError, decimal, time, toLocalInputValue } from "./tradeForm";

export interface EditFormState {
  market: Market;
  symbol: string;
  direction: Direction;
  /** `<input type="datetime-local">` value. */
  openTime: string;
  positionSize: string;
  avgEntry: string;
  leverage: string;
}

/** The boxes as Rust's saved details fill them. */
export function editFormFrom(d: EditInput): EditFormState {
  return {
    market: d.market,
    symbol: d.symbol,
    direction: d.direction,
    openTime: toLocalInputValue(new Date(d.openTime)),
    positionSize: d.positionSize,
    avgEntry: d.avgEntry,
    leverage: d.leverage === null ? "" : String(d.leverage),
  };
}

/** Has anything been changed from the saved details? */
export function editDirty(form: EditFormState, saved: EditInput): boolean {
  const base = editFormFrom(saved);
  const norm = (f: EditFormState) => ({
    ...f,
    symbol: f.symbol.trim().toUpperCase(),
    positionSize: f.positionSize.trim(),
    avgEntry: f.avgEntry.trim(),
    leverage: f.market === "spot" ? "" : f.leverage.trim(),
  });
  return JSON.stringify(norm(form)) !== JSON.stringify(norm(base));
}

export type EditResult =
  { ok: true; input: EditInput } | { ok: false; error: string };

export function toEditInput(form: EditFormState): EditResult {
  try {
    if (form.symbol.trim() === "") throw new FormatError("Symbol is required");
    const positionSize = decimal("Position size", form.positionSize);
    const avgEntry = decimal("Entry price", form.avgEntry);
    if (positionSize === null)
      throw new FormatError("Position size is required");
    if (avgEntry === null) throw new FormatError("Entry price is required");
    const lev = form.leverage.trim();
    if (lev !== "" && !/^\d+$/.test(lev)) {
      throw new FormatError("Leverage: enter a whole number like 10");
    }
    const openTime = time("Date", form.openTime);
    if (openTime === null) throw new FormatError("Date is required");
    return {
      ok: true,
      input: {
        market: form.market,
        symbol: form.symbol.trim(),
        direction: form.direction,
        openTime,
        positionSize,
        avgEntry,
        leverage: form.market === "usdm" && lev !== "" ? Number(lev) : null,
      },
    };
  } catch (err) {
    if (err instanceof FormatError) return { ok: false, error: err.message };
    throw err;
  }
}
