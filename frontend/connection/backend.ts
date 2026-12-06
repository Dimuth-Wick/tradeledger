import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";

// The single place where the UI talks to Rust. Components import these typed
// functions instead of calling invoke("...") with raw strings, so a renamed
// command breaks in one file instead of silently failing at runtime.

/**
 * Exact decimal as text, e.g. "36500.10". Rust sends money this way so
 * JavaScript never rounds it; the UI only formats it for display.
 */
export type Decimal = string;
/** Milliseconds since 1970-01-01 UTC, like Date.now(). */
export type TimestampMs = number;

export type Market = "spot" | "usdm";
export type Direction = "long" | "short";
export type TradeStatus = "open" | "closed";

/** A stored row: Rust `WithId<T>` flattens `id` into the object. */
export type WithId<T> = T & { id: number };

/** Mirrors Rust `commands::DbInfo` (serde camelCase). */
export interface DbInfo {
  path: string;
  schemaVersion: number;
}

/** Mirrors Rust `models::Trade`. */
export interface Trade {
  exchange: string;
  market: Market;
  symbol: string;
  direction: Direction;
  status: TradeStatus;
  openTime: TimestampMs;
  closeTime: TimestampMs | null;
  qty: Decimal;
  avgEntry: Decimal;
  avgExit: Decimal | null;
  leverage: number | null;
  grossPnl: Decimal;
  fees: Decimal;
  funding: Decimal;
  netPnl: Decimal;
  plannedEntry: Decimal | null;
  stopLoss: Decimal | null;
  takeProfit: Decimal | null;
  plannedRr: Decimal | null;
  rMultiple: Decimal | null;
  notes: string;
  playbookId: number | null;
  isManual: boolean;
  /** Take profit 2: part sells at `takeProfit`, the rest here. */
  targetSplit: TargetSplit | null;
  /** Closed in two parts; `avgExit` is then their weighted average. */
  exitSplit: ExitSplit | null;
}

/** Mirrors Rust `models::TargetSplit`. */
export interface TargetSplit {
  /** Percent of the position sold at take profit 1 (0–100, exclusive). */
  firstPercent: Decimal;
  /** Take profit 2 price. */
  second: Decimal;
}

/** Mirrors Rust `models::ExitSplit`. */
export interface ExitSplit {
  /** Exit 1 price. */
  first: Decimal;
  /** Percent of the position sold at exit 1 (0–100, exclusive). */
  firstPercent: Decimal;
  /** Exit 2 price (the rest). */
  second: Decimal;
}

/**
 * Mirrors Rust `trade_entry::TradeInput`: only what the user types.
 * Status, PnL, R:R and R-multiple are computed in Rust.
 */
export interface TradeInput {
  exchange: string;
  market: Market;
  symbol: string;
  direction: Direction;
  openTime: TimestampMs;
  closeTime?: TimestampMs | null;
  /** Coins; ignored when `positionSize` is given. */
  qty?: Decimal;
  /** Position size in USDT at entry; Rust works out qty = size ÷ entry. */
  positionSize?: Decimal | null;
  avgEntry: Decimal;
  avgExit?: Decimal | null;
  leverage?: number | null;
  fees?: Decimal;
  /** true = Rust sets fees to 0.1% of the position size. */
  autoFees?: boolean;
  /** Positive = paid, negative = received. */
  funding?: Decimal;
  plannedEntry?: Decimal | null;
  stopLoss?: Decimal | null;
  takeProfit?: Decimal | null;
  notes?: string;
  playbookId?: number | null;
  targetSplit?: TargetSplit | null;
  /** Two exits; `avgExit` is then ignored. */
  exitSplit?: ExitSplit | null;
}

/** Mirrors Rust `journal::JournalInput`: what the trade detail page edits. */
export interface JournalInput {
  plannedEntry: Decimal | null;
  stopLoss: Decimal | null;
  takeProfit: Decimal | null;
  leverage: number | null;
  notes: string;
  targetSplit?: TargetSplit | null;
}

export type Outcome = "win" | "loss" | "breakeven";
export type SortField =
  "openTime" | "closeTime" | "symbol" | "netPnl" | "rMultiple";

/** Mirrors Rust `trade_query::TradeQuery`. Every filter is optional. */
export interface TradeQuery {
  /** Opened at or after (ms, inclusive). */
  from?: TimestampMs | null;
  /** Opened before (ms, exclusive). */
  to?: TimestampMs | null;
  /** Part of the symbol, any case. */
  symbol?: string | null;
  market?: Market | null;
  direction?: Direction | null;
  status?: TradeStatus | null;
  /** Implies closed trades only. */
  outcome?: Outcome | null;
  tagIds?: number[];
  sort?: SortField;
  descending?: boolean;
  /** 0-based. */
  page?: number;
  pageSize?: number;
}

