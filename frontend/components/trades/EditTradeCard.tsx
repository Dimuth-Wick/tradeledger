import { useEffect, useMemo, useState } from "react";
import {
  editForm,
  editTrade,
  previewEdit,
  type EditInput,
  type Trade,
  type WithId,
} from "../../connection/backend";
import {
  editDirty,
  editFormFrom,
  toEditInput,
  type EditFormState,
} from "../../logic/editTrade";
import { formatR, pnlClass, usd } from "../../logic/format";
import { useUnsavedChanges } from "../../logic/unsaved";

const PREVIEW_DELAY_MS = 250;

/** "Edit trade details" for a saved manual trade: market, symbol, side,
 *  date, position size, entry price and leverage. Opens on demand. */
export default function EditTradeCard({
  trade,
  onSaved,
  startOpen = false,
}: {
  trade: WithId<Trade>;
  onSaved: (t: WithId<Trade>) => void;
  /** Open the box right away (the trade log's Edit button). */
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<EditInput | null>(null);
  const [form, setForm] = useState<EditFormState | null>(null);
  const [preview, setPreview] = useState<{
    key: string;
    trade?: Trade;
    error?: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  // Starting values come from Rust (it works out the size from the trade).
  function start() {
    setMessage(null);
    editForm(trade.id).then(
      (d) => {
        setSaved(d);
        setForm(editFormFrom(d));
        setOpen(true);
      },
      (err) => setMessage({ ok: false, text: String(err) }),
    );
  }

  // Opened from the trade log's Edit button: load and open right away.
  useEffect(() => {
    if (!startOpen) return;
    let cancelled = false;
    editForm(trade.id).then(
      (d) => {
        if (cancelled) return;
        setSaved(d);
        setForm(editFormFrom(d));
        setOpen(true);
      },
      (err) => !cancelled && setMessage({ ok: false, text: String(err) }),
    );
    return () => {
      cancelled = true;
    };
    // Only when the page opens, not after each save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parsed = useMemo(() => (form ? toEditInput(form) : null), [form]);
  const dirty = form !== null && saved !== null && editDirty(form, saved);
  useUnsavedChanges(open && dirty);
  const key = parsed?.ok ? JSON.stringify(parsed.input) : null;

  useEffect(() => {
    if (!key || !dirty) return;
    const input = JSON.parse(key) as EditInput;
    let cancelled = false;
    const timer = setTimeout(() => {
      previewEdit(trade.id, input).then(
        (p) => !cancelled && setPreview({ key, trade: p }),
        (err) => !cancelled && setPreview({ key, error: String(err) }),
      );
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, dirty, trade.id]);

  const current = dirty && preview?.key === key ? preview : null;
  const error = parsed && !parsed.ok ? parsed.error : (current?.error ?? null);
  const canSave = dirty && !saving && parsed?.ok === true && !current?.error;

  function set<K extends keyof EditFormState>(k: K, v: EditFormState[K]) {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    setMessage(null);
  }

  async function save() {
    if (!parsed?.ok) return;
    setSaving(true);
    try {
      const t = await editTrade(trade.id, parsed.input);
      onSaved(t);
      setOpen(false);
      setForm(null);
      setPreview(null);
      setMessage({ ok: true, text: "Trade details saved" });
    } catch (err) {
      setMessage({ ok: false, text: String(err) });
    } finally {
      setSaving(false);
    }
  }

  if (!open || !form) {
    return (
      <div className="edit-trade-closed">
        <button type="button" onClick={start}>
          Edit trade details
        </button>
        {message && (
          <span className={`status ${message.ok ? "ok" : "error"}`}>
            {message.text}
          </span>
        )}
      </div>
    );
  }

  const futures = form.market === "usdm";
  return (
    <section className="card edit-trade">
      <h2>Edit trade details</h2>
      <p className="hint">
        Fix the market, pair, side, date, size or entry. The exit, plan, notes
        and tags stay; profit, the 0.1% fee and R are worked out again.
      </p>
      <div className="row">
        <label>
          Market
          <select
            value={form.market}
            onChange={(e) =>
              set("market", e.target.value as EditFormState["market"])
            }
          >
            <option value="usdm">USDT-M futures</option>
            <option value="spot">Spot</option>
          </select>
        </label>
        <label>
          Symbol
          <input
            value={form.symbol}
            onChange={(e) => set("symbol", e.target.value)}
            placeholder="e.g. BTCUSDT"
          />
        </label>
        <label>
          Date
          <input
            type="datetime-local"
            value={form.openTime}
            onChange={(e) => set("openTime", e.target.value)}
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
          />
        </label>
        <label>
          Entry price
          <input
            inputMode="decimal"
            value={form.avgEntry}
            onChange={(e) => set("avgEntry", e.target.value)}
          />
        </label>
        {futures && (
          <label>
            Leverage
            <input
              inputMode="numeric"
              value={form.leverage}
              onChange={(e) => set("leverage", e.target.value)}
              placeholder="10"
            />
          </label>
        )}
      </div>

      {current?.trade && (
        <div className="plan-summary">
          <dl>
            <div>
              <dt>Fees (0.1%)</dt>
              <dd>{usd(current.trade.fees, { sign: false, round: true })}</dd>
            </div>
            <div>
              <dt>
                {current.trade.status === "closed" ? "Net PnL" : "Net now"}
              </dt>
              <dd className={pnlClass(current.trade.netPnl)}>
                {usd(current.trade.netPnl, { round: true })}
              </dd>
            </div>
            <div>
              <dt>R-multiple</dt>
              <dd className={pnlClass(current.trade.rMultiple)}>
                {formatR(current.trade.rMultiple)}
              </dd>
            </div>
          </dl>
        </div>
      )}
      {error && <p className="status error">{error}</p>}

      <div className="actions">
        {message && (
          <span className={`status ${message.ok ? "ok" : "error"}`}>
            {message.text}
          </span>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setOpen(false);
            setForm(null);
            setPreview(null);
            setMessage(null);
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={!canSave}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </section>
  );
}
