import { useEffect, useMemo, useState } from "react";
import PendingShots, { type PendingShot } from "./PendingShots";
import {
  addScreenshot,
  createTrade,
  deletePlan,
  getLeverageChoices,
  savePlan,
  previewPlan,
  previewTrade,
  sizeForRisk,
  symbolChoices,
  type PlanPreview,
  type SavedPlan,
  type SizeInput,
  type SizeResult,
  type SymbolChoice,
  type Trade,
} from "../../connection/backend";
import { formatR, formatRr, pnlClass, usd } from "../../logic/format";
import {
  emptyForm,
  formFromPlan,
  hasInput,
  toPlanFields,
  toPlanInput,
  toSizeInput,
  toTradeInput,
  withSuggestedSize,
  withEntryPrice,
  type TradeFormState,
} from "../../logic/tradeForm";
import { useUnsavedChanges } from "../../logic/unsaved";
import LeveragePicker from "../shared/LeveragePicker";
import SplitSlider from "../shared/SplitSlider";

/** Wait this long after the last keystroke before asking Rust for a preview. */
const PREVIEW_DELAY_MS = 250;

type Preview = { key: string } & (
  { ok: true; trade: Trade } | { ok: false; error: string }
);

type PlanResult = { key: string } & (
  { ok: true; plan: PlanPreview } | { ok: false; error: string }
);

type SizingResult = { key: string } & (
  { ok: true; result: SizeResult } | { ok: false; error: string }
);

/** The symbol menu's "type your own" entry. */
const OTHER = "__other__";

export type FormMode = "trade" | "plan";

interface Props {
  /** A trade was saved (and the plan it came from removed). */
  onSaved: () => void;
  /** A plan was saved or used up: the saved plans list should reload. */
  onPlansChanged: () => void;
  /** Start from this saved plan ("Take trade"). */
  fromPlan?: SavedPlan | null;
  /** Leave the plan without taking it. */
  onDropPlan?: () => void;
}