/** Mirrors Rust `trade_query::TradePage`. */
export interface TradePage {
  items: WithId<Trade>[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  /** Net PnL of all matching closed trades (every page). */
  closedNetPnl: Decimal;
  wins: number;
  losses: number;
  /** Trade id → tag ids, for trades on this page that have tags. */
  tags: Record<string, number[]>;
}

/** Mirrors Rust `db::tags::Tag`. */
export interface Tag {
  id: number;
  groupId: number;
  name: string;
  /** "#rrggbb" or "" (use the group's color). */
  color: string;
}

/** Mirrors Rust `db::tags::TagGroup`. */
export interface TagGroup {
  id: number;
  name: string;
  color: string;
  position: number;
  tags: Tag[];
}

/** Mirrors Rust `importers::RowError`. */
export interface RowError {
  /** Line in the file (header = 1). */
  line: number;
  message: string;
}

/** Mirrors Rust `import_flow::InstrumentPreview`. */
export interface InstrumentPreview {
  exchange: string;
  market: Market;
  symbol: string;
  newRows: number;
  tradesAfter: number;
  openAfter: number;
  orphanFills: number;
  unassignedFunding: number;
  /** Asset → amount, e.g. { BNB: "0.0006125" }. */
  unconvertedFees: Record<string, Decimal>;
}

/** Mirrors Rust `import_flow::ImportPreview`. */
export interface ImportPreview {
  kind: string;
  label: string;
  fileName: string;
  fills: number;
  funding: number;
  skipped: number;
  alreadyImported: number;
  errors: RowError[];
  instruments: InstrumentPreview[];
}

/** Mirrors Rust `grouping::persist::RegroupSummary`. */
export interface RegroupSummary {
  tradesCreated: number;
  tradesUpdated: number;
  tradesRemoved: number;
  orphanFills: number;
  unassignedFunding: number;
}

/** Mirrors Rust `import_flow::ImportResult`. */
export interface ImportResult {
  import: {
    batchId: number;
    rowsTotal: number;
    inserted: number;
    duplicates: number;
  };
  regroup: RegroupSummary;
}

/** Mirrors Rust `grouping::edit::TradeFill`: one fill as used by a trade. */
export interface TradeFill {
  fillId: number;
  time: TimestampMs;
  side: "buy" | "sell";
  price: Decimal;
  /** The fill's full quantity. */
  fillQty: Decimal;
  /** The part used by this trade (smaller for a fill that flips the position). */
  qty: Decimal;
  isEntry: boolean;
  fee: Decimal;
  feeAsset: string;
}

export function ping(): Promise<string> {
  return invoke<string>("ping");
}

export function dbInfo(): Promise<DbInfo> {
  return invoke<DbInfo>("db_info");
}

/** Derived values for the form preview; nothing is saved. */
export function previewTrade(input: TradeInput): Promise<Trade> {
  return invoke<Trade>("preview_trade", { input });
}

/** What the risk-plan boxes send (mirrors Rust `PlanInput`). */
export interface PlanInput {
  direction: Direction;
  /** Planned entry price. */
  entry: Decimal;
  stopLoss: Decimal | null;
  takeProfit: Decimal | null;
  positionSize: Decimal | null;
  targetSplit?: TargetSplit | null;
}

/** Mirrors Rust `PlanPreview`. Amounts are after the automatic fee. */
export interface PlanPreview {
  plannedRr: Decimal | null;
  lossAtStop: Decimal | null;
  profitAtTarget: Decimal | null;
  fees: Decimal | null;
}

/** R:R and the profit/loss at the target and stop; nothing is saved. */
export function previewPlan(input: PlanInput): Promise<PlanPreview> {
  return invoke<PlanPreview>("preview_plan", { input });
}

/** Mirrors Rust `PlanFields`: a trade planned before entering. */
export interface PlanFields {
  market: Market;
  symbol: string;
  direction: Direction;
  entry: Decimal;
  stopLoss: Decimal | null;
  takeProfit: Decimal | null;
  targetSplit: TargetSplit | null;
  positionSize: Decimal | null;
  maxLoss: Decimal | null;
  leverage: number | null;
  notes: string;
}

/** Mirrors Rust `SavedPlan`: the plan plus its numbers. */
export interface SavedPlan extends PlanFields {
  id: number;
  createdAt: number;
  /** The typed size, or the one worked out from max loss. */
  size: Decimal | null;
  numbers: PlanPreview;
}

/** Saves a plan; Rust fills in the size from max loss if none was typed. */
export function savePlan(plan: PlanFields): Promise<SavedPlan> {
  return invoke<SavedPlan>("save_plan", { plan });
}

/** Saved plans, newest first. */
export function listPlans(): Promise<SavedPlan[]> {
  return invoke<SavedPlan[]>("list_plans");
}

export function deletePlan(id: number): Promise<void> {
  return invoke<void>("delete_plan", { id });
}

/** One entry of the symbol menu, e.g. BTCUSDT = BTC / USDT. */
export interface SymbolChoice {
  symbol: string;
  base: string;
  quote: string;
}

/** Popular pairs for the market, plus symbols already in the journal. */
export function symbolChoices(market: Market): Promise<SymbolChoice[]> {
  return invoke<SymbolChoice[]>("symbol_choices", { market });
}

export function createTrade(input: TradeInput): Promise<WithId<Trade>> {
  return invoke<WithId<Trade>>("create_trade", { input });
}

export function updateTrade(
  id: number,
  input: TradeInput,
): Promise<WithId<Trade>> {
  return invoke<WithId<Trade>>("update_trade", { id, input });
}

/** Mirrors Rust `trade_entry::EditInput`: a manual trade's main details. */
export interface EditInput {
  market: Market;
  symbol: string;
  direction: Direction;
  openTime: TimestampMs;
  positionSize: Decimal;
  avgEntry: Decimal;
  leverage: number | null;
}

/** The edit box's starting values (size = quantity × entry, from Rust). */
export function editForm(id: number): Promise<EditInput> {
  return invoke<EditInput>("edit_form", { id });
}

/** The trade with these details, not saved (live preview). */
export function previewEdit(id: number, input: EditInput): Promise<Trade> {
  return invoke<Trade>("preview_edit", { id, input });
}

/** Saves new details on a manual trade; profit, fees and R are redone. */
export function editTrade(
  id: number,
  input: EditInput,
): Promise<WithId<Trade>> {
  return invoke<WithId<Trade>>("edit_trade", { id, input });
}

/** Mirrors Rust `trade_entry::SizeInput`. */
export interface SizeInput {
  direction: Direction;
  /** Planned entry price. */
  entry: Decimal;
  stopLoss: Decimal;
  /** Most to lose at the stop, fees included (USDT). */
  maxLoss: Decimal;
}

/** Mirrors Rust `trade_entry::SizeResult`. */
export interface SizeResult {
  positionSize: Decimal;
  /** Loss at the stop in percent, 0.1% fee included (e.g. "5.3"). */
  lossPercent: Decimal;
}

/** Position size that loses `maxLoss` at the stop (fees included). */
export function sizeForRisk(input: SizeInput): Promise<SizeResult> {
  return invoke<SizeResult>("size_for_risk", { input });
}

/** Mirrors Rust `connection::trades::RiskInput`. */
export interface RiskInput {
  direction: Direction;
  /** Planned entry if given, else the actual entry. */
  entry: Decimal;
  stopLoss: Decimal | null;
  qty: Decimal;
}

/** USD lost if the stop was hit (qty × entry→stop); null without a stop. */
export function amountAtRisk(input: RiskInput): Promise<Decimal | null> {
  return invoke<Decimal | null>("amount_at_risk", { input });
}

/** Mirrors Rust `trade_entry::CloseInput`: both null = reopen. */
export interface CloseInput {
  exitPrice: Decimal | null;
  closeTime: TimestampMs | null;
  /** Two exits (then `exitPrice` is ignored). */
  exitSplit?: ExitSplit | null;
}

/** The trade with this exit applied, not saved (live preview). */
export function previewClose(id: number, input: CloseInput): Promise<Trade> {
  return invoke<Trade>("preview_close", { id, input });
}

/** Saves the exit price on a manual trade (empty = reopen). */
export function closeTrade(
  id: number,
  input: CloseInput,
): Promise<WithId<Trade>> {
  return invoke<WithId<Trade>>("close_trade", { id, input });
}

export function deleteTrade(id: number): Promise<void> {
  return invoke<void>("delete_trade", { id });
}

export function getTrade(id: number): Promise<WithId<Trade> | null> {
  return invoke<WithId<Trade> | null>("get_trade", { id });
}

export function listTrades(): Promise<WithId<Trade>[]> {
  return invoke<WithId<Trade>[]>("list_trades");
}

/** R values for an edited plan, without saving. */
export function previewJournal(
  id: number,
  input: JournalInput,
): Promise<Trade> {
  return invoke<Trade>("preview_journal", { id, input });
}

/** Saves plan, leverage and notes. Fill-based numbers are never changed. */
export function updateJournal(
  id: number,
  input: JournalInput,
): Promise<WithId<Trade>> {
  return invoke<WithId<Trade>>("update_journal", { id, input });
}

/** Trade log: filtered, sorted, paginated in Rust. */
export function queryTrades(query: TradeQuery): Promise<TradePage> {
  return invoke<TradePage>("query_trades", { query });
}

export function listTagGroups(): Promise<TagGroup[]> {
  return invoke<TagGroup[]>("list_tag_groups");
}

export function createTagGroup(name: string, color: string): Promise<number> {
  return invoke<number>("create_tag_group", { name, color });
}

export function updateTagGroup(
  id: number,
  name: string,
  color: string,
): Promise<void> {
  return invoke<void>("update_tag_group", { id, name, color });
}

/** Also removes its tags from every trade. */
export function deleteTagGroup(id: number): Promise<void> {
  return invoke<void>("delete_tag_group", { id });
}

export function createTag(
  groupId: number,
  name: string,
  color: string,
): Promise<number> {
  return invoke<number>("create_tag", { groupId, name, color });
}

export function updateTag(
  id: number,
  name: string,
  color: string,
): Promise<void> {
  return invoke<void>("update_tag", { id, name, color });
}

export function deleteTag(id: number): Promise<void> {
  return invoke<void>("delete_tag", { id });
}

export function getTradeTags(tradeId: number): Promise<number[]> {
  return invoke<number[]>("get_trade_tags", { tradeId });
}

/** Replaces the trade's tags; returns the saved tag ids. */
export function setTradeTags(
  tradeId: number,
  tagIds: number[],
): Promise<number[]> {
  return invoke<number[]>("set_trade_tags", { tradeId, tagIds });
}

/** Mirrors Rust `stats::EquityPoint`. */
export interface EquityPoint {
  time: TimestampMs;
  equity: Decimal;
  /** Net PnL of that trade alone. */
  pnl: Decimal;
  tradeId: number;
}

/** Mirrors Rust `stats::RBucket` (from inclusive, to exclusive, null = open). */
export interface RBucket {
  label: string;
  from: number | null;
  to: number | null;
  count: number;
}

/** Mirrors Rust `risk_trend::RiskPoint`: money at risk on one trade. */
export interface RiskPoint {
  tradeId: number;
  /** Open time. */
  time: TimestampMs;
  symbol: string;
  /** USD lost if the stop was hit (fees not included). */
  risk: Decimal;
  /** Average risk of the trades opened in the 30 days up to this one. */
  avg30d: Decimal;
}

/** Mirrors Rust `stats::Stats`. PnL figures use closed trades only. */
export interface Stats {
  trades: number;
  open: number;
  closed: number;
  wins: number;
  losses: number;
  breakeven: number;
  /** Percent 0–100; null without closed trades. */
  winRate: Decimal | null;
  grossPnl: Decimal;
  fees: Decimal;
  funding: Decimal;
  netPnl: Decimal;
  avgWin: Decimal | null;
  avgLoss: Decimal | null;
  largestWin: Decimal | null;
  largestLoss: Decimal | null;
  payoffRatio: Decimal | null;
  /** null when there are no losses (∞ if wins > 0). */
  profitFactor: Decimal | null;
  /** Net PnL per closed trade. */
  expectancy: Decimal | null;
  avgR: Decimal | null;
  tradesWithR: number;
  maxDrawdown: Decimal;
  maxDrawdownStart: TimestampMs | null;
  maxDrawdownEnd: TimestampMs | null;
  maxWinStreak: number;
  maxLossStreak: number;
  avgHoldMs: number | null;
  equityCurve: EquityPoint[];
  rBuckets: RBucket[];
  /** Trades with a stop, in open order (open trades too). */
  riskSeries: RiskPoint[];
  /** Every day from first to last close (quiet days included). */
  daily: DayPoint[];
  /** Results by market, side and coin. */
  breakdown: Breakdown;
}

/** Mirrors Rust `breakdown::Slice`: the closed trades of one group. */
export interface Slice {
  /** "usdm", "spot", "long", "short" or a symbol. */
  key: string;
  label: string;
  netPnl: Decimal;
  closed: number;
  wins: number;
  losses: number;
  winRate: Decimal | null;
}

/** Mirrors Rust `breakdown::Breakdown`. */
export interface Breakdown {
  /** Futures, then spot. */
  byMarket: Slice[];
  /** Long, then short. */
  bySide: Slice[];
  /** Coins with closed trades, best first. */
  bySymbol: Slice[];
}

/** Mirrors Rust `stats::DayPoint`: the account at the end of one day. */
export interface DayPoint {
  /** "YYYY-MM-DD" in the calendar's time zone. */
  date: string;
  equity: Decimal;
  pnl: Decimal;
  trades: number;
  /** Running totals up to and including this day. */
  wins: number;
  closed: number;
  /** Running win rate, percent; null before any closed trade. */
  winRate: Decimal | null;
}

export type FieldType = "text" | "number" | "select" | "checkbox";

/** Mirrors Rust `db::custom_fields::CustomField`. */
export interface CustomField {
  id: number;
  name: string;
  fieldType: FieldType;
  /** Choices of a select field. */
  options: string[];
  position: number;
  /** Trades that have a value for it. */
  usedBy: number;
}

/** Mirrors Rust `db::custom_fields::FieldValue`. */
export interface FieldValue {
  fieldId: number;
  value: string;
}

/** Mirrors Rust `custom_fields::ValueInput`. null/"" clears the value. */
export interface ValueInput {
  fieldId: number;
  value: string | null;
}

export function listCustomFields(): Promise<CustomField[]> {
  return invoke<CustomField[]>("list_custom_fields");
}

export function createCustomField(
  name: string,
  fieldType: FieldType,
  options: string[],
): Promise<number> {
  return invoke<number>("create_custom_field", { name, fieldType, options });
}

export function updateCustomField(
  id: number,
  name: string,
  options: string[],
): Promise<void> {
  return invoke<void>("update_custom_field", { id, name, options });
}

/** Also removes its values from every trade. */
export function deleteCustomField(id: number): Promise<void> {
  return invoke<void>("delete_custom_field", { id });
}

export function getCustomValues(tradeId: number): Promise<FieldValue[]> {
  return invoke<FieldValue[]>("get_custom_values", { tradeId });
}

/** Saves several values at once; one bad value saves nothing. */
export function setCustomValues(
  tradeId: number,
  values: ValueInput[],
): Promise<FieldValue[]> {
  return invoke<FieldValue[]>("set_custom_values", { tradeId, values });
}

/** What an image belongs to: a trade, or a trading-rules card. */
export type ShotKind = "trade" | "rule";

/** Mirrors Rust `db::screenshots::Screenshot`. */
export interface Screenshot {
  id: number;
  /** The trade id, or the rules card id for a rule image. */
  ownerId: number;
  fileName: string;
  caption: string;
  createdAt: TimestampMs;
}

/**
 * Sends the image as raw bytes (no base64). Owner id and caption go in
 * headers; the caption is URI-encoded because headers must be ASCII.
 */
export function addScreenshot(
  ownerId: number,
  bytes: Uint8Array,
  caption = "",
  kind: ShotKind = "trade",
): Promise<Screenshot> {
  return invoke<Screenshot>("add_screenshot", bytes, {
    headers: {
      [kind === "trade" ? "x-trade-id" : "x-rule-id"]: String(ownerId),
      "x-caption": encodeURIComponent(caption),
    },
  });
}

export function listScreenshots(
  ownerId: number,
  kind: ShotKind = "trade",
): Promise<Screenshot[]> {
  return invoke<Screenshot[]>(
    "list_screenshots",
    kind === "trade" ? { tradeId: ownerId } : { ruleId: ownerId },
  );
}

/** Raw image bytes, for a Blob URL. */
export function screenshotImage(
  id: number,
  kind: ShotKind = "trade",
): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("screenshot_image", { id, kind });
}

