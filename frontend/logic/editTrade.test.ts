import { describe, expect, it } from "vitest";
import type { EditInput } from "../connection/backend";
import { editDirty, editFormFrom, toEditInput } from "./editTrade";

// Fake values only.
const at = new Date(2026, 10, 20, 9, 30).getTime();
const saved: EditInput = {
  market: "usdm",
  symbol: "SOLUSDT",
  direction: "long",
  openTime: at,
  positionSize: "500",
  avgEntry: "150",
  leverage: 5,
};

describe("edit trade form", () => {
  it("fills the boxes from the saved details", () => {
    expect(editFormFrom(saved)).toEqual({
      market: "usdm",
      symbol: "SOLUSDT",
      direction: "long",
      openTime: "2026-11-20T09:30",
      positionSize: "500",
      avgEntry: "150",
      leverage: "5",
    });
  });

  it("sends the edited details", () => {
    const f = {
      ...editFormFrom(saved),
      positionSize: "250",
      symbol: " ethusdt ",
    };
    expect(toEditInput(f)).toEqual({
      ok: true,
      input: { ...saved, positionSize: "250", symbol: "ethusdt" },
    });
  });

  it("drops leverage on spot", () => {
    const f = { ...editFormFrom(saved), market: "spot" as const };
    const r = toEditInput(f);
    expect(r.ok && r.input.leverage).toBeNull();
  });

  it("checks the format", () => {
    const f = editFormFrom(saved);
    expect(toEditInput({ ...f, symbol: " " }).ok).toBe(false);
    expect(toEditInput({ ...f, positionSize: "" }).ok).toBe(false);
    expect(toEditInput({ ...f, avgEntry: "1,5" }).ok).toBe(false);
    expect(toEditInput({ ...f, leverage: "2.5" }).ok).toBe(false);
  });

  it("knows when something changed", () => {
    const f = editFormFrom(saved);
    expect(editDirty(f, saved)).toBe(false);
    expect(editDirty({ ...f, symbol: "solusdt " }, saved)).toBe(false);
    expect(editDirty({ ...f, avgEntry: "151" }, saved)).toBe(true);
    expect(editDirty({ ...f, direction: "short" }, saved)).toBe(true);
  });
});
