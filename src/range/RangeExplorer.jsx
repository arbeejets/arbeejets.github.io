import { useEffect, useState } from "react";
import AirportSearch from "./AirportSearch.jsx";
import AircraftPicker from "./AircraftPicker.jsx";
import RangeMap from "./RangeMap.jsx";
import Comparison from "./Comparison.jsx";
import Enquiry from "./Enquiry.jsx";
import { loadAirports } from "./airports.js";
import aircraft from "./aircraft.json";
import { COLOURS, nm } from "./geo.js";

const NAV = [["/", "Home"], ["/#about", "About us"], ["/#services", "Our services"], ["/aircraft/range-explorer/", "Range explorer"], ["/membership/", "Membership"], ["/#contact", "Contact us"]];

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

export default function RangeExplorer() {
  const [airports, setAirports] = useState([]);
  const [failed, setFailed] = useState(false);
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [picks, setPicks] = useState([{ id: "phenom-300e", c: 0 }]);
  const [hidden, setHidden] = useState([]);

  useEffect(() => {
    loadAirports().then((list) => {
      setAirports(list);
      setFrom((f) => f || list.find((a) => a.icao === "FAOR"));
    }).catch(() => setFailed(true));
  }, []);

  const selected = picks.map((p) => aircraft.find((a) => a.id === p.id)).filter(Boolean);
  const colourOf = (a) => COLOURS[picks.find((p) => p.id === a.id)?.c];
  const toggle = (a) => setPicks(picks.some((p) => p.id === a.id) ? picks.filter((p) => p.id !== a.id)
    : [...picks, { id: a.id, c: COLOURS.findIndex((_, i) => !picks.some((p) => p.c === i)) }]);
  const rings = selected.filter((a) => !hidden.includes(a.id)).map((a) => ({ ...a, colour: colourOf(a) })).sort((a, b) => b.rangeNm - a.rangeNm);

  return (
    <div className="rx">
      <Header />
      <main>
        <div className="rx-intro">
          <h1>Explore Aircraft Range</h1>
          <p>Discover which aircraft can take you further. Select your departure airport, explore available aircraft and visualise their potential reach across the globe.</p>
        </div>
        {failed && <p role="alert">Airport data could not load. Check your connection and refresh the page.</p>}
        <div className="rx-tool">
          <aside>
            <AirportSearch label="Departure airport" airports={airports} value={from} onChange={setFrom} />
            <AirportSearch label="Destination (optional)" airports={airports} value={to} onChange={setTo} />
            <h2>Aircraft <small>up to {COLOURS.length}</small></h2>
            <AircraftPicker selected={selected} colourOf={colourOf} onToggle={toggle} full={picks.length >= COLOURS.length} />
          </aside>
          <div>
            <RangeMap airports={airports} from={from} to={to} rings={rings} onFrom={setFrom} onTo={setTo} />
            <ul className="rx-legend">
              {selected.map((a) => (
                <li key={a.id}><button aria-pressed={!hidden.includes(a.id)}
                  onClick={() => setHidden(hidden.includes(a.id) ? hidden.filter((x) => x !== a.id) : [...hidden, a.id])}>
                  <i style={{ background: colourOf(a) }} />{a.name} {nm(a.rangeNm)}{hidden.includes(a.id) ? " (hidden)" : ""}
                </button></li>
              ))}
            </ul>
            <section aria-live="polite"><Comparison from={from} to={to} selected={selected} /></section>
          </div>
        </div>
        <p className="rx-note">Range figures are indicative published maximums, usually with few passengers and ideal conditions. Payload, fuel reserves, weather and wind, temperature and altitude, alternate airports, aircraft configuration, runway limits and regulations all affect what is possible. A destination inside a ring does not mean the flight can be operated. The operating charter provider must confirm every journey. Models shown are for exploration and are subject to availability.</p>
        <section className="rx-cta">
          <h2>Arrange this charter</h2>
          <p>Tell us your trip and Arbee Jets will come back to you about suitable aircraft.</p>
          <Enquiry from={from} to={to} selected={selected} />
        </section>
      </main>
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