export function setScreenshotCaption(
  id: number,
  caption: string,
  kind: ShotKind = "trade",
): Promise<void> {
  return invoke<void>("set_screenshot_caption", { id, caption, kind });
}

export function deleteScreenshot(
  id: number,
  kind: ShotKind = "trade",
): Promise<void> {
  return invoke<void>("delete_screenshot", { id, kind });
}

/** Dashboard stats for the same filters as the trade log. */
export function getStats(query: TradeQuery): Promise<Stats> {
  return invoke<Stats>("get_stats", { query });
}

/** Mirrors Rust `dashboard_layout::LayoutItem` (grid units, 12 columns). */
export interface LayoutItem {
  /** Widget id, e.g. "equity". */
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW: number;
  minH: number;
}

/** Saved layout, or the default. */
export function getDashboardLayout(): Promise<LayoutItem[]> {
  return invoke<LayoutItem[]>("get_dashboard_layout");
}

/** Rust checks and stores it; returns what was saved. */
export function saveDashboardLayout(
  items: LayoutItem[],
): Promise<LayoutItem[]> {
  return invoke<LayoutItem[]>("save_dashboard_layout", { items });
}

export function resetDashboardLayout(): Promise<LayoutItem[]> {
  return invoke<LayoutItem[]>("reset_dashboard_layout");
}

