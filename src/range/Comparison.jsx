import { distanceNm, nm } from "./geo.js";
import { codes } from "./airports.js";

export default function Comparison({ from, to, selected }) {
  if (!from || !to) return <p className="rx-hint">Choose a departure airport and a destination to compare the distance with each aircraft’s range.</p>;
  const d = distanceNm(from, to);
  return (
    <>
      <h2>{from.city || from.name} to {to.city || to.name}</h2>
      <p>{from.name} ({codes(from)}) to {to.name} ({codes(to)}). Great-circle distance: <b>{nm(d)}</b>.</p>
      {!selected.length ? <p className="rx-hint">Select at least one aircraft.</p> : (
        <div className="rx-scroll"><table>
          <thead><tr><th>Aircraft</th><th>Published range</th><th>Remaining</th><th>Result</th></tr></thead>
          <tbody>{selected.map((a) => (
            <tr key={a.id}>
              <td>{a.maker} {a.name}</td><td>{nm(a.rangeNm)}</td><td>{d <= a.rangeNm ? nm(a.rangeNm - d) : `${nm(d - a.rangeNm)} short`}</td>
              <td className={d <= a.rangeNm ? "ok" : "no"}>{d <= a.rangeNm ? "Theoretically within range" : "Exceeds range: fuel stop or another aircraft may be needed"}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
