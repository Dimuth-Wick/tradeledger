import { describe, expect, it } from "vitest";
import type { ReportRow } from "../connection/backend";
import { barWidth, percentText, profitFactorText, tradesText } from "./reports";

const row = (over: Partial<ReportRow>): ReportRow => ({
  key: "k",
  label: "k",
  trades: 2,
  wins: 1,
  losses: 1,
  winRate: "50",
  netPnl: "6",
  avgPnl: "3",
  profitFactor: "2.5",
  avgR: null,
  tradesWithR: 0,
  ...over,
});

describe("reports helpers", () => {
  it("profit factor text", () => {
    expect(profitFactorText(row({}))).toBe("2.5");
    expect(profitFactorText(row({ profitFactor: null, losses: 0 }))).toBe("∞");
    expect(
      profitFactorText(row({ profitFactor: null, wins: 0, losses: 0 })),
    ).toBe("—");
  });

  it("percent text and bar width", () => {
    expect(percentText("45.5")).toBe("45.5%");
    expect(percentText(null)).toBe("—");
    expect(barWidth("45.5")).toBe(45.5);
    expect(barWidth(null)).toBe(0);
    expect(barWidth("120")).toBe(100);
  });

  it("trade count text", () => {
    expect(tradesText(1)).toBe("1 trade");
    expect(tradesText(0)).toBe("0 trades");
  });
});
