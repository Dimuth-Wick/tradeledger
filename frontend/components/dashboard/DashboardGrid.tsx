import { useEffect, useMemo, useState } from "react";
import ReactGridLayout, {
  useContainerWidth,
  type Layout,
} from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import type { LayoutItem, Stats } from "../../connection/backend";
import {
  changedLayout,
  curveRows,
  dailyRows,
  kpis,
  lastDays,
  RECENT_DAYS,
  rowsFor,
  rRows,
  sliceRows,
  type DashFilters,
} from "../../logic/dashboard";
import BreakdownBars from "./BreakdownBars";
import EquityChart from "./EquityChart";
import KpiTiles from "./KpiTiles";
import OutcomeRing from "./OutcomeRing";
import PnlBars from "./PnlBars";
import RDistribution from "./RDistribution";

const TITLES: Record<string, string> = {
  kpis: "Key numbers",
  equity: "Equity and win rate",
  "pnl-bars": "Win / loss per trade",
  "r-dist": "R distribution",
  outcomes: "Trades won and lost",
  market: "Futures vs spot",
  side: "Long vs short",
  coins: "Earnings by coin",
};

interface Props {
  stats: Stats;
  /** From Rust; also decides which widgets exist. */
  layout: LayoutItem[];
  /** Drag (by the title bar) and resize only while editing. */
  editing: boolean;
  onLayout: (next: LayoutItem[]) => void;
  /** The dashboard filters; clicking a bar sets or clears one. */
  filters: DashFilters;
  onFilters: (next: DashFilters) => void;
}

/** The widgets on a 12-column grid that can be dragged and resized. */
export default function DashboardGrid({
  stats,
  layout,
  editing,
  onLayout,
  filters,
  onFilters,
}: Props) {
  const { width, containerRef, mounted } = useContainerWidth();

  // Key numbers is as tall as its tiles (one row of tiles on a wide window,
  // more when they wrap), so it never has an empty bottom.
  const [kpiRows, setKpiRows] = useState<number | null>(null);
  useEffect(() => {
    const box = containerRef.current?.querySelector<HTMLElement>(
      'section[aria-label="Key numbers"]',
    );
    const tiles = box?.querySelector<HTMLElement>(".kpis");
    if (!box || !tiles) return;
    const measure = () => {
      const pad = parseFloat(getComputedStyle(box).paddingBottom) || 0;
      const px =
        tiles.getBoundingClientRect().bottom -
        box.getBoundingClientRect().top +
        pad;
      setKpiRows(rowsFor(px));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(tiles);
    return () => watch.disconnect();
  }, [containerRef, mounted, layout]);
  const shown = useMemo(
    () =>
      kpiRows === null
        ? layout
        : layout.map((item) =>
            item.i === "kpis" ? { ...item, h: kpiRows } : item,
          ),
    [layout, kpiRows],
  );
  const rows = useMemo(() => curveRows(stats), [stats]);
  // Without a chosen date range, the daily charts show the last 30 days.
  const ranged = filters.from !== "" || filters.to !== "";
  const days = useMemo(() => {
    const all = dailyRows(stats);
    return ranged ? all : lastDays(all);
  }, [stats, ranged]);
  const b = stats.breakdown;

  function body(id: string) {
    switch (id) {
      case "kpis":
        return <KpiTiles items={kpis(stats)} />;
      case "equity":
        return (
          <EquityChart
            rows={days}
            span={ranged ? "chosen dates" : `last ${RECENT_DAYS} days`}
          />
        );
      case "pnl-bars":
        return <PnlBars rows={rows} />;
      case "r-dist":
        return (
          <RDistribution
            rows={rRows(stats.rBuckets)}
            withR={stats.tradesWithR}
            closed={stats.closed}
          />
        );
      case "outcomes":
        return <OutcomeRing stats={stats} />;
      case "market":
        return (
          <BreakdownBars
            label="Net PnL by market"
            rows={sliceRows(b.byMarket)}
            selected={filters.market || null}
            onPick={(k) =>
              onFilters({
                ...filters,
                market: (k ?? "") as DashFilters["market"],
              })
            }
          />
        );
      case "side":
        return (
          <BreakdownBars
            label="Net PnL by side"
            rows={sliceRows(b.bySide)}
            selected={filters.direction || null}
            onPick={(k) =>
              onFilters({
                ...filters,
                direction: (k ?? "") as DashFilters["direction"],
              })
            }
          />
        );
      case "coins":
        return (
          <BreakdownBars
            label="Net PnL by coin"
            rows={sliceRows(b.bySymbol)}
            selected={filters.symbol.trim().toUpperCase() || null}
            onPick={(k) => onFilters({ ...filters, symbol: k ?? "" })}
          />
        );
      default:
        return null;
    }
  }

  // Called once when a drag or resize ends (not on every mouse move).
  const save = (grid: Layout) => {
    const next = changedLayout(shown, grid);
    if (next) onLayout(next);
  };

  return (
    <div ref={containerRef} className={editing ? "grid editing" : "grid"}>
      {mounted && (
        <ReactGridLayout
          width={width}
          layout={shown}
          gridConfig={{
            cols: 12,
            rowHeight: 40,
            margin: [12, 12],
            containerPadding: [0, 0],
          }}
          dragConfig={{ enabled: editing, handle: ".widget-head" }}
          resizeConfig={{ enabled: editing }}
          onDragStop={save}
          onResizeStop={save}
        >
          {shown.map((item) => (
            <section
              key={item.i}
              className="widget"
              aria-label={TITLES[item.i]}
            >
              <h2 className="widget-head">
                {TITLES[item.i] ?? item.i}
                {editing && <span className="drag-hint">drag to move</span>}
              </h2>
              <div className="widget-body">{body(item.i)}</div>
            </section>
          ))}
        </ReactGridLayout>
      )}
    </div>
  );
}
