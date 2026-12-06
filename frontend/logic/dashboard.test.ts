import { describe, expect, it } from "vitest";
import type { LayoutItem, Stats } from "../connection/backend";
import {
  EMPTY_DASH,
  changedLayout,
  curveRows,
  dailyRows,
  shortDay,
  dashQuery,
  formatHold,
  kpis,
  lastDays,
  outcomeRows,
  presetRange,
  rRows,
  sliceRows,
  sliceSummary,
  rowsFor,
  riskRows,
  toggleHidden,
  visibleLayout,
} from "./dashboard";

// Same fake sample as the Rust stats tests: closed nets +9, −4, +10, 0, −2.25
// and one open trade.
const stats: Stats = {
  trades: 6,
  open: 1,
  closed: 5,
  wins: 2,
  losses: 2,
  breakeven: 1,
  winRate: "40",
  grossPnl: "17.75",
  fees: "4",
  funding: "1",
  netPnl: "12.75",
  avgWin: "9.5",
  avgLoss: "-3.125",
  largestWin: "10",
  largestLoss: "-4",
  payoffRatio: "3.04",
  profitFactor: "3.04",
  expectancy: "2.55",
  avgR: "0",
  tradesWithR: 4,
  maxDrawdown: "4",
  maxDrawdownStart: 2_000,
  maxDrawdownEnd: 3_000,
  maxWinStreak: 1,
  maxLossStreak: 1,
  avgHoldMs: 1000,
  equityCurve: [
    { time: 2_000, equity: "9", pnl: "9", tradeId: 1 },
    { time: 3_000, equity: "5", pnl: "-4", tradeId: 2 },
  ],
  daily: [
    {
      date: "2026-03-02",
      equity: "6",
      pnl: "6",
      trades: 2,
      wins: 1,
      closed: 2,
      winRate: "50",
    },
    {
      date: "2026-03-03",
      equity: "6",
      pnl: "0",
      trades: 0,
      wins: 1,
      closed: 2,
      winRate: "50",
    },
  ],
  rBuckets: [
    { label: "< -2R", from: null, to: -2, count: 0 },
    { label: "-1R to 0R", from: -1, to: 0, count: 2 },
    { label: "0R to 1R", from: 0, to: 1, count: 1 },
    { label: "≥ 3R", from: 3, to: null, count: 1 },
  ],
  riskSeries: [],
  breakdown: {
    byMarket: [
      {
        key: "usdm",
        label: "Futures",
        netPnl: "15",
        closed: 3,
        wins: 2,
        losses: 1,
        winRate: "66.67",
      },
      {
        key: "spot",
        label: "Spot",
        netPnl: "-2.25",
        closed: 1,
        wins: 0,
        losses: 1,
        winRate: "0",
      },
    ],
    bySide: [],
    bySymbol: [
      {
        key: "ETHUSDT",
        label: "ETH/USDT",
        netPnl: "0",
        closed: 1,
        wins: 0,
        losses: 0,
        winRate: "0",
      },
    ],
  },
};

describe("kpi tiles", () => {
  it("puts Average R next to Net PnL and leaves out hold time and streaks", () => {
    expect(kpis(stats).map((k) => k.label)).toEqual([
      "Net PnL",
      "Average R",
      "Win rate",
      "Profit factor",
      "Expectancy",
      "Avg win / loss",
      "Max drawdown",
      "Trades",
    ]);
  });
});

describe("lastDays", () => {
  it("keeps the newest days", () => {
    const days = Array.from({ length: 45 }, (_, i) => i);
    const recent = lastDays(days);
    expect(recent).toHaveLength(30);
    expect(recent[0]).toBe(15);
    expect(recent[29]).toBe(44);
    expect(lastDays([1, 2, 3])).toEqual([1, 2, 3]);
    expect(lastDays(days, 7)).toEqual([38, 39, 40, 41, 42, 43, 44]);
  });
});

