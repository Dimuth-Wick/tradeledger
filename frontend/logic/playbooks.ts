import type { Playbook, TradePlaybook } from "../connection/backend";

// Trading-rules editor state. Rust validates and saves; this file only
// tracks what is being typed and whether it differs from what's saved.
// (In Rust and the database a rules card is still called a "playbook".)

export interface RulesDraft {
  name: string;
  /** The rules themselves, as Markdown. */
  note: string;
}

export function draftOf(p: Playbook | null): RulesDraft {
  return { name: p?.name ?? "", note: p?.description ?? "" };
}

/** Differs from the saved card (or, for a new one, has any input)? */
export function rulesDirty(p: Playbook | null, d: RulesDraft): boolean {
  if (!p) return d.name.trim() !== "" || d.note.trim() !== "";
  return d.name.trim() !== p.name || d.note.trim() !== p.description;
}

/** The trade page's pick vs what's saved. */
export function checklistDirty(
  saved: TradePlaybook,
  playbookId: number | null,
  checked: number[],
): boolean {
  if (saved.playbookId !== playbookId) return true;
  const a = [...saved.checked].sort((x, y) => x - y);
  const b = [...checked].sort((x, y) => x - y);
  return a.length !== b.length || a.some((v, i) => v !== b[i]);
}
