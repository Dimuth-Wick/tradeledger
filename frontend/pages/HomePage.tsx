import { useEffect, useState } from "react";
import PlanList from "../components/trades/PlanList";
import TradeForm from "../components/trades/TradeForm";
import TradeLog from "../components/trades/TradeLog";
import TradeDetail from "./TradeDetail";
import {
  dbInfo,
  deletePlan,
  deleteTrade,
  listPlans,
  mergeTradeWithPrevious,
  resetGrouping,
  splitTradeAtFill,
  type DbInfo,
  type RegroupSummary,
  type SavedPlan,
} from "../connection/backend";
import { regroupSummary } from "../logic/importText";
import { notifyTradesChanged } from "../logic/milestones";
import { useGuard } from "../logic/unsaved";

export default function HomePage({
  initialOpenId = null,
}: {
  /** Show this trade first (opened from another tab). */
  initialOpenId?: number | null;
}) {
  // Bumping this tells the trade log to fetch again (after save/merge/...).
  const [version, setVersion] = useState(0);
  const refresh = () => {
    setVersion((v) => v + 1);
    notifyTradesChanged(); // a new trade may unlock a milestone badge
  };
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [db, setDb] = useState<DbInfo | null>(null);
  // Trade shown on the detail page; null = form + log.
  const [openId, setOpenId] = useState<number | null>(initialOpenId);
  // Opened with the row's Edit button: the edit box starts open.
  const [editFirst, setEditFirst] = useState(false);
  const guard = useGuard();
  const [plans, setPlans] = useState<SavedPlan[]>([]);
  // The plan being taken as a trade (fills the form).
  const [fromPlan, setFromPlan] = useState<SavedPlan | null>(null);
  // A new key empties the form (after taking or dropping a plan).
  const [formKey, setFormKey] = useState(0);
  const loadPlans = () =>
    listPlans().then(setPlans, (err) => setError(String(err)));
  useEffect(() => {
    loadPlans();
  }, []);

  function takePlan(plan: SavedPlan) {
    guard(() => {
      setFromPlan(plan);
      setFormKey((k) => k + 1);
      document
        .getElementById("new-trade")
        ?.scrollIntoView({ behavior: "smooth" });
    });
  }

  async function removePlan(id: number) {
    setError(null);
    try {
      await deletePlan(id);
      if (fromPlan?.id === id) {
        setFromPlan(null);
        setFormKey((k) => k + 1);
      }
      loadPlans();
    } catch (err) {
      setError(String(err));
    }
  }

  useEffect(() => {
    dbInfo()
      .then(setDb)
      .catch((err) => setError(String(err)));
  }, []);

  /** Runs a grouping action, then shows what changed and refreshes the log. */
  async function regroupAction(
    label: string,
    run: () => Promise<RegroupSummary>,
  ) {
    setError(null);
    setNotice(null);
    try {
      setNotice(`${label}: ${regroupSummary(await run())}`);
      refresh();
    } catch (err) {
      setError(String(err));
    }
  }

  async function remove(id: number) {
    setError(null);
    try {
      await deleteTrade(id);
      refresh();
    } catch (err) {
      setError(String(err));
    }
  }

  if (openId !== null) {
    return (
      <TradeDetail
        tradeId={openId}
        editFirst={editFirst}
        onBack={() =>
          guard(() => {
            setOpenId(null);
            refresh(); // journal edits change R values shown in the log
          })
        }
      />
    );
  }

  return (
    <main className="page">
      <header>
        <h1>Trades</h1>
      </header>

      <section id="new-trade">
        <h2>New trade</h2>
        <TradeForm
          key={formKey}
          fromPlan={fromPlan}
          onSaved={() => {
            if (fromPlan) setFromPlan(null);
            refresh();
          }}
          onPlansChanged={loadPlans}
          onDropPlan={() =>
            guard(() => {
              setFromPlan(null);
              setFormKey((k) => k + 1);
            })
          }
        />
      </section>

      {plans.length > 0 && (
        <section>
          <h2>Saved plans</h2>
          <PlanList plans={plans} onTake={takePlan} onDelete={removePlan} />
        </section>
      )}

      <section>
        <h2>Trade log</h2>
        {error && <p className="status error">{error}</p>}
        {notice && <p className="status ok">{notice}</p>}
        <TradeLog
          version={version}
          // Opening a trade leaves the half-filled New trade form behind.
          onOpen={(id) =>
            guard(() => {
              setEditFirst(false);
              setOpenId(id);
            })
          }
          onEdit={(id) =>
            guard(() => {
              setEditFirst(true);
              setOpenId(id);
            })
          }
          onDelete={remove}
          onMerge={(id) =>
            regroupAction("Merged", () => mergeTradeWithPrevious(id))
          }
          onSplit={(tradeId, fillId) =>
            regroupAction("Split", () => splitTradeAtFill(tradeId, fillId))
          }
          onReset={(tradeId) =>
            regroupAction("Grouping reset", () => resetGrouping(tradeId))
          }
        />
      </section>

      {db && (
        <footer className="db-info">
          Database: {db.path} (schema v{db.schemaVersion})
        </footer>
      )}
    </main>
  );
}
