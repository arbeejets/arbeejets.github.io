import { useEffect, useRef, useState } from "react";
import AirportSearch from "./AirportSearch.jsx";
import AircraftPicker from "./AircraftPicker.jsx";
import RangeMap from "./RangeMap.jsx";
import Comparison from "./Comparison.jsx";
import Enquiry from "./Enquiry.jsx";
import { codes, loadAirports } from "./airports.js";
import aircraft from "./aircraft.json";
import { COLOURS, distanceNm, nm } from "./geo.js";

const NAV = [["/", "Home"], ["/#about", "About us"], ["/#services", "Our services"], ["/range-explorer/", "Range explorer"], ["/membership/", "Membership"], ["/#contact", "Contact us"]];

function Header() {
  const [open, setOpen] = useState(false);
  const [logoOk, setLogoOk] = useState(true);
  return (
    <header className="header solid">
      <a className="logo" href="/" aria-label="Arbee Jets home">
        {logoOk ? <img src="/images/logo.png" alt="Arbee Jets" onError={() => setLogoOk(false)} /> : <span className="wordmark">Arbee Jets</span>}
      </a>
      <div className="hnav-right">
        <nav className={open ? "open" : ""}>{NAV.map(([href, label]) => <button key={href} onClick={() => { window.location.href = href; }}>{label}</button>)}</nav>
        <a className="rq-btn" href="/request-a-quote/">Request a Quote</a>
        <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
      </div>
    </header>
  );
}

const today = () => new Date().toLocaleDateString("en-CA");
const label = (a) => `${a.name} (${codes(a)})`;