/** Ids of the widgets turned off in Settings. */
export function getHiddenWidgets(): Promise<string[]> {
  return invoke<string[]>("get_hidden_widgets");
}

export function saveHiddenWidgets(ids: string[]): Promise<string[]> {
  return invoke<string[]>("save_hidden_widgets", { ids });
}

/** Mirrors Rust `calendar::ZoneInfo`. value: "local", "utc" or "+05:30". */
export interface ZoneInfo {
  value: string;
  label: string;
}

/** Mirrors Rust `calendar::Day`. */
export interface CalendarDay {
  /** "YYYY-MM-DD". */
  date: string;
  day: number;
  /** False for neighbour-month days filling the first/last week. */
  inMonth: boolean;
  trades: number;
  wins: number;
  losses: number;
  netPnl: Decimal;
}

/** Mirrors Rust `calendar::Week` (Monday → Sunday). */
export interface CalendarWeek {
  days: CalendarDay[];
  trades: number;
  netPnl: Decimal;
}

export interface DayRef {
  date: string;
  netPnl: Decimal;
}

/** Mirrors Rust `calendar::CalendarMonth`. Days come from close times. */
export interface CalendarMonth {
  year: number;
  /** 1–12. */
  month: number;
  zone: ZoneInfo;
  today: string;
  weeks: CalendarWeek[];
  trades: number;
  netPnl: Decimal;
  tradingDays: number;
  greenDays: number;
  redDays: number;
  bestDay: DayRef | null;
  worstDay: DayRef | null;
  /** Largest |day net|, for scaling cell colors. */
  maxAbsDay: Decimal;
  /** Sum of the winning trades' net PnL (≥ 0). */
  profit: Decimal;
  /** Sum of the losing trades' net PnL (≤ 0). */
  loss: Decimal;
  wins: number;
  losses: number;
}

