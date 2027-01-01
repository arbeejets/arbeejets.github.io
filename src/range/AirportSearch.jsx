import { useMemo, useState } from "react";
import { codes, search } from "./airports.js";

export default function AirportSearch({ label, airports, value, onChange }) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const hits = useMemo(() => search(airports, q), [airports, q]);
  const pick = (a) => { onChange(a); setQ(""); setAt(0); };
  const keys = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(at + 1, hits.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
    if (e.key === "Enter" && hits[at]) pick(hits[at]);
    if (e.key === "Escape") setQ("");
  };
  return (
    <div className="rx-search">
      <label>{label}
        <input value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={keys} autoComplete="off"
          placeholder={airports.length ? "City, airport, ICAO or IATA" : "Loading airports…"} />
      </label>
      {q.trim().length > 1 && airports.length > 0 && (
        <ul>
          {hits.map((a, i) => (
            <li key={a.id}><button type="button" className={i === at ? "on" : ""} onClick={() => pick(a)}>
              <b>{a.name}</b><span>{[a.city, a.country].filter(Boolean).join(", ")} · {codes(a)}</span>
            </button></li>
          ))}
          {!hits.length && <li className="rx-none">No airport matches. Try the city name or code.</li>}
        </ul>
      )}
      {value && (
        <p className="rx-chosen">
          <b>{value.name}</b><br />{[value.city, value.country].filter(Boolean).join(", ")} · {codes(value)}<br />
          {value.lat.toFixed(3)}°, {value.lon.toFixed(3)}°
          <button type="button" onClick={() => onChange(null)}>Remove</button>
        </p>
      )}
    </div>
  );
}