describe("breakdown rows", () => {
  it("shapes bars with tone and summary", () => {
    const [fut, spot] = sliceRows(stats.breakdown.byMarket);
    expect(fut).toMatchObject({ value: 15, pnl: "15", tone: "pos" });
    expect(spot).toMatchObject({ value: -2.25, tone: "neg" });
    expect(sliceRows(stats.breakdown.bySymbol)[0].tone).toBe("flat");
    expect(sliceSummary(fut)).toBe("3 trades · 67% won");
    expect(sliceSummary(spot)).toBe("1 trade · 0% won");
    expect(sliceSummary({ ...spot, closed: 0, winRate: null })).toBe(
      "No closed trades",
    );
  });

  it("ring leaves out empty outcomes", () => {
    expect(outcomeRows(stats).map((r) => [r.key, r.count])).toEqual([
      ["wins", 2],
      ["losses", 2],
      ["breakeven", 1],
    ]);
    expect(
      outcomeRows({ ...stats, breakeven: 0, losses: 0 }).map((r) => r.key),
    ).toEqual(["wins"]);
  });
});

const byLabel = (s: Stats) =>
  Object.fromEntries(kpis(s).map((k) => [k.label, k]));

describe("kpis", () => {
  it("formats the tiles from Rust's numbers", () => {
    const k = byLabel(stats);
    expect(k["Net PnL"]).toMatchObject({ value: "+$12.75", tone: "pos" });
    expect(k["Net PnL"].detail).toBe("gross +$17.75 · fees $4 · funding +$1");
    expect(k["Win rate"]).toMatchObject({
      value: "40%",
      detail: "2W · 2L · 1BE",
    });
    expect(k["Profit factor"].value).toBe("3.04");
    expect(k["Average R"]).toMatchObject({
      value: "0R",
      detail: "4 of 5 trades have an R",
    });
    // Tiles show 2 decimals; the exact value is the hover title.
    expect(k["Avg win / loss"]).toMatchObject({
      value: "+$9.5 / -$3.13",
      title: "+$9.5 / -$3.125",
    });
    expect(k["Max drawdown"]).toMatchObject({ value: "-$4", tone: "neg" });
    expect(k["Max drawdown"].detail).toContain("→");
    expect(k["Trades"].detail).toBe("5 closed · 1 open");
  });

  it("shows ∞ profit factor with wins and no losses, — with nothing", () => {
    const noLoss = { ...stats, losses: 0, profitFactor: null };
    expect(byLabel(noLoss)["Profit factor"].value).toBe("∞");
    const empty = { ...noLoss, wins: 0, winRate: null, maxDrawdown: "0" };
    const k = byLabel(empty);
    expect(k["Profit factor"].value).toBe("—");
    expect(k["Win rate"].value).toBe("—");
    expect(k["Max drawdown"]).toMatchObject({ value: "$0", tone: "" });
  });
});

describe("formatHold", () => {
  it.each([
    [null, "—"],
    [30_000, "30s"],
    [45 * 60_000, "45m"],
    [(3 * 60 + 12) * 60_000, "3h 12m"],
    [(2 * 24 + 4) * 3_600_000, "2d 4h"],
  ])("%s ms → %s", (ms, text) => {
    expect(formatHold(ms)).toBe(text);
  });
});

describe("presetRange", () => {
  const today = new Date(2026, 2, 5); // 5 Mar 2026, local

  it.each([
    ["all", "", ""],
    ["7d", "2026-02-27", "2026-03-05"], // crosses the month end
    ["30d", "2026-02-04", "2026-03-05"],
    ["ytd", "2026-01-01", "2026-03-05"],
  ] as const)("%s → %s .. %s", (preset, from, to) => {
    expect(presetRange(preset, today)).toEqual({ from, to });
  });
});

describe("chart rows", () => {
  it("equity curve starts at 0 and keeps exact text", () => {
    const rows = curveRows(stats);
    expect(rows.map((r) => r.equity)).toEqual([0, 9, 5]);
    expect(rows[2]).toMatchObject({ n: 2, pnl: -4, pnlText: "-4", tradeId: 2 });
    expect(curveRows({ ...stats, equityCurve: [] })).toEqual([]);
  });

  it("R buckets below 0R are losses", () => {
    expect(rRows(stats.rBuckets).map((r) => r.tone)).toEqual([
      "neg",
      "neg",
      "pos",
      "pos",
    ]);
  });
});