export function getCalendarMonth(
  year: number,
  month: number,
): Promise<CalendarMonth> {
  return invoke<CalendarMonth>("get_calendar_month", { year, month });
}

/** Trades that closed on that day, in the saved time zone. */
export function getDayTrades(date: string): Promise<WithId<Trade>[]> {
  return invoke<WithId<Trade>[]>("get_day_trades", { date });
}

export function getTimeZone(): Promise<ZoneInfo> {
  return invoke<ZoneInfo>("get_time_zone");
}

export function setTimeZone(value: string): Promise<ZoneInfo> {
  return invoke<ZoneInfo>("set_time_zone", { value });
}

export function listTimeZones(): Promise<ZoneInfo[]> {
  return invoke<ZoneInfo[]>("list_time_zones");
}

export type GroupBy =
  "tag" | "symbol" | "weekday" | "hour" | "market" | "direction" | "playbook";

/** Mirrors Rust `reports::ReportRow` (closed trades only). */
export interface ReportRow {
  key: string;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRate: Decimal | null;
  netPnl: Decimal;
  /** Net PnL per trade. */
  avgPnl: Decimal | null;
  /** null when there are no losses (∞ if wins > 0). */
  profitFactor: Decimal | null;
  avgR: Decimal | null;
  tradesWithR: number;
}

