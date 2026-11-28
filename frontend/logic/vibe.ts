// Puts the vibe Rust returns onto the page: <html data-vibe="…"> picks the
// colors in app.css. Remembered locally so the next start shows it at once.

import type { Vibe } from "../connection/backend";

const STORE_KEY = "tradeledger.vibe";

const KNOWN: Vibe[] = [
  "plain",
  "orange",
  "purple",
  "blue",
  "green",
  "pink",
  "teal",
];

/** Anything unknown (or nothing saved) → plain. */
export function toVibe(value: string | null | undefined): Vibe {
  return KNOWN.includes(value as Vibe) ? (value as Vibe) : "plain";
}

interface VibeTarget {
  setAttribute(name: string, value: string): void;
}

export function applyVibe(vibe: Vibe, root: VibeTarget): void {
  root.setAttribute("data-vibe", vibe);
}

/** Apply and remember for the next start. */
export function switchVibe(vibe: Vibe): void {
  applyVibe(vibe, document.documentElement);
  try {
    localStorage.setItem(STORE_KEY, vibe);
  } catch {
    // Storage blocked: the saved vibe from Rust still applies on start.
  }
}

/** Last run's vibe, before Rust answers (no flash of the wrong color). */
export function applyCachedVibe(): void {
  let saved: string | null;
  try {
    saved = localStorage.getItem(STORE_KEY);
  } catch {
    saved = null;
  }
  applyVibe(toVibe(saved), document.documentElement);
}
