import { describe, expect, it } from "vitest";
import {
  emptyForm,
  formFromPlan,
  hasInput,
  toLocalInputValue,
  toPlanFields,
  toPlanInput,
  toExitSplit,
  toSizeInput,
  toTargetSplit,
  toTradeInput,
  withSuggestedSize,
  withEntryPrice,
  type TradeFormState,
} from "./tradeForm";

// Fake values only.
function filled(overrides: Partial<TradeFormState> = {}): TradeFormState {
  return {
    ...emptyForm(new Date(2026, 10, 14, 9, 30)),
    symbol: "btcusdt",
    positionSize: "500",
    avgEntry: "36500.10",
    ...overrides,
  };
}

describe("toSizeInput", () => {
  it("needs max loss, an entry and a stop", () => {
    const f = filled({ avgEntry: "100", stopLoss: "94.8", maxLoss: "1.5" });
    expect(toSizeInput(f)).toEqual({
      direction: "long",
      entry: "100",
      stopLoss: "94.8",
      maxLoss: "1.5",
    });
    expect(toSizeInput({ ...f, maxLoss: "" })).toBeNull();
    expect(toSizeInput({ ...f, stopLoss: "" })).toBeNull();
    expect(toSizeInput({ ...f, maxLoss: "abc" })).toBeNull();
  });

  it("uses the planned entry when it is typed", () => {
    const f = filled({
      avgEntry: "100",
      plannedEntry: "99",
      stopLoss: "95",
      maxLoss: "2",
    });
    expect(toSizeInput(f)?.entry).toBe("99");
  });

  it("counts max loss as typed input", () => {
    expect(hasInput({ ...emptyForm(), maxLoss: "1.5" })).toBe(true);
  });
});

describe("two take profits and two exits", () => {
  it("sends take profit 2 with the share sold at take profit 1", () => {
    const f = filled({
      takeProfit: "110",
      takeProfit2: "120",
      tp1Percent: "60",
    });
    const r = toTradeInput(f);
    expect(r.ok && r.input.targetSplit).toEqual({
      firstPercent: "60",
      second: "120",
    });
    expect(toPlanInput(f)?.targetSplit).toEqual({
      firstPercent: "60",
      second: "120",
    });
    // Empty take profit 2 = one target.
    const one = toTradeInput(filled({ takeProfit: "110" }));
    expect(one.ok && one.input.targetSplit).toBeNull();
  });

  it("sends two exits", () => {
    const r = toTradeInput(
      filled({ avgExit: "37000", exit2: "37500", exit1Percent: "30" }),
    );
    expect(r.ok && r.input.exitSplit).toEqual({
      first: "37000",
      firstPercent: "30",
      second: "37500",
    });
    expect(r.ok && r.input.closeTime).not.toBeNull();
  });

  it("explains missing or broken split boxes", () => {
    expect(() => toExitSplit("", "50", "37500")).toThrow(/first exit/);
    expect(() => toTargetSplit("", "120")).toThrow(/percent/);
    expect(() => toTargetSplit("50", "abc")).toThrow(/Take profit 2/);
    expect(toTargetSplit("50", "")).toBeNull();
    expect(toExitSplit("100", "50", " ")).toBeNull();
    // A broken split box pauses the plan preview instead of failing it.
    expect(
      toPlanInput(filled({ takeProfit: "110", takeProfit2: "x" })),
    ).toBeNull();
  });
});

describe("withSuggestedSize", () => {
  it("uses the suggestion only while the size box is empty", () => {
    const empty = filled({ positionSize: "" });
    expect(withSuggestedSize(empty, "28.3").positionSize).toBe("28.3");
    expect(withSuggestedSize(empty, null).positionSize).toBe("");
    const typed = filled({ positionSize: "50" });
    expect(withSuggestedSize(typed, "28.3").positionSize).toBe("50");
    // The typed form itself is never changed.
    expect(withSuggestedSize(empty, "28.3")).not.toBe(empty);
    expect(empty.positionSize).toBe("");
  });
});