/** Mirrors Rust `reports::Report`. */
export interface Report {
  groupBy: GroupBy;
  rows: ReportRow[];
  total: ReportRow;
  openTrades: number;
}

/** Stats per group for the same filters as the dashboard. */
export function getReport(
  query: TradeQuery,
  groupBy: GroupBy,
  tagGroup: number | null = null,
): Promise<Report> {
  return invoke<Report>("get_report", { query, groupBy, tagGroup });
}

/** Mirrors Rust `reports::ShareRow`. */
export interface ShareRow {
  key: string;
  label: string;
  trades: number;
  percent: Decimal | null;
  winRate: Decimal | null;
  netPnl: Decimal;
}

/** Mirrors Rust `reports::TagShares`. */
export interface TagShares {
  losingTrades: number;
  mistakes: ShareRow[] | null;
  closedTrades: number;
  setups: ShareRow[] | null;
  openTrades: number;
}

/** Mistakes as a share of losing trades, setups as a share of all trades. */
export function getTagShares(query: TradeQuery): Promise<TagShares> {
  return invoke<TagShares>("get_tag_shares", { query });
}

/** Mirrors Rust `db::playbooks::Rule`. */
export interface PlaybookRule {
  id: number;
  text: string;
  position: number;
}

/** Mirrors Rust `db::playbooks::Playbook`. */
export interface Playbook {
  id: number;
  name: string;
  description: string;
  rules: PlaybookRule[];
  /** Trades linked to it. */
  usedBy: number;
}

