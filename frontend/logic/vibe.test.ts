import { describe, expect, it } from "vitest";
import { applyVibe, toVibe } from "./vibe";

describe("vibe", () => {
  it("keeps known vibes, anything else is plain", () => {
    expect(toVibe("purple")).toBe("purple");
    expect(toVibe("teal")).toBe("teal");
    expect(toVibe("neon")).toBe("plain");
    expect(toVibe(null)).toBe("plain");
    expect(toVibe(undefined)).toBe("plain");
  });

  it("sets data-vibe on the page", () => {
    const attrs: Record<string, string> = {};
    applyVibe("orange", { setAttribute: (k, v) => (attrs[k] = v) });
    expect(attrs["data-vibe"]).toBe("orange");
  });
});
