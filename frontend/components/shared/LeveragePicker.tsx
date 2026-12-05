import Segmented from "./Segmented";

/** Leverage as one row of picks (chosen in Settings → Trading). Click the
 *  picked one again to clear it. The value is text, e.g. "5"; "" = none. */
export default function LeveragePicker({
  value,
  onChange,
  choices,
}: {
  value: string;
  onChange: (v: string) => void;
  choices: readonly number[];
}) {
  const picked = value.trim();
  // A leverage from an older trade or plan that isn't a pick still shows.
  const all = choices.map(String);
  if (picked !== "" && !all.includes(picked)) all.push(picked);
  if (all.length === 0) {
    return (
      <p className="hint lev-empty">Choose leverages in Settings → Trading.</p>
    );
  }
  return (
    <div className="lev-picker">
      <Segmented
        label="Leverage"
        options={all.map((v) => [v, `${v}x`] as const)}
        value={picked}
        onChange={(v) => onChange(v === picked ? "" : v)}
      />
    </div>
  );
}