export default function RangeExplorer() {
  const [airports, setAirports] = useState([]);
  const [failed, setFailed] = useState(false);
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [picks, setPicks] = useState([]);
  const [hidden, setHidden] = useState([]);
  const [round, setRound] = useState(false);
  const [pax, setPax] = useState(1);
  const [depart, setDepart] = useState("");
  const [ret, setRet] = useState("");
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(true);
  const [quote, setQuote] = useState(false);
  const home = useRef(null);

  useEffect(() => {
    loadAirports().then((list) => {
      // Shared links such as ?origin=FAWB&dest=LFPG open with that trip
      const q = new URLSearchParams(window.location.search);
      const find = (c) => c && list.find((a) => a.icao === c.toUpperCase() || a.iata === c.toUpperCase());
      home.current = list.find((a) => a.icao === "FAOR");
      setAirports(list);
      setFrom(find(q.get("origin")) || home.current);
      setTo(find(q.get("dest")) || null);
    }).catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    if (!from) return;
    const q = new URLSearchParams({ origin: from.icao || from.iata });
    if (to) q.set("dest", to.icao || to.iata);
    window.history.replaceState(null, "", `?${q}`);
  }, [from, to]);

  const selected = picks.map((p) => aircraft.find((a) => a.id === p.id)).filter(Boolean);
  const colourOf = (a) => COLOURS[picks.find((p) => p.id === a.id)?.c];
  const full = picks.length >= COLOURS.length;
  const toggle = (a) => setPicks(picks.some((p) => p.id === a.id) ? picks.filter((p) => p.id !== a.id)
    : full ? picks : [...picks, { id: a.id, c: COLOURS.findIndex((_, i) => !picks.some((p) => p.c === i)) }]);
  const rings = selected.filter((a) => !hidden.includes(a.id)).map((a) => ({ ...a, colour: colourOf(a) }));
  const distance = from && to ? distanceNm(from, to) : null;
  // Suggest the shortest-range aircraft that still covers the trip
  const suggestion = distance == null ? null : [...aircraft].sort((a, b) => a.rangeNm - b.rangeNm).find((a) => a.rangeNm >= distance);
  const missing = !from ? "Select a departure airport" : !to ? "Select a destination" : !depart ? "Select a departure date"
    : round && (!ret || ret < depart) ? "Select a return date" : "";
  const reset = () => { setFrom(home.current); setTo(null); setPicks([]); setHidden([]); setRound(false); setPax(1); setDepart(""); setRet(""); setInfo(null); };

  return (
    <div className="rx">
      <Header />
      <main className="rx-stage">
        <RangeMap airports={airports} from={from} to={to} rings={rings} onAirport={setInfo} />
        <div className={`rx-side ${open ? "" : "shut"}`}>
          <h1>Explore Aircraft Range</h1>
          <div className="rx-panel">
            <div className="rx-body">
              {failed && <p role="alert">Airport data could not load. Check your connection and refresh the page.</p>}
              <details open><summary>Trip details</summary>
                <AirportSearch label="Departure" airports={airports} value={from} onChange={setFrom} />
                <AirportSearch label="Destination" airports={airports} value={to} onChange={setTo} />
                {distance != null && <p>Distance: <b>{nm(distance)}</b></p>}
                <div className="rx-row">
                  <div className="rx-seg" role="group" aria-label="Trip type">
                    <button aria-pressed={!round} onClick={() => setRound(false)}>One way</button>
                    <button aria-pressed={round} onClick={() => setRound(true)}>Round trip</button>
                  </div>
                  <label>Passengers<input type="number" min="1" max="200" value={pax} onChange={(e) => setPax(e.target.value)} /></label>
                </div>
                <div className="rx-row">
                  <label>Departure date<input type="date" min={today()} value={depart} onChange={(e) => setDepart(e.target.value)} /></label>
                  {round && <label>Return date<input type="date" min={depart || today()} value={ret} onChange={(e) => setRet(e.target.value)} /></label>}
                </div>
              </details>
              <details open><summary>Aircraft information</summary>
                {distance != null && (
                  <div className="rx-suggest">
                    {suggestion ? (
                      <>
                        <span>Suggested for your trip</span>
                        <b>{suggestion.category}</b>
                        <button className="rx-gold" disabled={selected.includes(suggestion) || full} onClick={() => toggle(suggestion)}>
                          {selected.includes(suggestion) ? "Plotted" : `Plot the ${suggestion.maker} ${suggestion.name}`}
                        </button>
                      </>
                    ) : <span>No listed aircraft covers this distance nonstop. Plan on a fuel stop.</span>}
                  </div>
                )}
                <h2>Comparison <small>{selected.length} / {COLOURS.length}</small></h2>
                <Comparison selected={selected} distance={distance} colourOf={colourOf} hidden={hidden} onRemove={toggle}
                  onHide={(id) => setHidden(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id])} />
                <AircraftPicker selected={selected} colourOf={colourOf} onToggle={toggle} full={full} />
              </details>
              <p className="rx-note">Ranges are indicative published maximums. Payload, fuel reserves, weather and wind, temperature and altitude, alternate airports, configuration, operating limits and regulations all affect what is possible. The operating charter provider must confirm every journey.</p>
            </div>
            <div className="rx-foot">
              <span>{missing}</span>
              <button className="rx-link" onClick={reset}>Reset</button>
              <button className="rx-gold" disabled={!!missing} onClick={() => setQuote(true)}>Request a Quote</button>
            </div>
          </div>
        </div>
        <button className={`rx-collapse ${open ? "" : "shut"}`} onClick={() => setOpen(!open)} aria-label={open ? "Hide panel" : "Show panel"}>{open ? "‹" : "›"}</button>
        {info && (
          <div className="rx-info">
            <button className="rx-x" onClick={() => setInfo(null)} aria-label="Close">×</button>
            {info.ring ? <p><b>{info.ring.maker} {info.ring.name}</b><br />Range boundary: {nm(info.ring.rangeNm)}</p> : (
              <>
                <p><b>{info.airport.name}</b><br />{[info.airport.city, info.airport.country].filter(Boolean).join(", ")}<br />{codes(info.airport)}</p>
                <button onClick={() => { setFrom(info.airport); setInfo(null); }}>Depart from here</button>
                <button onClick={() => { setTo(info.airport); setInfo(null); }}>Fly to here</button>
              </>
            )}
          </div>
        )}
      </main>
      {quote && <Enquiry onClose={() => setQuote(false)} trip={{
        from: label(from), to: label(to), depart, ret: round ? ret : "", pax,
        type: `${round ? "Round trip" : "One way"} (Range Explorer${selected.length ? `: ${selected.map((a) => a.name).join(", ")}` : ""})`,
      }} />}
      <footer>
        <div className="wrap foot-grid">
          <div><h4>Who we are</h4><p>Arbee Jets is an independent aircraft acquisition and private charter company.</p></div>
          <div><h4>Contact</h4><p><a href="https://wa.me/27827955194" target="_blank" rel="noopener noreferrer">WhatsApp</a></p><p><a href="mailto:info@arbeejets.co.za">info@arbeejets.co.za</a></p></div>
          <div><h4>Explore</h4>{NAV.map(([href, label]) => <p key={href}><a href={href}>{label}</a></p>)}</div>
        </div>
        <p className="copy">© {new Date().getFullYear()} Arbee Jets. All rights reserved. Airport data: OurAirports. Map: Natural Earth.</p>
      </footer>
    </div>
  );
}
