import { describe, expect, it } from "vitest";
import type { Trade } from "../connection/backend";
import { exitDirty, exitFormFrom, toCloseInput } from "./exitForm";
import { toLocalInputValue } from "./tradeForm";

const open = {
  avgExit: null,
  closeTime: null,
  exitSplit: null,
} as unknown as Trade;
const closedAt = new Date(2026, 10, 20, 9, 30).getTime();
const closed = {
  avgExit: "160",
  closeTime: closedAt,
  exitSplit: null,
} as unknown as Trade;
const twoParts = {
  avgExit: "107",
  closeTime: closedAt,
  exitSplit: { first: "110", firstPercent: "50", second: "104" },
} as unknown as Trade;

describe("exitFormFrom", () => {
  it("starts empty with today for an open trade", () => {
    const now = new Date(2026, 10, 20, 8, 41);
    expect(exitFormFrom(open, now)).toEqual({
      exitPrice: "",
      closeTime: "2026-11-20T08:41",
      exit2: "",
      exit1Percent: "50",
    });
  });
  it("shows the saved exit for a closed trade", () => {
    expect(exitFormFrom(closed)).toMatchObject({
      exitPrice: "160",
      closeTime: "2026-11-20T09:30",
      exit2: "",
    });
  });
  it("shows both parts of a two-part close, not the average", () => {
    expect(exitFormFrom(twoParts)).toMatchObject({
      exitPrice: "110",
      exit2: "104",
      exit1Percent: "50",
    });
  });
});

describe("exitDirty", () => {
  it("notices a new or changed exit", () => {
    const f = exitFormFrom(open);
    expect(exitDirty(f, open)).toBe(false);
    expect(exitDirty({ ...f, exitPrice: "160" }, open)).toBe(true);
    // Moving the date on an open trade with no price changes nothing.
    expect(exitDirty({ ...f, closeTime: "2020-01-01T00:00" }, open)).toBe(
      false,
    );
    const c = exitFormFrom(closed);
    expect(exitDirty(c, closed)).toBe(false);
    expect(exitDirty({ ...c, closeTime: "2026-11-21T09:30" }, closed)).toBe(
      true,
    );
    expect(exitDirty({ ...c, exitPrice: "" }, closed)).toBe(true);
    expect(exitDirty({ ...c, exit2: "170" }, closed)).toBe(true);
    const t = exitFormFrom(twoParts);
    expect(exitDirty(t, twoParts)).toBe(false);
    expect(exitDirty({ ...t, exit1Percent: "60" }, twoParts)).toBe(true);
  });
});

describe("toCloseInput", () => {
  const at = new Date(2026, 10, 20, 9, 30);
  const base = {
    closeTime: toLocalInputValue(at),
    exit2: "",
    exit1Percent: "50",
  };

  it("sends the price and date", () => {
    expect(toCloseInput({ ...base, exitPrice: " 160 " })).toEqual({
      ok: true,
      input: { exitPrice: "160", closeTime: at.getTime(), exitSplit: null },
    });
  });
  it("sends two exits", () => {
    expect(
      toCloseInput({
        ...base,
        exitPrice: "110",
        exit2: "104",
        exit1Percent: "30",
      }),
    ).toEqual({
      ok: true,
      input: {
        exitPrice: "110",
        closeTime: at.getTime(),
        exitSplit: { first: "110", firstPercent: "30", second: "104" },
      },
    });
  });
  it("an empty price reopens", () => {
    expect(toCloseInput({ ...base, exitPrice: "" })).toEqual({
      ok: true,
      input: { exitPrice: null, closeTime: null, exitSplit: null },
    });
  });
  it("rejects a non-number or exit 2 without exit 1", () => {
    expect(toCloseInput({ ...base, exitPrice: "1,5" }).ok).toBe(false);
    const r = toCloseInput({ ...base, exitPrice: "", exit2: "104" });
    expect(r.ok).toBe(false);
  });
});
