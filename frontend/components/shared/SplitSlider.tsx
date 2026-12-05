import type { CSSProperties } from "react";
import { splitPercent } from "../../logic/split";

const MARKS = [25, 50, 75];

/**
 * How much is sold at the first level, as a slider (like an exchange's
 * order-size bar). The rest goes to the second level. `value` is the
 * percent text the form keeps.
 */
export default function SplitSlider({
  label,
  first,
  second,
  value,
  onChange,
}: {
  label: string;
  first: string;
  second: string;
  value: string;
  onChange: (percent: string) => void;
}) {
  const n = splitPercent(value);
  // Where a percent sits on the 1–99 track, for the fill and the marks.
  const at = (p: number) => `${((p - 1) / 98) * 100}%`;
  return (
    <div className="split-slider">
      <div className="split-head">
        <span>{label}</span>
        <span className="split-values">
          <b>
            {first} {n}%
          </b>
          <span className="split-dot">·</span>
          {second} {100 - n}%
        </span>
      </div>
      <input
        type="range"
        className="split-range"
        aria-label={label}
        min={1}
        max={99}
        step={1}
        value={n}
        style={{ "--fill": at(n) } as CSSProperties}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="split-marks">
        {MARKS.map((m) => (
          <button
            key={m}
            type="button"
            className={n === m ? "on" : ""}
            style={{ left: at(m) }}
            onClick={() => onChange(String(m))}
          >
            {m}%
          </button>
        ))}
      </div>
    </div>
  );
}
