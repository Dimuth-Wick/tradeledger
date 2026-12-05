import { describe, expect, it } from "vitest";
import type { Trade } from "../connection/backend";
import { formFromTrade, isDirty, toJournalInput } from "./journalForm";

// Fake trade, only the fields the journal form reads matter here.
const trade = {
  plannedEntry: null,
  stopLoss: "95",
  takeProfit: null,
  leverage: 10,
  notes: "breakout",
  targetSplit: null,
} as unknown as Trade;

const twoTargets = {
  ...trade,
  takeProfit: "110",
  targetSplit: { firstPercent: "60", second: "120" },
} as unknown as Trade;

describe("journal form", () => {
  it("fills the form from a saved trade", () => {
    expect(formFromTrade(trade)).toEqual({
      plannedEntry: "",
      stopLoss: "95",
      takeProfit: "",
      takeProfit2: "",
      tp1Percent: "50",
      leverage: "10",
      notes: "breakout",
    });
    expect(formFromTrade(twoTargets)).toMatchObject({
      takeProfit: "110",
      takeProfit2: "120",
      tp1Percent: "60",
    });
  });

  it("converts empty boxes to null and keeps decimals as text", () => {
    const r = toJournalInput({
      plannedEntry: "",
      stopLoss: " 0.00001150 ",
      takeProfit: "",
      takeProfit2: "",
      tp1Percent: "50",
      leverage: "",
      notes: "x",
    });
    expect(r).toEqual({
      ok: true,
      input: {
        plannedEntry: null,
        stopLoss: "0.00001150",
        takeProfit: null,
        leverage: null,
        notes: "x",
        targetSplit: null,
      },
    });
  });

  it("sends take profit 2", () => {
    const r = toJournalInput(formFromTrade(twoTargets));
    expect(r.ok && r.input.targetSplit).toEqual({
      firstPercent: "60",
      second: "120",
    });
  });

  it("rejects bad numbers with the field name", () => {
    const bad = toJournalInput({
      ...formFromTrade(trade),
      takeProfit: "1,5",
    });
    expect(bad).toEqual({
      ok: false,
      error: "Take profit: enter a number like 0.5",
    });
    const lev = toJournalInput({ ...formFromTrade(trade), leverage: "2.5" });
    expect(lev.ok).toBe(false);
  });

  it("knows when the form has unsaved changes", () => {
    const form = formFromTrade(trade);
    expect(isDirty(form, trade)).toBe(false);
    expect(isDirty({ ...form, stopLoss: " 95 " }, trade)).toBe(false);
    expect(isDirty({ ...form, notes: "changed" }, trade)).toBe(true);
    // The TP1 share alone means nothing without take profit 2.
    expect(isDirty({ ...form, tp1Percent: "70" }, trade)).toBe(false);
    const two = formFromTrade(twoTargets);
    expect(isDirty({ ...two, tp1Percent: "70" }, twoTargets)).toBe(true);
  });
});