/** Mirrors Rust `playbooks::RuleInput`: id = existing rule, null = new. */
export interface RuleInput {
  id: number | null;
  text: string;
}

/** Mirrors Rust `playbooks::TradePlaybook`. */
export interface TradePlaybook {
  playbookId: number | null;
  /** Ticked rule ids. */
  checked: number[];
}

/** Mirrors Rust `playbooks::PlaybookStats` (closed trades). */
export interface PlaybookStats {
  playbookId: number;
  all: ReportRow;
  followed: ReportRow;
  broke: ReportRow;
  /** Average % of rules ticked; null without trades or rules. */
  adherence: Decimal | null;
}

export function listPlaybooks(): Promise<Playbook[]> {
  return invoke<Playbook[]>("list_playbooks");
}

export function createPlaybook(
  name: string,
  description: string,
  rules: string[],
): Promise<number> {
  return invoke<number>("create_playbook", { name, description, rules });
}

/** Saves the whole rule list in order; rules left out are deleted. */
export function updatePlaybook(
  id: number,
  name: string,
  description: string,
  rules: RuleInput[],
): Promise<void> {
  return invoke<void>("update_playbook", { id, name, description, rules });
}

/** Linked trades keep existing, without a playbook. */
export function deletePlaybook(id: number): Promise<void> {
  return invoke<void>("delete_playbook", { id });
}

export function getTradePlaybook(tradeId: number): Promise<TradePlaybook> {
  return invoke<TradePlaybook>("get_trade_playbook", { tradeId });
}

/** Playbook and ticks saved together; switching playbook clears old ticks. */
export function setTradePlaybook(
  tradeId: number,
  playbookId: number | null,
  checked: number[],
): Promise<TradePlaybook> {
  return invoke<TradePlaybook>("set_trade_playbook", {
    tradeId,
    playbookId,
    checked,
  });
}

export function playbookStats(): Promise<PlaybookStats[]> {
  return invoke<PlaybookStats[]>("playbook_stats");
}

export type ThemeMode = "system" | "light" | "dark";

/** Mirrors Rust `theme::Theme`. */
export interface Theme {
  mode: ThemeMode;
  /** "#rrggbb". */
  accent: string;
  /** Text color on accent buttons (black or white). */
  onAccent: string;
}

/** Mirrors Rust `theme::AccentPreset`. */
export interface AccentPreset {
  name: string;
  hex: string;
}

export function getTheme(): Promise<Theme> {
  return invoke<Theme>("get_theme");
}

export function setTheme(mode: ThemeMode, accent: string): Promise<Theme> {
  return invoke<Theme>("set_theme", { mode, accent });
}

export function listAccentPresets(): Promise<AccentPreset[]> {
  return invoke<AccentPreset[]>("list_accent_presets");
}

/** Mirrors Rust `vibe::Vibe`: the color mood (backgrounds and glows). */
export type Vibe =
  "plain" | "orange" | "purple" | "blue" | "green" | "pink" | "teal";

/** Mirrors Rust `vibe::VibeChoice`. */
export interface VibeChoice {
  id: Vibe;
  name: string;
  swatch: string;
}

export function getVibe(): Promise<Vibe> {
  return invoke<Vibe>("get_vibe");
}

export function setVibe(vibe: Vibe): Promise<Vibe> {
  return invoke<Vibe>("set_vibe", { vibe });
}

export function listVibes(): Promise<VibeChoice[]> {
  return invoke<VibeChoice[]>("list_vibes");
}

/** The leverage quick picks on the trade form, e.g. [4, 5, 6, 7]. */
export function getLeverageChoices(): Promise<number[]> {
  return invoke<number[]>("get_leverage_choices");
}

/** Saves the quick picks; Rust sorts them and checks 1–125, at most 8. */
export function setLeverageChoices(choices: number[]): Promise<number[]> {
  return invoke<number[]>("set_leverage_choices", { choices });
}

/** Mirrors Rust `backup::Manifest`: what a backup file holds. */
export interface BackupManifest {
  app: string;
  format: number;
  schemaVersion: number;
  createdAt: TimestampMs;
  trades: number;
  screenshots: number;
}

