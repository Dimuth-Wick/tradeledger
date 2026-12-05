/** Leverage: quick-pick buttons (chosen in Settings → Trading) plus a box
 *  for any other number. The value is the box's text, e.g. "5". */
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
  // A picked chip shows as the chip; the box is only for other numbers.
  const onChip = choices.some((n) => String(n) === picked);
  return (
    <div className="lev-picker">
      {choices.length > 0 && (
        <div className="lev-chips" role="group" aria-label="Leverage picks">
          {choices.map((n) => {
            const on = picked === String(n);
            return (
              <button
                key={n}
                type="button"
                className="lev-chip"
                aria-pressed={on}
                title={on ? "Click again to clear" : `${n}x leverage`}
                onClick={() => onChange(on ? "" : String(n))}
              >
                {n}x
              </button>
            );
          })}
        </div>
      )}
      <input
        aria-label="Leverage"
        inputMode="numeric"
        className={picked !== "" && !onChip ? "lev-other typed" : "lev-other"}
        value={onChip ? "" : value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={choices.length > 0 ? "other" : "10"}
      />
    </div>
  );
}
