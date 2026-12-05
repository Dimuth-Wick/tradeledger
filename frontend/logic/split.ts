// Display helper for the split slider. Rust checks the real value
// (0 < percent < 100); this only places the slider thumb.

/** The percent text as a whole number 1–99; 50 when it isn't a number. */
export function splitPercent(text: string): number {
  const n = Math.round(Number(text));
  if (text.trim() === "" || !Number.isFinite(n)) return 50;
  return Math.min(99, Math.max(1, n));
}
