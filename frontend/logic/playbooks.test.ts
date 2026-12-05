import { describe, expect, it } from "vitest";
import type { Playbook } from "../connection/backend";
import { checklistDirty, draftOf, rulesDirty } from "./playbooks";

// Fake rules card.
const pb: Playbook = {
  id: 3,
  name: "Breakout retest",
  description: "- Wait for the retest",
  rules: [],
  usedBy: 4,
};

describe("rules editor", () => {
  it("starts from the saved card and is clean", () => {
    const d = draftOf(pb);
    expect(d).toEqual({
      name: "Breakout retest",
      note: "- Wait for the retest",
    });
    expect(rulesDirty(pb, d)).toBe(false);
    expect(rulesDirty(pb, { ...d, note: d.note + "  " })).toBe(false);
    expect(rulesDirty(pb, { ...d, note: "- New rule" })).toBe(true);
  });

  it("a new card is dirty once anything is typed", () => {
    expect(rulesDirty(null, draftOf(null))).toBe(false);
    expect(rulesDirty(null, { name: "", note: "x" })).toBe(true);
  });
});

describe("trade pick", () => {
  const saved = { playbookId: 3, checked: [2, 1] };

  it("order of ticks doesn't matter", () => {
    expect(checklistDirty(saved, 3, [1, 2])).toBe(false);
    expect(checklistDirty(saved, 3, [1])).toBe(true);
    expect(checklistDirty(saved, null, [])).toBe(true);
  });
});
