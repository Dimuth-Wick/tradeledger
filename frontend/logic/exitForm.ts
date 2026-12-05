// The "Exit" box on a saved trade: add the exit price when you close the
// trade (one exit, or two parts), change it, or clear it to reopen. Only
// format checks here; Rust works out the profit and checks the rules.

import type { CloseInput, Trade } from "../connection/backend";
import {
  FormatError,
  decimal,
  time,
  toExitSplit,
  toLocalInputValue,
} from "./tradeForm";

export interface ExitForm {
  /** The (first) exit price. */
  exitPrice: string;
  /** `<input type="datetime-local">` value. */
  closeTime: string;
  /** Exit 2 (empty = one exit) and the % sold at the first exit. */
  exit2: string;
  exit1Percent: string;
}

/** The box as saved: the trade's exit(s), or empty with the date set to
 *  now. A two-part close shows its parts, not the average. */
export function exitFormFrom(t: Trade, now: Date = new Date()): ExitForm {
  const split = t.exitSplit ?? null;
  return {
    exitPrice: split ? split.first : (t.avgExit ?? ""),
    closeTime: toLocalInputValue(
      t.closeTime !== null ? new Date(t.closeTime) : now,
    ),
    exit2: split ? split.second : "",
    exit1Percent: split ? split.firstPercent : "50",
  };
}

/** Has the user changed the exit(s) or (for a closed trade) its date? */
export function exitDirty(form: ExitForm, t: Trade): boolean {
  const saved = exitFormFrom(t);
  const same = (a: string, b: string) => a.trim() === b.trim();
  if (!same(form.exitPrice, saved.exitPrice) || !same(form.exit2, saved.exit2))
    return true;
  if (form.exit2.trim() !== "" && !same(form.exit1Percent, saved.exit1Percent))
    return true;
  return (
    t.closeTime !== null &&
    form.closeTime !== toLocalInputValue(new Date(t.closeTime))
  );
}

export type ExitResult =
  { ok: true; input: CloseInput } | { ok: false; error: string };

export function toCloseInput(form: ExitForm): ExitResult {
  try {
    const exitSplit = toExitSplit(
      form.exitPrice,
      form.exit1Percent,
      form.exit2,
    );
    const exitPrice = decimal("Exit price", form.exitPrice);
    const closing = exitPrice !== null || exitSplit !== null;
    return {
      ok: true,
      input: {
        exitPrice,
        closeTime: closing ? time("Closed", form.closeTime) : null,
        exitSplit,
      },
    };
  } catch (err) {
    if (err instanceof FormatError) return { ok: false, error: err.message };
    throw err;
  }
}
