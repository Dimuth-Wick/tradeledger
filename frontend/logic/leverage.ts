// Leverage quick picks: which numbers Settings offers, and toggling one.
// Rust checks and saves the list; this only shapes what is clicked.

/** The leverages Settings lets you tick: 1–20, then the big round ones. */
export const LEVERAGE_OPTIONS: readonly number[] = [
  ...Array.from({ length: 20 }, (_, i) => i + 1),
  25,
  50,
  75,
  100,
  125,
];

/** Same limit as Rust (`leverage::MAX_CHOICES`). */
export const MAX_QUICK_PICKS = 8;

/** Adds or removes `n`, kept sorted. Adding past the limit changes nothing. */
export function toggleChoice(list: readonly number[], n: number): number[] {
  if (list.includes(n)) return list.filter((v) => v !== n);
  if (list.length >= MAX_QUICK_PICKS) return [...list];
  return [...list, n].sort((a, b) => a - b);
}
