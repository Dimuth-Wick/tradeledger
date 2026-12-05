import { describe, expect, it } from "vitest";
import { applyFormat } from "./markdown";

describe("format buttons", () => {
  it("bold wraps the selection, and again takes it off", () => {
    const on = applyFormat("wait for retest", 9, 15, "bold");
    expect(on).toEqual({ text: "wait for **retest**", start: 11, end: 17 });
    const off = applyFormat(on.text, on.start, on.end, "bold");
    expect(off).toEqual({ text: "wait for retest", start: 9, end: 15 });
  });

  it("with nothing selected, inserts a placeholder and selects it", () => {
    expect(applyFormat("", 0, 0, "italic")).toEqual({
      text: "*italic text*",
      start: 1,
      end: 12,
    });
  });

  it("list buttons prefix every selected line", () => {
    const text = "intro\nrisk 1%\nno FOMO";
    expect(applyFormat(text, 8, 18, "bullet").text).toBe(
      "intro\n- risk 1%\n- no FOMO",
    );
    expect(applyFormat(text, 8, 18, "numbered").text).toBe(
      "intro\n1. risk 1%\n2. no FOMO",
    );
  });

  it("pressing a line button again removes it", () => {
    expect(applyFormat("1. a\n2. b", 0, 9, "numbered").text).toBe("a\nb");
    expect(applyFormat("## Entry", 3, 3, "heading").text).toBe("Entry");
    expect(applyFormat("plan", 2, 2, "quote")).toEqual({
      text: "> plan",
      start: 0,
      end: 6,
    });
  });
});
