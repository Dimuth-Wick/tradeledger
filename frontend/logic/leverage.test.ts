import { describe, expect, it } from "vitest";
import { LEVERAGE_OPTIONS, MAX_QUICK_PICKS, toggleChoice } from "./leverage";

describe("toggleChoice", () => {
  it("adds sorted and removes", () => {
    expect(toggleChoice([4, 7], 5)).toEqual([4, 5, 7]);
    expect(toggleChoice([4, 5, 7], 5)).toEqual([4, 7]);
  });

  it("stops at the limit but still removes", () => {
    const full = LEVERAGE_OPTIONS.slice(0, MAX_QUICK_PICKS);
    expect(toggleChoice(full, 20)).toEqual(full);
    expect(toggleChoice(full, 1)).toHaveLength(MAX_QUICK_PICKS - 1);
  });

  it("offers 1 to 20 and up to 125", () => {
    expect(LEVERAGE_OPTIONS[0]).toBe(1);
    expect(LEVERAGE_OPTIONS).toContain(20);
    expect(LEVERAGE_OPTIONS[LEVERAGE_OPTIONS.length - 1]).toBe(125);
  });
});
