import { useCallback, useEffect, useState } from "react";
import MarkdownEditor from "../components/shared/MarkdownEditor";
import Notes from "../components/trades/Notes";
import Screenshots from "../components/trades/Screenshots";
import {
  createPlaybook,
  deletePlaybook,
  listPlaybooks,
  playbookStats,
  updatePlaybook,
  type Playbook,
  type PlaybookStats,
} from "../connection/backend";
import { formatR, pnlClass, usd } from "../logic/format";
import { draftOf, rulesDirty, type RulesDraft } from "../logic/playbooks";
import { useUnsavedChanges } from "../logic/unsaved";

const STARTER = `## Entry
-

## Exit
-

## Risk
- `;

/** Your trading rules: one card per setup, with notes and images. */
export default function PlaybooksPage() {
  const [cards, setCards] = useState<Playbook[] | null>(null);
  const [stats, setStats] = useState<PlaybookStats[]>([]);
  const [error, setError] = useState<string | null>(null);
  // null = list only; "new" or a card id = that editor is open.
  const [editing, setEditing] = useState<"new" | number | null>(null);

  const reload = useCallback(() => {
    listPlaybooks().then(setCards, (err) => setError(String(err)));
    playbookStats().then(setStats, () => setStats([]));
  }, []);
  useEffect(reload, [reload]);

  async function save(p: Playbook | null, d: RulesDraft) {
    setError(null);
    try {
      if (p) {
        await updatePlaybook(p.id, d.name, d.note, []);
        setEditing(null);
      } else {
        // Stay in the editor so images can be added straight away.
        const id = await createPlaybook(d.name, d.note, []);
        setEditing(id);
      }
      reload();
    } catch (err) {
      setError(String(err));
    }
  }

  async function remove(id: number) {
    setError(null);
    try {
      await deletePlaybook(id);
      reload();
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <section className="playbooks-page">
      <div className="heading-row">
        <h2>Trading rules</h2>
        <span className="spacer" />
        {editing === null && (
          <button
            type="button"
            className="primary"
            onClick={() => setEditing("new")}
          >
            + New rules
          </button>
        )}
      </div>
      <p className="hint">
        Write down how you trade each setup. Pick the rules on a trade's page to
        see how they perform.
      </p>
      {error && <p className="status error">{error}</p>}

      {editing === "new" && (
        <RulesEditor
          card={null}
          onSave={(d) => save(null, d)}
          onCancel={() => setEditing(null)}
        />
      )}

      {cards?.length === 0 && editing !== "new" && (
        <div className="card rules-empty">
          <p>No trading rules yet.</p>
          <button
            type="button"
            className="primary"
            onClick={() => setEditing("new")}
          >
            Write your first rules
          </button>
        </div>
      )}

      <div className="rules-grid">
        {cards?.map((p) =>
          editing === p.id ? (
            <RulesEditor
              key={p.id}
              card={p}
              onSave={(d) => save(p, d)}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <RulesCard
              key={p.id}
              card={p}
              stats={stats.find((s) => s.playbookId === p.id)}
              canEdit={editing === null}
              onEdit={() => setEditing(p.id)}
              onDelete={() => remove(p.id)}
            />
          ),
        )}
      </div>
    </section>
  );
}

function RulesEditor({
  card,
  onSave,
  onCancel,
}: {
  card: Playbook | null;
  onSave: (d: RulesDraft) => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState<RulesDraft>(() =>
    card ? draftOf(card) : { name: "", note: STARTER },
  );
  const dirty = card ? rulesDirty(card, d) : d.name.trim() !== "";
  useUnsavedChanges(dirty);

  return (
    <form
      className="card rules-editor"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(d);
      }}
    >
      <input
        className="rules-title-input"
        aria-label="Title"
        value={d.name}
        placeholder="Title, e.g. Breakout retest"
        onChange={(e) => setD({ ...d, name: e.target.value })}
      />
      <MarkdownEditor
        label="Rules"
        value={d.note}
        rows={12}
        placeholder="Your rules: when to enter, when to exit, how much to risk…"
        onChange={(note) => setD({ ...d, note })}
      />
      <h3 className="rules-sub">Images</h3>
      {card ? (
        <Screenshots ownerId={card.id} kind="rule" />
      ) : (
        <p className="hint">Save first, then add chart images here.</p>
      )}
      <div className="actions">
        <button
          type="submit"
          className="primary"
          disabled={!dirty || d.name.trim() === ""}
        >
          {card ? "Save" : "Save and add images"}
        </button>
        <button type="button" onClick={onCancel}>
          {card && !dirty ? "Done" : "Cancel"}
        </button>
      </div>
    </form>
  );
}

function RulesCard({
  card: p,
  stats,
  canEdit,
  onEdit,
  onDelete,
}: {
  card: Playbook;
  stats: PlaybookStats | undefined;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const all = stats?.all;
  return (
    <article className="card rules-card">
      <div className="heading-row">
        <h3>{p.name}</h3>
        <span className="spacer" />
        {canEdit && (
          <button type="button" onClick={onEdit}>
            Edit
          </button>
        )}
        {confirming ? (
          <span className="confirm-inline">
            {p.usedBy > 0
              ? `Delete? ${p.usedBy} trade(s) keep existing, unlinked.`
              : "Delete these rules?"}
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

      {all && all.trades > 0 ? (
        <dl className="rules-stats">
          <div>
            <dt>Trades</dt>
            <dd>{all.trades}</dd>
          </div>
          <div>
            <dt>Win rate</dt>
            <dd>{all.winRate === null ? "—" : `${all.winRate}%`}</dd>
          </div>
          <div>
            <dt>Net PnL</dt>
            <dd className={pnlClass(all.netPnl)}>
              {usd(all.netPnl, { round: true })}
            </dd>
          </div>
          <div>
            <dt>Avg R</dt>
            <dd className={pnlClass(all.avgR)}>{formatR(all.avgR)}</dd>
          </div>
        </dl>
      ) : (
        <p className="hint">Not used on a closed trade yet.</p>
      )}

      <Notes text={p.description} />
      <Screenshots ownerId={p.id} kind="rule" canAdd={false} />
    </article>
  );
}
