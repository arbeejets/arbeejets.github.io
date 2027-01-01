import { nm } from "./geo.js";

export default function Comparison({ selected, distance, colourOf, hidden, onHide, onRemove }) {
  if (!selected.length) return <p className="rx-muted">Choose aircraft below to plot and compare their range.</p>;
  return (
    <ul className="rx-compare">
      {selected.map((a) => {
        const off = hidden.includes(a.id);
        const ok = distance != null && distance <= a.rangeNm;
        return (
          <li key={a.id} style={{ borderLeftColor: colourOf(a) }}>
            <b>{a.maker} {a.name}</b>
            <span>{a.category}, published range {nm(a.rangeNm)}</span>
            {distance != null && (
              <span className={ok ? "ok" : "no"}>
                {ok ? `Theoretically within range, ${nm(a.rangeNm - distance)} remaining` : `Exceeds range by ${nm(distance - a.rangeNm)}. A fuel stop or another aircraft may be needed.`}
              </span>
            )}
            <button onClick={() => onHide(a.id)}>{off ? "Show ring" : "Hide ring"}</button>
            <button onClick={() => onRemove(a)}>Remove</button>
          </li>
        );
      })}
    </ul>
  );
}
