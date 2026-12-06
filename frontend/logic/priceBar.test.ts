import { describe, expect, it } from "vitest";
import type { Trade } from "../connection/backend";
import { priceBar, sketchPath, SKETCH_END_X, SKETCH_START_X } from "./priceBar";

// Fake trades, only the fields the bar reads.
const long = {
  direction: "long",
  avgEntry: "100",
  plannedEntry: null,
  avgExit: "105",
  stopLoss: "90",
  takeProfit: "110",
  targetSplit: null,
} as unknown as Trade;

const at = (t: Trade) =>
  Object.fromEntries(priceBar(t)!.marks.map((m) => [m.kind, m.at]));

describe("price bar", () => {
  it("places a long from stop to target", () => {
    expect(at(long)).toEqual({ stop: 0, entry: 50, tp1: 100, exit: 75 });
    const bar = priceBar(long)!;
    expect(bar.loss).toEqual({ from: 0, to: 50 });
    expect(bar.win).toEqual({ from: 50, to: 100 });
  });

  it("puts a short's stop on top, like the chart", () => {
    const short = {
      ...long,
      direction: "short",
      avgExit: "115",
      stopLoss: "110",
      takeProfit: "90",
    } as unknown as Trade;
    // Exit past the stop: the bar widens, the stop is no longer the edge.
    expect(at(short)).toEqual({ stop: 80, entry: 40, tp1: 0, exit: 100 });
    const bar = priceBar(short)!;
    expect(bar.loss).toEqual({ from: 40, to: 80 });
    expect(bar.win).toEqual({ from: 0, to: 40 });
  });

  it("shows both targets and the planned entry", () => {
    const split = {
      ...long,
      plannedEntry: "100",
      avgEntry: "101",
      avgExit: null,
      targetSplit: { firstPercent: "50", second: "130" },
    } as unknown as Trade;
    const bar = priceBar(split)!;
    expect(bar.marks.map((m) => m.label)).toEqual([
      "Stop",
      "Entry",
      "TP1",
      "TP2",
    ]);
    expect(bar.win).toEqual({ from: 25, to: 100 });
  });

  it("draws nothing with no stop and no target", () => {
    expect(
      priceBar({ ...long, stopLoss: null, takeProfit: null } as Trade),
    ).toBeNull();
  });

  it("works with only a stop", () => {
    const bar = priceBar({
      ...long,
      takeProfit: null,
      avgExit: null,
    } as Trade)!;
    expect(bar.win).toBeNull();
    expect(bar.loss).toEqual({ from: 0, to: 100 });
  });
});

describe("sketch path", () => {
  it("runs from the entry to the exit and stays on the bar", () => {
    const pts = sketchPath(50, 100);
    expect(pts[0]).toEqual({ x: SKETCH_START_X, y: 50 });
    const last = pts[pts.length - 1];
    expect(last.x).toBe(SKETCH_END_X);
    expect(last.y).toBeCloseTo(100);
    expect(pts.every((p) => p.y >= 0 && p.y <= 100)).toBe(true);
    // It swings, it isn't a straight line.
    expect(pts.some((p, i) => i > 0 && p.y < pts[i - 1].y)).toBe(true);
  });
});