export default function TradeForm({
  onSaved,
  onPlansChanged,
  fromPlan = null,
  onDropPlan,
}: Props) {
  const [mode, setMode] = useState<FormMode>("trade");
  const planMode = mode === "plan";
  const [form, setForm] = useState<TradeFormState>(() =>
    fromPlan ? formFromPlan(fromPlan) : emptyForm(),
  );
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  // Screenshots chosen before the trade exists; attached after saving.
  const [shots, setShots] = useState<PendingShot[]>([]);
  // The symbol menu for the chosen market (from Rust).
  const [choices, setChoices] = useState<SymbolChoice[]>([]);
  // True after "Other" is picked: the symbol is typed instead.
  const [typingSymbol, setTypingSymbol] = useState(false);
  // The "+ Take profit 2" / "+ Second exit" boxes, shown on demand.
  const [showTp2, setShowTp2] = useState(
    () => (fromPlan?.targetSplit ?? null) !== null,
  );
  const [showExit2, setShowExit2] = useState(false);
  const [plan, setPlan] = useState<PlanResult | null>(null);
  // Leverage quick picks from Settings → Trading.
  const [levChoices, setLevChoices] = useState<number[]>([]);
  useEffect(() => {
    getLeverageChoices().then(setLevChoices, () => setLevChoices([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    symbolChoices(form.market).then(
      (list) => !cancelled && setChoices(list),
      () => !cancelled && setChoices([]),
    );
    return () => {
      cancelled = true;
    };
  }, [form.market]);

  // Max loss → a suggested position size from Rust. It is only a
  // suggestion (shown in the size box as a placeholder): it is used while
  // the box is empty, and any size you type wins.
  const sizeInput = useMemo(() => toSizeInput(form), [form]);
  const sizeKey = sizeInput ? JSON.stringify(sizeInput) : null;
  const [sizing, setSizing] = useState<SizingResult | null>(null);
  useEffect(() => {
    if (!sizeKey) return;
    const input = JSON.parse(sizeKey) as SizeInput;
    let cancelled = false;
    const timer = setTimeout(() => {
      sizeForRisk(input).then(
        (r) => !cancelled && setSizing({ key: sizeKey, ok: true, result: r }),
        (err) =>
          !cancelled &&
          setSizing({ key: sizeKey, ok: false, error: String(err) }),
      );
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sizeKey]);
  const currentSizing = sizing && sizing.key === sizeKey ? sizing : null;
  const suggestedSize = currentSizing?.ok
    ? currentSizing.result.positionSize
    : null;
  const usingSuggestion =
    suggestedSize !== null && form.positionSize.trim() === "";
  // The form as it will be saved: the typed size, or the suggestion.
  const effective = useMemo(
    () => withSuggestedSize(form, suggestedSize),
    [form, suggestedSize],
  );

  const parsed = useMemo(() => toTradeInput(effective), [effective]);
  useUnsavedChanges(hasInput(form) || shots.length > 0);
  // Identifies the exact input a preview was computed for, so a slow reply
  // for old values is never shown next to newer values.
  const inputKey = parsed.ok ? JSON.stringify(parsed.input) : null;

  useEffect(() => {
    if (!parsed.ok) return;
    const key = JSON.stringify(parsed.input);
    let cancelled = false;
    const timer = setTimeout(() => {
      previewTrade(parsed.input).then(
        (trade) => !cancelled && setPreview({ key, ok: true, trade }),
        (err) =>
          !cancelled && setPreview({ key, ok: false, error: String(err) }),
      );
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [parsed]);

  // R:R and profit/loss at target/stop, as soon as the risk plan has them.
  const planInput = useMemo(() => toPlanInput(effective), [effective]);
  const planKey = planInput ? JSON.stringify(planInput) : null;
  useEffect(() => {
    if (!planInput) return;
    const key = JSON.stringify(planInput);
    let cancelled = false;
    const timer = setTimeout(() => {
      previewPlan(planInput).then(
        (p) => !cancelled && setPlan({ key, ok: true, plan: p }),
        (err) => !cancelled && setPlan({ key, ok: false, error: String(err) }),
      );
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [planInput]);
  const currentPlan = plan && plan.key === planKey ? plan : null;

  const sizeFromRisk = form.maxLoss.trim() !== "";

  const current = preview && preview.key === inputKey ? preview : null;
  // A symbol not in the menu (e.g. a spot pair after switching to futures)
  // is shown in the typed box so it's never hidden.
  const inMenu = choices.some((c) => c.symbol === form.symbol);
  const showSymbolBox = typingSymbol || (form.symbol !== "" && !inMenu);
  const autoFee = current?.ok
    ? current.trade.fees
    : currentPlan?.ok
      ? currentPlan.plan.fees
      : null;
  const planFields = useMemo(() => toPlanFields(form), [form]);
  const canSave = planMode
    ? planFields.ok && currentPlan?.ok !== false && !saving
    : parsed.ok && current?.ok === true && !saving;

  function set<K extends keyof TradeFormState>(
    key: K,
    value: TradeFormState[K],
  ) {
    change((f) => ({ ...f, [key]: value }));
  }

  function change(next: (f: TradeFormState) => TradeFormState) {
    setForm(next);
    setSavedMsg(null);
    setSaveError(null);
  }

  /** Clears the boxes, keeping the choices people repeat. */
  function resetForm() {
    setTypingSymbol(false);
    setShowTp2(false);
    setShowExit2(false);
    setForm({
      ...emptyForm(),
      market: form.market,
      direction: form.direction,
    });
  }

  async function savePlanNow() {
    if (!planFields.ok) return;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await savePlan(planFields.plan);
      resetForm();
      setSavedMsg(`Saved plan for ${saved.symbol}. It's in Saved plans below.`);
      onPlansChanged();
    } catch (err) {
      setSaveError(String(err));
    } finally {
      setSaving(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (planMode) return savePlanNow();
    if (!parsed.ok) return;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await createTrade(parsed.input);
      // Then attach the screenshots, one by one. A failed image doesn't undo
      // the trade; the message says which ones to add again.
      let added = 0;
      const failed: string[] = [];
      for (const shot of shots) {
        try {
          const bytes = new Uint8Array(await shot.file.arrayBuffer());
          await addScreenshot(saved.id, bytes);
          added += 1;
        } catch (err) {
          failed.push(`${shot.file.name || "pasted image"} (${String(err)})`);
        }
      }
      shots.forEach((s) => URL.revokeObjectURL(s.url));
      setShots([]);
      resetForm();
      // The plan is now a trade: it leaves the saved plans.
      let planNote = "";
      if (fromPlan) {
        try {
          await deletePlan(fromPlan.id);
          planNote = " from your plan";
        } catch {
          planNote = " (the plan is still in Saved plans; delete it there)";
        }
        onPlansChanged();
      }
      const withShots =
        added > 0 ? ` with ${added} screenshot${added === 1 ? "" : "s"}` : "";
      setSavedMsg(
        `Saved trade #${saved.id} (${saved.symbol})${withShots}${planNote}`,
      );
      if (failed.length > 0) {
        setSaveError(
          `Trade saved, but these images weren't added (open the trade to add them again): ${failed.join("; ")}`,
        );
      }
      onSaved();
    } catch (err) {
      setSaveError(String(err));
    } finally {
      setSaving(false);
    }
  }

  const futures = form.market === "usdm";

  return (
    <>
      <div className="mode-switch" role="group" aria-label="Form mode">
        {(
          [
            ["trade", "Open trade", "Log a trade you took"],
            ["plan", "Plan", "Plan a trade before entering it"],
          ] as const
        ).map(([m, label, tip]) => (
          <button
            key={m}
            type="button"
            title={tip}
            className={mode === m ? "active" : ""}
            aria-pressed={mode === m}
            disabled={m === "plan" && fromPlan !== null}
            onClick={() => {
              setMode(m);
              // A plan has one entry: the planned entry follows it.
              if (m === "plan") {
                setForm((f) => ({ ...f, plannedEntry: f.avgEntry }));
              }
              setSavedMsg(null);
              setSaveError(null);
            }}
          >
            {label}
          </button>
        ))}
        <span className="hint">
          {planMode
            ? "Write the plan now; take it as a trade later, or delete it."
            : fromPlan
              ? `From your ${fromPlan.symbol} plan. Saving the trade removes the plan.`
              : "Log a trade you took."}
        </span>
        {fromPlan && onDropPlan && (
          <button type="button" className="link" onClick={onDropPlan}>
            Start empty instead
          </button>
        )}
      </div>
      <form
        className={`trade-form${planMode ? " plan-mode" : ""}`}
        onSubmit={save}
      >
        <div className="fields">
          <fieldset>
            <legend>{planMode ? "Plan" : "Trade"}</legend>
            <div className="row">
              <label>
                Market
                <select
                  value={form.market}
                  onChange={(e) =>
                    set("market", e.target.value as TradeFormState["market"])
                  }
                >
                  <option value="usdm">USDT-M futures</option>
                  <option value="spot">Spot</option>
                </select>
              </label>
              <label>
                Symbol
                <select
                  value={showSymbolBox ? OTHER : form.symbol}
                  onChange={(e) => {
                    const v = e.target.value;
                    setTypingSymbol(v === OTHER);
                    set("symbol", v === OTHER ? "" : v);
                  }}
                >
                  <option value="" disabled>
                    Choose a pair…
                  </option>
                  {choices.map((c) => (
                    <option key={c.symbol} value={c.symbol}>
                      {c.quote ? `${c.base} / ${c.quote}` : c.symbol}
                    </option>
                  ))}
                  <option value={OTHER}>Other (type it)…</option>
                </select>
                {showSymbolBox && (
                  <input
                    aria-label="Symbol (typed)"
                    value={form.symbol}
                    onChange={(e) => set("symbol", e.target.value)}
                    placeholder="e.g. WIFUSDT"
                    autoFocus
                  />
                )}
              </label>
              <label>
                Exchange
                <input
                  value="Binance"
                  readOnly
                  className="locked"
                  tabIndex={-1}
                />
              </label>
            </div>
            <div className="direction" role="group" aria-label="Direction">
              {(["long", "short"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={form.direction === d ? `active ${d}` : ""}
                  aria-pressed={form.direction === d}
                  onClick={() => set("direction", d)}
                >
                  {d === "long" ? "Long" : "Short"}
                </button>
              ))}
            </div>
            <div className="row">
              <label>
                Position size (USDT)
                <input
                  inputMode="decimal"
                  value={form.positionSize}
                  onChange={(e) => set("positionSize", e.target.value)}
                  className={usingSuggestion ? "suggested" : undefined}
                  title={
                    suggestedSize !== null
                      ? "Suggested from Max loss. Leave it empty to use it, or type your own size."
                      : undefined
                  }
                  placeholder={
                    suggestedSize !== null
                      ? `${suggestedSize} (from max loss)`
                      : "e.g. 500"
                  }
                />
              </label>
              {futures && (
                <div className="field">
                  <span className="field-label">Leverage</span>
                  <LeveragePicker
                    value={form.leverage}
                    onChange={(v) => set("leverage", v)}
                    choices={levChoices}
                  />
                </div>
              )}
              <label>
                Fees (0.1%)
                <input
                  readOnly
                  className="locked"
                  tabIndex={-1}
                  value={
                    autoFee === null
                      ? ""
                      : usd(autoFee, { sign: false, round: true })
                  }
                  placeholder="worked out from position size"
                />
              </label>
            </div>
            <div className="row">
              {!planMode && (
                <label>
                  Date
                  <input
                    type="datetime-local"
                    value={form.openTime}
                    onChange={(e) => set("openTime", e.target.value)}
                  />
                </label>
              )}
              <label>
                Entry price
                <input
                  inputMode="decimal"
                  value={form.avgEntry}
                  onChange={(e) => {
                    const v = e.target.value;
                    change((f) => withEntryPrice(f, v));
                  }}
                />
              </label>
              {!planMode && (
                <label>
                  Exit price
                  <input
                    inputMode="decimal"
                    value={form.avgExit}
                    onChange={(e) => set("avgExit", e.target.value)}
                    placeholder="empty = still open"
                  />
                </label>
              )}
            </div>
            {planMode ? null : showExit2 ? (
              <div className="row split-row">
                <SplitSlider
                  label="Sold at exit 1"
                  first="Exit 1"
                  second="Exit 2"
                  value={form.exit1Percent}
                  onChange={(v) => set("exit1Percent", v)}
                />
                <label>
                  Exit 2 price (the rest)
                  <input
                    inputMode="decimal"
                    value={form.exit2}
                    onChange={(e) => set("exit2", e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="link split-remove"
                  onClick={() => {
                    setShowExit2(false);
                    change((f) => ({ ...f, exit2: "", exit1Percent: "50" }));
                  }}
                >
                  Remove exit 2
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="link split-add"
                onClick={() => setShowExit2(true)}
              >
                + Second exit (sold in two parts)
              </button>
            )}
            {!planMode && (
              <ExitResult
                hasExit={form.avgExit.trim() !== ""}
                preview={current}
              />
            )}

            <h3 className="form-subhead">Risk plan</h3>
            <div className="row">
              <label>
                Max loss (USDT)
                <input
                  inputMode="decimal"
                  value={form.maxLoss}
                  onChange={(e) => set("maxLoss", e.target.value)}
                  placeholder="optional, e.g. 1.5"
                />
              </label>
              <label>
                Loss at stop (incl. 0.1% fee)
                <input
                  readOnly
                  className="locked"
                  tabIndex={-1}
                  value={
                    currentSizing?.ok
                      ? `${currentSizing.result.lossPercent}%`
                      : ""
                  }
                  placeholder="needs entry and stop loss"
                />
              </label>
            </div>
            {sizeFromRisk && (
              <p
                className={`plan-summary ${
                  currentSizing && !currentSizing.ok ? "status error" : "hint"
                }`}
              >
                {currentSizing && !currentSizing.ok
                  ? currentSizing.error
                  : currentSizing?.ok
                    ? usingSuggestion
                      ? `Suggested position size ${usd(currentSizing.result.positionSize, { sign: false })}: hitting the stop loses at most ${usd(form.maxLoss.trim(), { sign: false })} including the fee. It's used while the size box is empty; type your own size to change it.`
                      : `Suggested position size ${usd(currentSizing.result.positionSize, { sign: false })} for a ${usd(form.maxLoss.trim(), { sign: false })} max loss. You're using your own size; clear the size box to use the suggestion.`
                    : "Add the entry price and stop loss to work out the position size."}
              </p>
            )}
            <div className="row">
              {!planMode && (
                <label>
                  Planned entry
                  <input
                    inputMode="decimal"
                    value={form.plannedEntry}
                    onChange={(e) => set("plannedEntry", e.target.value)}
                    placeholder="fills from entry price"
                  />
                </label>
              )}
              <label>
                Stop loss
                <input
                  inputMode="decimal"
                  value={form.stopLoss}
                  onChange={(e) => set("stopLoss", e.target.value)}
                />
              </label>
              <label>
                Take profit
                <input
                  inputMode="decimal"
                  value={form.takeProfit}
                  onChange={(e) => set("takeProfit", e.target.value)}
                />
              </label>
            </div>
            {showTp2 ? (
              <div className="row split-row">
                <SplitSlider
                  label="Sold at take profit 1"
                  first="TP1"
                  second="TP2"
                  value={form.tp1Percent}
                  onChange={(v) => set("tp1Percent", v)}
                />
                <label>
                  Take profit 2 (the rest)
                  <input
                    inputMode="decimal"
                    value={form.takeProfit2}
                    onChange={(e) => set("takeProfit2", e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="link split-remove"
                  onClick={() => {
                    setShowTp2(false);
                    change((f) => ({
                      ...f,
                      takeProfit2: "",
                      tp1Percent: "50",
                    }));
                  }}
                >
                  Remove take profit 2
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="link split-add"
                onClick={() => setShowTp2(true)}
              >
                + Take profit 2 (sell part at each target)
              </button>
            )}
            <PlanSummary
              hasPlan={planInput !== null}
              result={currentPlan}
              twoTargets={form.takeProfit2.trim() !== ""}
            />
          </fieldset>

          {!planMode && (
            <fieldset>
              <legend>Screenshots</legend>
              <PendingShots
                shots={shots}
                onChange={(next) => {
                  setShots(next);
                  setSavedMsg(null);
                }}
                disabled={saving}
              />
            </fieldset>
          )}

          <label className="notes">
            Notes
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </label>
        </div>

        <aside className="preview" aria-live="polite">
          <h2>{planMode ? "Plan" : "Preview"}</h2>
          {planMode ? (
            <PlanAside
              fields={planFields}
              size={effective.positionSize}
              result={currentPlan}
            />
          ) : !parsed.ok ? (
            <p className={parsed.incomplete ? "hint" : "status error"}>
              {parsed.error}
            </p>
          ) : !current ? (
            <p className="hint">Calculating…</p>
          ) : !current.ok ? (
            <p className="status error">{current.error}</p>
          ) : (
            <dl>
              <dt>Status</dt>
              <dd>{current.trade.status === "open" ? "Open" : "Closed"}</dd>
              <dt>Quantity</dt>
              <dd>{current.trade.qty}</dd>
              <dt>Fees</dt>
              <dd>{usd(current.trade.fees, { sign: false, round: true })}</dd>
              <dt>Planned R:R</dt>
              <dd>{formatRr(current.trade.plannedRr)}</dd>
              <dt>R-multiple</dt>
              <dd className={pnlClass(current.trade.rMultiple)}>
                {formatR(current.trade.rMultiple)}
              </dd>
              <dt>Gross PnL</dt>
              <dd className={pnlClass(current.trade.grossPnl)}>
                {usd(current.trade.grossPnl, { round: true })}
              </dd>
              <dt>Net PnL</dt>
              <dd className={pnlClass(current.trade.netPnl)}>
                {usd(current.trade.netPnl, { round: true })}
              </dd>
            </dl>
          )}

          <button type="submit" className="primary" disabled={!canSave}>
            {saving ? "Saving…" : planMode ? "Save plan" : "Save trade"}
          </button>
          {saveError && <p className="status error">{saveError}</p>}
          {savedMsg && <p className="status ok">{savedMsg}</p>}
        </aside>
      </form>
    </>
  );
}

/** Plan mode's side box: what's missing, or the plan's main numbers. */
function PlanAside({
  fields,
  size,
  result,
}: {
  fields: ReturnType<typeof toPlanFields>;
  size: string;
  result: PlanResult | null;
}) {
  if (!fields.ok) {
    return (
      <p className={fields.incomplete ? "hint" : "status error"}>
        {fields.error}
      </p>
    );
  }
  if (result && !result.ok) {
    return <p className="status error">{result.error}</p>;
  }
  const p = result?.plan;
  return (
    <dl>
      <dt>Position size</dt>
      <dd>{size.trim() === "" ? "—" : usd(size, { sign: false })}</dd>
      <dt>R:R</dt>
      <dd>{p ? formatRr(p.plannedRr) : "…"}</dd>
      <dt>Loss at stop</dt>
      <dd className={pnlClass(p?.lossAtStop ?? null)}>
        {p?.lossAtStop ? usd(p.lossAtStop, { round: true }) : "—"}
      </dd>
      <dt>Profit at target</dt>
      <dd className={pnlClass(p?.profitAtTarget ?? null)}>
        {p?.profitAtTarget ? usd(p.profitAtTarget, { round: true }) : "—"}
      </dd>
    </dl>
  );
}

/** The risk plan's numbers: R:R, and what you would make or lose at the
 *  take profit and the stop loss (after the 0.1% fee). Worked out in Rust. */
function PlanSummary({
  hasPlan,
  result,
  twoTargets,
}: {
  twoTargets: boolean;
  hasPlan: boolean;
  result: PlanResult | null;
}) {
  if (!hasPlan) {
    return (
      <p className="hint plan-summary">
        Add a stop loss and take profit to see the R:R and your profit or loss.
      </p>
    );
  }
  if (!result) return <p className="hint plan-summary">Calculating…</p>;
  if (!result.ok) {
    return <p className="status error plan-summary">{result.error}</p>;
  }
  const p = result.plan;
  return (
    <div className="plan-summary">
      <dl>
        <div>
          <dt>R:R</dt>
          <dd>{formatRr(p.plannedRr)}</dd>
        </div>
        {/* Same order as the boxes above: under Stop loss, under Take profit. */}
        <div>
          <dt>Loss at stop loss</dt>
          <dd className={pnlClass(p.lossAtStop)}>
            {p.lossAtStop === null ? "—" : usd(p.lossAtStop, { round: true })}
          </dd>
        </div>
        <div>
          <dt>
            {twoTargets
              ? "Profit at both take profits"
              : "Profit at take profit"}
          </dt>
          <dd className={pnlClass(p.profitAtTarget)}>
            {p.profitAtTarget === null
              ? "—"
              : usd(p.profitAtTarget, { round: true })}
          </dd>
        </div>
      </dl>
      {p.fees === null && (
        <p className="hint">Add a position size to see profit and loss in $.</p>
      )}
    </div>
  );
}

/** The actual result once an exit price is typed: profit or loss after the
 *  fee, and the R-multiple. Comes from the same Rust preview as Save. */
function ExitResult({
  hasExit,
  preview,
}: {
  hasExit: boolean;
  preview: Preview | null;
}) {
  if (!hasExit) return null;
  if (!preview?.ok) {
    return (
      <p className="hint plan-summary">
        {preview && !preview.ok
          ? preview.error
          : "Choose a pair and fill in position size and entry price to see the result."}
      </p>
    );
  }
  const t = preview.trade;
  return (
    <div className="plan-summary">
      <dl className="exit-result">
        <div>
          <dt>Profit / loss at exit</dt>
          <dd className={pnlClass(t.netPnl)}>
            {usd(t.netPnl, { round: true })}
          </dd>
        </div>
        <div>
          <dt>R-multiple</dt>
          <dd className={pnlClass(t.rMultiple)}>{formatR(t.rMultiple)}</dd>
        </div>
      </dl>
    </div>
  );
}
