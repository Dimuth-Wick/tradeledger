import type {
  Direction,
  ExitSplit,
  Market,
  PlanFields,
  PlanInput,
  SavedPlan,
  SizeInput,
  TargetSplit,
  TradeInput,
} from "../connection/backend";

// Turns what the user typed into a TradeInput for Rust. Only checks *format*
// here (is it a number? is a required box empty?). Business rules — stop on
// the right side, close after open, etc. — are checked in Rust, so the rules
// live in one place.

/** Manual trades are always Binance trades (the box is locked). */
export const EXCHANGE = "binance";

/** Every box is a string, exactly as typed. Fees aren't a box: they are
 *  always 0.1% of the position size, worked out in Rust. */
export interface TradeFormState {
  market: Market;
  symbol: string;
  direction: Direction;
  /** `<input type="datetime-local">` value, e.g. "2026-11-14T10:30" (local time). */
  openTime: string;
  /** Position size in USDT (quantity is worked out in Rust). */
  positionSize: string;
  avgEntry: string;
  avgExit: string;
  leverage: string;
  /** Follows the entry price until the user types a different one. */
  plannedEntry: string;
  /** Most to lose at the stop (USDT). When set, the position size is
   *  worked out from it instead of typed. */
  maxLoss: string;
  stopLoss: string;
  takeProfit: string;
  /** Take profit 2 (empty = one target) and the % sold at take profit 1. */
  takeProfit2: string;
  tp1Percent: string;
  /** Exit 2 (empty = one exit) and the % sold at the first exit price. */
  exit2: string;
  exit1Percent: string;
  notes: string;
}

export type FormResult =
  | { ok: true; input: TradeInput }
  /** `incomplete` = a required box is still empty (show a hint, not an error). */
  | { ok: false; incomplete: boolean; error: string };

/** "2026-11-14T10:30" for a Date, in the computer's local time zone. */
export function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function emptyForm(now: Date = new Date()): TradeFormState {
  return {
    market: "usdm",
    symbol: "",
    direction: "long",
    openTime: toLocalInputValue(now),
    positionSize: "",
    avgEntry: "",
    avgExit: "",
    leverage: "",
    plannedEntry: "",
    maxLoss: "",
    stopLoss: "",
    takeProfit: "",
    takeProfit2: "",
    tp1Percent: "50",
    exit2: "",
    exit1Percent: "50",
    notes: "",
  };
}

/** True once the user typed something worth keeping. The prefilled boxes
 *  (market, side, open time) don't count. */
export function hasInput(form: TradeFormState): boolean {
  const typed: (keyof TradeFormState)[] = [
    "symbol",
    "positionSize",
    "avgEntry",
    "avgExit",
    "leverage",
    "plannedEntry",
    "maxLoss",
    "stopLoss",
    "takeProfit",
    "takeProfit2",
    "exit2",
    "notes",
  ];
  return typed.some((k) => String(form[k]).trim() !== "");
}

const UNSIGNED = /^(\d+\.?\d*|\.\d+)$/;
const INTEGER = /^\d+$/;

export class FormatError extends Error {}

/** Empty → null; otherwise must match `pattern`. Commas are not accepted
 *  because "1,5" means 1.5 in some countries and 15 in others. */
export function decimal(
  label: string,
  raw: string,
  pattern = UNSIGNED,
): string | null {
  const v = raw.trim();
  if (v === "") return null;
  if (!pattern.test(v)) {
    throw new FormatError(`${label}: enter a number like 0.5`);
  }
  return v;
}

export function time(label: string, raw: string): number | null {
  if (raw.trim() === "") return null;
  const ms = new Date(raw).getTime();
  if (Number.isNaN(ms)) throw new FormatError(`${label}: invalid date/time`);
  return ms;
}

/** Take profit 2 boxes → a split, or null while take profit 2 is empty.
 *  Throws FormatError for a box that isn't a number. */
export function toTargetSplit(
  tp1Percent: string,
  takeProfit2: string,
): TargetSplit | null {
  const second = decimal("Take profit 2", takeProfit2);
  if (second === null) return null;
  const firstPercent = decimal("Sold at take profit 1 (%)", tp1Percent);
  if (firstPercent === null) {
    throw new FormatError("Sold at take profit 1: enter a percent like 50");
  }
  return { firstPercent, second };
}

