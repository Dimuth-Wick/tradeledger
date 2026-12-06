import { useEffect, useRef, useState } from "react";
import {
  getDashboardLayout,
  getHiddenWidgets,
  saveHiddenWidgets,
} from "../../connection/backend";
import { toggleHidden, WIDGET_TITLES } from "../../logic/dashboard";

/** Settings → Dashboard: which widgets show on the dashboard. Saves on
 *  every click; a hidden widget keeps its place for when it comes back. */
export default function DashboardSettings() {
  const [ids, setIds] = useState<string[] | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Only the newest answer is applied when clicking fast.
  const latest = useRef(0);

  useEffect(() => {
    Promise.all([getDashboardLayout(), getHiddenWidgets()]).then(
      ([layout, off]) => {
        setIds(layout.map((l) => l.i));
        setHidden(off);
      },
      (err) => setError(String(err)),
    );
  }, []);

  function toggle(id: string) {
    const next = toggleHidden(hidden, id);
    setHidden(next);
    const call = ++latest.current;
    saveHiddenWidgets(next).then(
      (saved) => {
        if (call !== latest.current) return;
        setHidden(saved);
        setError(null);
      },
      (err) => call === latest.current && setError(String(err)),
    );
  }

  return (
    <div className="card">
      <h3>Dashboard</h3>
      {error && <p className="status error">{error}</p>}
      <div className="setting-row">
        <span className="setting-label">Widgets shown</span>
        <div>
          <p className="hint">
            Untick a widget to hide it from the dashboard. Tick it again to
            bring it back where it was.
          </p>
          {ids && (
            <ul className="widget-toggles">
              {ids.map((id) => (
                <li key={id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!hidden.includes(id)}
                      onChange={() => toggle(id)}
                    />
                    {WIDGET_TITLES[id] ?? id}
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
