import aircraft from "./aircraft.json";
import { nm } from "./geo.js";

const categories = [...new Set(aircraft.map((a) => a.category))];
export default function AircraftPicker({ selected, colourOf, onToggle, full }) {
  return (
    <div className="rx-fleet">
      {categories.map((c) => (
        <details key={c} open={selected.some((a) => a.category === c) || undefined}>
          <summary>{c}s</summary>
          {aircraft.filter((a) => a.category === c).map((a) => {
            const on = selected.includes(a);
            return (
              <label key={a.id}>
                <input type="checkbox" checked={on} disabled={!on && full} onChange={() => onToggle(a)} />
                <i style={{ background: on ? colourOf(a) : "transparent" }} />
                <span>{a.maker} {a.name}</span><em>{nm(a.rangeNm)}</em>
              </label>
            );
          })}
        </details>
      ))}
    </div>
  );
}