/** Exit 2 boxes → a split, or null while exit 2 is empty. Needs the first
 *  exit price too. Throws FormatError like `decimal`. */
export function toExitSplit(
  exit1: string,
  exit1Percent: string,
  exit2: string,
): ExitSplit | null {
  const second = decimal("Exit 2", exit2);
  if (second === null) return null;
  const first = decimal("Exit price", exit1);
  if (first === null) {
    throw new FormatError("Add the first exit price before exit 2");
  }
  const firstPercent = decimal("Sold at the first exit (%)", exit1Percent);
  if (firstPercent === null) {
    throw new FormatError("Sold at the first exit: enter a percent like 50");
  }
  return { first, firstPercent, second };
}

export function toTradeInput(form: TradeFormState): FormResult {
  const missing = [
    form.symbol.trim() === "" && "symbol",
    form.openTime.trim() === "" && "date",
    form.positionSize.trim() === "" && "position size",
    form.avgEntry.trim() === "" && "entry price",
  ].filter(Boolean);
  if (missing.length > 0) {
    return {
      ok: false,
      incomplete: true,
      error: `Fill in ${missing.join(", ")} to see the preview`,
    };
  }

  try {
    const leverage = form.leverage.trim();
    if (leverage !== "" && !INTEGER.test(leverage)) {
      throw new FormatError("Leverage: enter a whole number like 10");
    }
    // Leverage only exists on futures; ignore a leftover if the user
    // switched the market back to spot.
    const futures = form.market === "usdm";

    const input: TradeInput = {
      exchange: EXCHANGE,
      market: form.market,
      symbol: form.symbol.trim(),
      direction: form.direction,
      openTime: time("Date", form.openTime)!,
      // There's no close-time box (how long a trade ran isn't known), so a
      // trade with an exit price is closed on its date.
      closeTime:
        form.avgExit.trim() === "" ? null : time("Date", form.openTime),
      positionSize: decimal("Position size", form.positionSize)!,
      avgEntry: decimal("Entry price", form.avgEntry)!,
      avgExit: decimal("Exit price", form.avgExit),
      leverage: futures && leverage !== "" ? Number(leverage) : null,
      // Rust charges 0.1% of the position size.
      fees: "0",
      autoFees: true,
      funding: "0",
      plannedEntry: decimal("Planned entry", form.plannedEntry),
      stopLoss: decimal("Stop loss", form.stopLoss),
      takeProfit: decimal("Take profit", form.takeProfit),
      targetSplit: toTargetSplit(form.tp1Percent, form.takeProfit2),
      exitSplit: toExitSplit(form.avgExit, form.exit1Percent, form.exit2),
      notes: form.notes,
    };
    return { ok: true, input };
  } catch (err) {
    if (err instanceof FormatError) {
      return { ok: false, incomplete: false, error: err.message };
    }
    throw err;
  }
}

/** Sets the entry price. The planned entry follows it while it is empty or
 *  still equal to the old entry; once the user types their own planned
 *  entry, it is left alone. */
export function withEntryPrice(
  form: TradeFormState,
  avgEntry: string,
): TradeFormState {
  const follows =
    form.plannedEntry.trim() === "" ||
    form.plannedEntry.trim() === form.avgEntry.trim();
  return {
    ...form,
    avgEntry,
    plannedEntry: follows ? avgEntry : form.plannedEntry,
  };
}

/** The form with the suggested size (from max loss) filled in, but only
 *  while the size box is empty: a size the user typed always wins. */
export function withSuggestedSize(
  form: TradeFormState,
  suggested: string | null,
): TradeFormState {
  return suggested !== null && form.positionSize.trim() === ""
    ? { ...form, positionSize: suggested }
    : form;
}

/** What to ask Rust for the position size, or null unless max loss, an
 *  entry (planned, else the entry price) and a stop loss are all numbers. */
export function toSizeInput(form: TradeFormState): SizeInput | null {
  const num = (raw: string) => {
    const v = raw.trim();
    return v !== "" && UNSIGNED.test(v) ? v : null;
  };
  const maxLoss = num(form.maxLoss);
  const entry =
    form.plannedEntry.trim() === ""
      ? num(form.avgEntry)
      : num(form.plannedEntry);
  const stopLoss = num(form.stopLoss);
  if (!maxLoss || !entry || !stopLoss) return null;
  return { direction: form.direction, entry, stopLoss, maxLoss };
}