describe("dashQuery", () => {
  it("uses the trade log's date translation", () => {
    const q = dashQuery({ ...EMPTY_DASH, from: "2026-03-01", market: "usdm" });
    expect(q.from).toBe(new Date(2026, 2, 1).getTime());
    expect(q.to).toBeNull();
    expect(q.market).toBe("usdm");
    expect(q.outcome).toBeNull();
  });
});

describe("changedLayout", () => {
  const current: LayoutItem[] = [
    { i: "kpis", x: 0, y: 0, w: 12, h: 6, minW: 3, minH: 3 },
    { i: "equity", x: 0, y: 6, w: 12, h: 7, minW: 3, minH: 4 },
  ];

  it("returns null when nothing moved (grid may add extra fields)", () => {
    const grid = current.map((c) => ({ ...c, moved: false, static: false }));
    expect(changedLayout(current, grid)).toBeNull();
  });

  it("copies new positions and keeps Rust's minimum sizes and order", () => {
    const grid = [
      { i: "equity", x: 0, y: 0, w: 8, h: 7 },
      { i: "kpis", x: 8, y: 0, w: 4, h: 10 },
    ];
    expect(changedLayout(current, grid)).toEqual([
      { i: "kpis", x: 8, y: 0, w: 4, h: 10, minW: 3, minH: 3 },
      { i: "equity", x: 0, y: 0, w: 8, h: 7, minW: 3, minH: 4 },
    ]);
  });
});

describe("daily chart rows", () => {
  it("keeps every day and Rust's exact text", () => {
    const rows = dailyRows(stats);
    expect(rows.map((r) => [r.date, r.equity, r.winRate])).toEqual([
      ["2026-03-02", 6, 50],
      ["2026-03-03", 6, 50],
    ]);
    expect(rows[1]).toMatchObject({
      trades: 0,
      pnlText: "0",
      winRateText: "50",
    });
  });

  it("short axis dates", () => {
    expect(shortDay("2026-09-05")).toBe("Sep 5");
    expect(shortDay("2026-12-31")).toBe("Dec 31");
  });
});

describe("rowsFor", () => {
  it("picks the fewest rows that hold the content", () => {
    // 4 rows = 4 × 40 + 3 × 12 = 196 px.
    expect(rowsFor(196)).toBe(4);
    expect(rowsFor(197)).toBe(5);
    expect(rowsFor(144)).toBe(3); // 3 × 40 + 2 × 12
    expect(rowsFor(150)).toBe(4);
    expect(rowsFor(0)).toBe(1);
  });
});

describe("hidden widgets", () => {
  const layout = [
    { i: "kpis", x: 0, y: 0, w: 12, h: 5, minW: 3, minH: 3 },
    { i: "pnl-bars", x: 0, y: 5, w: 6, h: 7, minW: 3, minH: 4 },
    { i: "r-dist", x: 6, y: 5, w: 6, h: 7, minW: 3, minH: 4 },
  ];
  it("leaves out the hidden ones", () => {
    expect(visibleLayout(layout, ["r-dist"]).map((l) => l.i)).toEqual([
      "kpis",
      "pnl-bars",
    ]);
    expect(visibleLayout(layout, [])).toEqual(layout);
  });
  it("toggles one widget", () => {
    expect(toggleHidden([], "risk")).toEqual(["risk"]);
    expect(toggleHidden(["risk", "r-dist"], "risk")).toEqual(["r-dist"]);
  });
});

describe("riskRows", () => {
  it("numbers the trades and keeps the exact text", () => {
    const rows = riskRows([
      { tradeId: 7, time: 1, symbol: "BTCUSDT", risk: "10.5", avg30d: "10.5" },
      { tradeId: 3, time: 2, symbol: "ETHUSDT", risk: "20", avg30d: "15.25" },
    ]);
    expect(rows[1]).toEqual({
      n: 2,
      time: 2,
      symbol: "ETHUSDT",
      tradeId: 3,
      risk: 20,
      riskText: "20",
      avg: 15.25,
      avgText: "15.25",
    });
  });
});
