import { useEffect, useRef, useState } from "react";
import {
  getLeverageChoices,
  setLeverageChoices,
} from "../../connection/backend";
import {
  LEVERAGE_OPTIONS,
  MAX_QUICK_PICKS,
  toggleChoice,
} from "../../logic/leverage";

/** Settings → Trading: which leverages show as quick picks on the trade
 *  form. Saves on every click. */
export default function LeverageSettings() {
  const [choices, setChoices] = useState<number[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Only the newest answer is applied when clicking fast.
  const latest = useRef(0);

  useEffect(() => {
    getLeverageChoices().then(setChoices, (err) => setError(String(err)));
  }, []);

  function toggle(n: number) {
    if (!choices) return;
    const next = toggleChoice(choices, n);
    setChoices(next);
    const id = ++latest.current;
    setLeverageChoices(next).then(
      (saved) => {
        if (id !== latest.current) return;
        setChoices(saved);
        setError(null);
      },
      (err) => id === latest.current && setError(String(err)),
    );
  }

  const full = choices !== null && choices.length >= MAX_QUICK_PICKS;
  return (
    <div className="card">
      <h3>Trading</h3>
      {error && <p className="status error">{error}</p>}
      <div className="setting-row leverage-setting">
        <span className="setting-label">Leverage quick picks</span>
        <div>
          <p className="hint">
            Tick the leverages you use most. They show as buttons next to the
            Leverage box on the trade form; any other number can still be typed.
            Up to {MAX_QUICK_PICKS}.
          </p>
          {choices && (
            <div
              className="leverage-options"
              role="group"
              aria-label="Leverage quick picks"
            >
              {LEVERAGE_OPTIONS.map((n) => {
                const on = choices.includes(n);
                return (
                  <button
                    key={n}
                    type="button"
                    className="lev-chip"
                    aria-pressed={on}
                    disabled={!on && full}
                    onClick={() => toggle(n)}
                  >
                    {n}x
                  </button>
                );
              })}
            </div>
          )}
          {choices && (
            <p className="hint">
              {choices.length === 0
                ? "No quick picks: the form shows only the box."
                : `On the form: ${choices.map((n) => `${n}x`).join(" ")}`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