/** The risk-plan numbers to ask Rust about, or null when there is nothing
 *  to work out yet (no entry, or neither stop loss nor take profit) or a
 *  box isn't a number. */
export function toPlanInput(form: TradeFormState): PlanInput | null {
  const num = (raw: string): string | null | undefined => {
    const v = raw.trim();
    if (v === "") return null;
    return UNSIGNED.test(v) ? v : undefined; // undefined = not a number
  };
  const planned = num(form.plannedEntry);
  // A blank planned entry means "same as the entry price".
  const entry = planned === null ? num(form.avgEntry) : planned;
  const stopLoss = num(form.stopLoss);
  const takeProfit = num(form.takeProfit);
  const positionSize = num(form.positionSize);
  if (
    !entry ||
    stopLoss === undefined ||
    takeProfit === undefined ||
    positionSize === undefined ||
    (stopLoss === null && takeProfit === null)
  ) {
    return null;
  }
  let targetSplit: TargetSplit | null;
  try {
    targetSplit = toTargetSplit(form.tp1Percent, form.takeProfit2);
  } catch {
    return null; // a split box isn't a number yet
  }
  return {
    direction: form.direction,
    entry,
    stopLoss,
    takeProfit,
    positionSize,
    targetSplit,
  };
}

export type PlanResult =
  | { ok: true; plan: PlanFields }
  | { ok: false; incomplete: boolean; error: string };

/** Plan mode: the form → a plan to save. Needs a pair, the entry price and
 *  a stop loss or take profit. The size may stay empty: Rust works it out
 *  from max loss. */
export function toPlanFields(form: TradeFormState): PlanResult {
  const missing = [
    form.symbol.trim() === "" && "symbol",
    form.avgEntry.trim() === "" && "entry price",
    form.stopLoss.trim() === "" &&
      form.takeProfit.trim() === "" &&
      "stop loss or take profit",
  ].filter(Boolean);
  if (missing.length > 0) {
    return {
      ok: false,
      incomplete: true,
      error: `Fill in ${missing.join(", ")} to save the plan`,
    };
  }
  try {
    const leverage = form.leverage.trim();
    if (leverage !== "" && !INTEGER.test(leverage)) {
      throw new FormatError("Leverage: enter a whole number like 10");
    }
    const futures = form.market === "usdm";
    return {
      ok: true,
      plan: {
        market: form.market,
        symbol: form.symbol.trim(),
        direction: form.direction,
        entry: decimal("Entry price", form.avgEntry)!,
        stopLoss: decimal("Stop loss", form.stopLoss),
        takeProfit: decimal("Take profit", form.takeProfit),
        targetSplit: toTargetSplit(form.tp1Percent, form.takeProfit2),
        positionSize: decimal("Position size", form.positionSize),
        maxLoss: decimal("Max loss", form.maxLoss),
        leverage: futures && leverage !== "" ? Number(leverage) : null,
        notes: form.notes,
      },
    };
  } catch (err) {
    if (err instanceof FormatError) {
      return { ok: false, incomplete: false, error: err.message };
    }
    throw err;
  }
}

/** A saved plan → the trade form, ready to enter now: the plan's entry is
 *  the entry price and the planned entry, the date is now. */
export function formFromPlan(
  plan: SavedPlan,
  now: Date = new Date(),
): TradeFormState {
  return {
    ...emptyForm(now),
    market: plan.market,
    symbol: plan.symbol,
    direction: plan.direction,
    positionSize: plan.positionSize ?? "",
    avgEntry: plan.entry,
    plannedEntry: plan.entry,
    leverage: plan.leverage === null ? "" : String(plan.leverage),
    maxLoss: plan.maxLoss ?? "",
    stopLoss: plan.stopLoss ?? "",
    takeProfit: plan.takeProfit ?? "",
    takeProfit2: plan.targetSplit?.second ?? "",
    tp1Percent: plan.targetSplit?.firstPercent ?? "50",
    notes: plan.notes,
  };
}
