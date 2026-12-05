import { describe, expect, it } from "vitest";
import { splitPercent } from "./split";

describe("split slider position", () => {
  it("rounds and keeps the thumb between 1 and 99", () => {
    expect(splitPercent("30")).toBe(30);
    expect(splitPercent("33.6")).toBe(34);
    expect(splitPercent("0")).toBe(1);
    expect(splitPercent("100")).toBe(99);
  });

  it("falls back to the middle", () => {
    expect(splitPercent("")).toBe(50);
    expect(splitPercent("abc")).toBe(50);
  });
});