/** Mirrors Rust `backup::RestoreResult`. */
export interface RestoreResult {
  restored: BackupManifest;
  /** Where the data from before the restore was saved. */
  safetyBackup: string;
}

/** Writes a backup zip (database + screenshots) to `path`. */
export function backupNow(path: string): Promise<BackupManifest> {
  return invoke<BackupManifest>("backup_now", { path });
}

/** Checks a backup file and says what's in it; changes nothing. */
export function inspectBackup(path: string): Promise<BackupManifest> {
  return invoke<BackupManifest>("inspect_backup", { path });
}

/** Replaces all data with the backup's (a safety copy is made first). */
export function restoreBackup(path: string): Promise<RestoreResult> {
  return invoke<RestoreResult>("restore_backup", { path });
}

/** Mirrors Rust `milestones::Milestone`: one badge. */
export interface Milestone {
  trades: number;
  name: string;
  message: string;
  reached: boolean;
}

/** Mirrors Rust `milestones::Progress`. */
export interface MilestoneProgress {
  /** Trades logged now. */
  trades: number;
  milestones: Milestone[];
  /** Next level; null once every badge is earned. */
  next: number | null;
  /** 0–100, from the previous level to `next`. */
  percent: number;
  /** Reached but not celebrated yet, lowest first. */
  unseen: number[];
}

export function getMilestones(): Promise<MilestoneProgress> {
  return invoke<MilestoneProgress>("get_milestones");
}

/** After the celebration: every badge reached so far counts as seen. */
export function markMilestonesSeen(): Promise<MilestoneProgress> {
  return invoke<MilestoneProgress>("mark_milestones_seen");
}

/** Saves everything to backups/before-update-<time>.zip next to the database. */
export function backupBeforeUpdate(): Promise<BackupManifest> {
  return invoke<BackupManifest>("backup_before_update");
}

/** The running app's version, e.g. "1.1.0". */
export function appVersion(): Promise<string> {
  return getVersion();
}

/** Download progress while an update installs. */
export type UpdateStep =
  | { step: "backup" }
  | { step: "download"; done: number; total: number | null }
  | { step: "install" };

/** A newer version found on GitHub Releases. */
export interface AvailableUpdate {
  version: string;
  /** Backs up, downloads, checks the signature, installs and restarts. */
  install(onStep: (step: UpdateStep) => void): Promise<void>;
}

/** Asks GitHub (via the updater plugin) for a newer published version. */
export async function checkForUpdate(): Promise<AvailableUpdate | null> {
  const update = await check();
  if (!update) return null;
  return {
    version: update.version,
    async install(onStep) {
      onStep({ step: "backup" });
      await backupBeforeUpdate();
      let done = 0;
      let total: number | null = null;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength ?? null;
        } else if (event.event === "Progress") {
          done += event.data.chunkLength;
        }
        onStep(
          event.event === "Finished"
            ? { step: "install" }
            : { step: "download", done, total },
        );
      });
      await relaunch();
    },
  };
}

/** Saves the trades matching `query` as CSV; resolves to the row count. */
export function exportTradesCsv(
  query: TradeQuery,
  path: string,
): Promise<number> {
  return invoke<number>("export_trades_csv", { query, path });
}

export function listSymbols(): Promise<string[]> {
  return invoke<string[]>("list_symbols");
}

export function listTradeFills(tradeId: number): Promise<TradeFill[]> {
  return invoke<TradeFill[]>("list_trade_fills", { tradeId });
}

/** Joins an imported trade to the previous one (same coin and direction). */
export function mergeTradeWithPrevious(id: number): Promise<RegroupSummary> {
  return invoke<RegroupSummary>("merge_trade_with_previous", { id });
}

/** Starts a new trade at this fill (also undoes a merge). */
export function splitTradeAtFill(
  tradeId: number,
  fillId: number,
): Promise<RegroupSummary> {
  return invoke<RegroupSummary>("split_trade_at_fill", { tradeId, fillId });
}

/** Removes all manual merge/split rules for this trade's coin. */
export function resetGrouping(tradeId: number): Promise<RegroupSummary> {
  return invoke<RegroupSummary>("reset_grouping", { tradeId });
}

/** Parses the CSV text and shows what importing would do. Saves nothing. */
export function previewImport(
  fileName: string,
  content: string,
): Promise<ImportPreview> {
  return invoke<ImportPreview>("preview_import", { fileName, content });
}

/** Saves the file's valid rows and regroups the affected trades. */
export function confirmImport(
  fileName: string,
  content: string,
): Promise<ImportResult> {
  return invoke<ImportResult>("confirm_import", { fileName, content });
}
