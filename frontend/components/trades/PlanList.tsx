import { useState } from "react";
import type { SavedPlan } from "../../connection/backend";
import { formatRr, pnlClass, usd } from "../../logic/format";

/** Saved trade plans: take one as a trade, or delete it. */
export default function PlanList({
  plans,
  onTake,
  onDelete,
}: {
  plans: SavedPlan[];
  onTake: (plan: SavedPlan) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="plan-grid">
      {plans.map((p) => (
        <PlanCard
          key={p.id}
          plan={p}
          onTake={() => onTake(p)}
          onDelete={() => onDelete(p.id)}
        />
      ))}
    </div>
  );
}

function PlanCard({
  plan: p,
  onTake,
  onDelete,
}: {
  plan: SavedPlan;
  onTake: () => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const n = p.numbers;
  const tp = p.targetSplit
    ? `${p.takeProfit} (${p.targetSplit.firstPercent}%) / ${p.targetSplit.second}`
    : p.takeProfit;
  return (
    <article className={`card plan-card plan-${p.direction}`}>
      <header>
        <h3>{p.symbol}</h3>
        <span className={`side-badge side-${p.direction}`}>
          {p.direction === "long" ? "Long" : "Short"}
        </span>
        <span className="hint">
          {p.market === "usdm"
            ? `Futures${p.leverage ? ` ${p.leverage}x` : ""}`
            : "Spot"}
        </span>
        <span className="spacer" />
        <span className="hint">{new Date(p.createdAt).toLocaleString()}</span>
      </header>
      <dl className="plan-levels">
        <div>
          <dt>Entry</dt>
          <dd>{p.entry}</dd>
        </div>
        <div>
          <dt>Stop loss</dt>
          <dd>{p.stopLoss ?? "—"}</dd>
        </div>
        <div>
          <dt>Take profit</dt>
          <dd>{tp ?? "—"}</dd>
        </div>
      </dl>
      <dl className="plan-numbers">
        <div>
          <dt>Size</dt>
          <dd>{p.size === null ? "—" : usd(p.size, { sign: false })}</dd>
        </div>
        <div>
          <dt>Max loss</dt>
          <dd>{p.maxLoss === null ? "—" : usd(p.maxLoss, { sign: false })}</dd>
        </div>
        <div>
          <dt>R:R</dt>
          <dd>{formatRr(n.plannedRr)}</dd>
        </div>
        <div>
          <dt>At stop</dt>
          <dd className={pnlClass(n.lossAtStop)}>
            {n.lossAtStop === null ? "—" : usd(n.lossAtStop, { round: true })}
          </dd>
        </div>
        <div>
          <dt>At target</dt>
          <dd className={pnlClass(n.profitAtTarget)}>
            {n.profitAtTarget === null
              ? "—"
              : usd(n.profitAtTarget, { round: true })}
          </dd>
        </div>
      </dl>
      {p.notes.trim() !== "" && <p className="plan-notes">{p.notes}</p>}
      <div className="actions">
        {!confirming && (
          <button type="button" className="primary" onClick={onTake}>
            Take trade
          </button>
        )}
        {confirming ? (
          <span className="confirm-inline">
            Delete this plan?
            <button type="button" className="danger" onClick={onDelete}>
              Delete
            </button>
            <button type="button" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="link danger-link"
            onClick={() => setConfirming(true)}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}