describe("hasInput", () => {
  it("ignores the prefilled boxes", () => {
    const form = emptyForm();
    expect(hasInput(form)).toBe(false);
    expect(hasInput({ ...form, market: "spot", direction: "short" })).toBe(
      false,
    );
  });

  it("counts anything the user typed", () => {
    expect(hasInput({ ...emptyForm(), symbol: "btc" })).toBe(true);
    expect(hasInput({ ...emptyForm(), notes: "idea" })).toBe(true);
    expect(hasInput({ ...emptyForm(), positionSize: "  " })).toBe(false);
  });
});

describe("toLocalInputValue", () => {
  it("formats a local date for datetime-local inputs", () => {
    expect(toLocalInputValue(new Date(2026, 0, 5, 7, 3))).toBe(
      "2026-01-05T07:03",
    );
  });
});

describe("toTradeInput", () => {
  it("reports missing required fields as incomplete", () => {
    const result = toTradeInput(emptyForm());
    expect(result).toMatchObject({ ok: false, incomplete: true });
    if (!result.ok) {
      expect(result.error).toContain("symbol");
      expect(result.error).toContain("position size");
      expect(result.error).toContain("entry price");
    }
  });

  it("builds an open trade input with empty optionals as null", () => {
    const result = toTradeInput(filled());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.input).toMatchObject({
      exchange: "binance",
      market: "usdm",
      symbol: "btcusdt", // Rust normalizes case
      direction: "long",
      openTime: new Date(2026, 10, 14, 9, 30).getTime(),
      closeTime: null,
      positionSize: "500",
      avgEntry: "36500.10",
      avgExit: null,
      leverage: null,
      fees: "0",
      autoFees: true, // always 0.1% of size, worked out in Rust
      funding: "0",
      stopLoss: null,
      takeProfit: null,
    });
  });

  it("keeps decimals as exact strings", () => {
    const result = toTradeInput(
      filled({ avgEntry: "0.00001234", stopLoss: " .5 " }),
    );
    expect(result.ok && result.input.avgEntry).toBe("0.00001234");
    expect(result.ok && result.input.stopLoss).toBe(".5");
  });

  it("closes a trade with an exit price on its date", () => {
    const result = toTradeInput(
      filled({
        avgExit: "37010.55",
        leverage: "10",
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.input.avgExit).toBe("37010.55");
    expect(result.input.closeTime).toBe(
      new Date(2026, 10, 14, 9, 30).getTime(),
    );
    expect(result.input.leverage).toBe(10);
    expect(result.input).toMatchObject({
      exchange: "binance",
      autoFees: true,
      funding: "0",
    });
  });

  it("ignores leverage on spot", () => {
    const result = toTradeInput(filled({ market: "spot", leverage: "10" }));
    expect(result.ok && result.input.leverage).toBeNull();
  });

  it.each([
    ["positionSize", "abc", "Position size"],
    ["avgEntry", "1,5", "Entry price"],
    ["stopLoss", "-5", "Stop loss"],
    ["leverage", "2.5", "Leverage"],
  ] as const)("rejects %s = %j with a %s message", (field, value, label) => {
    const result = toTradeInput(filled({ [field]: value }));
    expect(result).toMatchObject({ ok: false, incomplete: false });
    if (!result.ok) expect(result.error).toContain(label);
  });
});

describe("withEntryPrice", () => {
  it("fills the planned entry while it follows the entry", () => {
    let form = withEntryPrice(emptyForm(), "100");
    expect(form.plannedEntry).toBe("100");
    form = withEntryPrice(form, "101.5");
    expect(form).toMatchObject({ avgEntry: "101.5", plannedEntry: "101.5" });
  });

  it("keeps a planned entry the user typed", () => {
    const form = withEntryPrice(
      { ...emptyForm(), avgEntry: "100", plannedEntry: "99" },
      "102",
    );
    expect(form).toMatchObject({ avgEntry: "102", plannedEntry: "99" });
  });

  it("starts following again after the planned entry is cleared", () => {
    const form = withEntryPrice(
      { ...emptyForm(), avgEntry: "100", plannedEntry: "" },
      "103",
    );
    expect(form.plannedEntry).toBe("103");
  });
});

describe("toPlanInput", () => {
  const base = { ...emptyForm(), avgEntry: "100", plannedEntry: "100" };

  it("needs an entry and a stop loss or take profit", () => {
    expect(toPlanInput(emptyForm())).toBeNull();
    expect(toPlanInput(base)).toBeNull();
    expect(
      toPlanInput({ ...base, avgEntry: "", plannedEntry: "", stopLoss: "95" }),
    ).toBeNull();
  });

  it("sends the plan with the position size when given", () => {
    expect(
      toPlanInput({
        ...base,
        direction: "short",
        stopLoss: "105",
        takeProfit: "90",
        positionSize: "500",
      }),
    ).toEqual({
      direction: "short",
      entry: "100",
      stopLoss: "105",
      takeProfit: "90",
      positionSize: "500",
      targetSplit: null,
    });
    expect(toPlanInput({ ...base, takeProfit: "110" })).toMatchObject({
      stopLoss: null,
      takeProfit: "110",
      positionSize: null,
    });
  });

  it("uses the entry price when the planned entry is blank", () => {
    expect(
      toPlanInput({ ...base, plannedEntry: "", stopLoss: "95" })?.entry,
    ).toBe("100");
  });

  it("waits while a box isn't a number", () => {
    expect(toPlanInput({ ...base, stopLoss: "9,5" })).toBeNull();
    expect(
      toPlanInput({ ...base, stopLoss: "95", positionSize: "x" }),
    ).toBeNull();
    expect(
      toPlanInput({ ...base, plannedEntry: "abc", stopLoss: "95" }),
    ).toBeNull();
  });
});

describe("plans", () => {
  const filled = {
    ...emptyForm(new Date(2026, 0, 1)),
    symbol: " BTCUSDT ",
    avgEntry: "100",
    stopLoss: "95",
    takeProfit: "110",
    maxLoss: "1.5",
    leverage: "10",
  };

  it("needs a pair, an entry and a stop or target", () => {
    const r = toPlanFields(emptyForm());
    expect(r).toMatchObject({ ok: false, incomplete: true });
    expect(toPlanFields({ ...filled, stopLoss: "", takeProfit: "" })).toEqual({
      ok: false,
      incomplete: true,
      error: "Fill in stop loss or take profit to save the plan",
    });
  });

  it("turns the form into a plan; size may stay empty", () => {
    expect(toPlanFields(filled)).toEqual({
      ok: true,
      plan: {
        market: "usdm",
        symbol: "BTCUSDT",
        direction: "long",
        entry: "100",
        stopLoss: "95",
        takeProfit: "110",
        targetSplit: null,
        positionSize: null,
        maxLoss: "1.5",
        leverage: 10,
        notes: "",
      },
    });
    expect(toPlanFields({ ...filled, stopLoss: "abc" })).toMatchObject({
      ok: false,
      incomplete: false,
    });
  });

  it("fills the trade form from a saved plan", () => {
    const now = new Date(2026, 2, 4, 9, 5);
    const form = formFromPlan(
      {
        id: 1,
        createdAt: 0,
        market: "usdm",
        symbol: "ETHUSDT",
        direction: "short",
        entry: "200",
        stopLoss: "210",
        takeProfit: "180",
        targetSplit: { firstPercent: "75", second: "170" },
        positionSize: null,
        maxLoss: "2",
        leverage: 5,
        notes: "fake",
        size: "38.09",
        numbers: {
          plannedRr: "2.25",
          lossAtStop: "-2",
          profitAtTarget: "4.4",
          fees: "0.04",
        },
      },
      now,
    );
    expect(form).toMatchObject({
      symbol: "ETHUSDT",
      direction: "short",
      avgEntry: "200",
      plannedEntry: "200",
      positionSize: "",
      maxLoss: "2",
      leverage: "5",
      takeProfit2: "170",
      tp1Percent: "75",
      openTime: "2026-03-04T09:05",
      notes: "fake",
    });
  });
});
