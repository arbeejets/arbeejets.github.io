import { useEffect, useId, useMemo, useState } from "react";
import { getCountries, getCountryCallingCode } from "libphonenumber-js/min";

const WHATSAPP = "27827955194";

const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (c) => { try { return regionNames.of(c) || c; } catch { return c; } };
const fmt = (d) => d ? new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

/* Airports are loaded once, the first time someone clicks a From/To box. */
let cache = null;
function loadAirports() {
  if (!cache) {
    cache = fetch(`${import.meta.env.BASE_URL}airports.json`)
      .then((r) => r.json())
      .then((rows) => rows.map(([iata, icao, name, city, cc, t]) => {
        const country = countryName(cc);
        return { iata, icao, name, city, country, t, c: norm(city), n: norm(name), h: norm(`${city} ${name} ${iata} ${icao} ${country}`) };
      }))
      .catch(() => { cache = null; return []; });
  }
  return cache;
}

function search(list, raw) {
  const q = norm(raw.trim());
  if (q.length < 2) return [];
  const out = [];
  for (const a of list) {
    let s = 9;
    if (a.iata.toLowerCase() === q || a.icao.toLowerCase() === q) s = 0;
    else if (a.c.startsWith(q)) s = 1;
    else if (a.n.startsWith(q)) s = 2;
    else if (a.c.includes(q)) s = 3;
    else if (a.h.includes(q)) s = 4;
    if (s < 9) out.push([s, a]);
  }
  out.sort((x, y) => x[0] - y[0] || x[1].t - y[1].t || x[1].name.localeCompare(y[1].name));
  return out.slice(0, 7).map((x) => x[1]);
}

function AirportField({ label, ph, value, onChange, list, onLoad }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const results = useMemo(() => (open ? search(list, value) : []), [open, value, list]);
  const pick = (a) => { onChange(`${a.name.replace(/\s+(International\s+|Regional\s+)?Airport$/i, "")} (${a.iata || a.icao})`); setOpen(false); };
  const onKey = (e) => {
    const n = results.length;
    if (e.key === "ArrowDown" && n) { e.preventDefault(); setHi((hi + 1) % n); }
    else if (e.key === "ArrowUp" && n) { e.preventDefault(); setHi((hi - 1 + n) % n); }
    else if (e.key === "Enter" && n) { e.preventDefault(); pick(results[hi] || results[0]); }
    else if (e.key === "Escape") setOpen(false);
  };
  return (
    <div className="field ac">
      <label htmlFor={id}>{label}</label>
      <input id={id} role="combobox" aria-expanded={results.length > 0} aria-autocomplete="list" autoComplete="off"
        placeholder={ph} value={value}
        onChange={(e) => { onChange(e.target.value); setHi(0); setOpen(true); }}
        onFocus={() => { onLoad(); setOpen(true); }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKey} />
      {results.length > 0 && (
        <ul role="listbox">
          {results.map((a, i) => (
            <li key={a.icao + a.iata + i} role="option" aria-selected={i === hi} className={i === hi ? "on" : ""}
              onMouseDown={(e) => { e.preventDefault(); pick(a); }} onMouseEnter={() => setHi(i)}>
              <span><strong>{a.name}</strong><small>{[a.city, a.country].filter(Boolean).join(", ")}</small></span>
              <b>{a.iata || a.icao}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EnquiryModal({ trip, onClose }) {
  const [f, setF] = useState({ first: "", last: "", email: "", cc: "ZA", phone: "" });
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const countries = useMemo(() =>
    getCountries().map((c) => ({ c, name: countryName(c), code: getCountryCallingCode(c) }))
      .sort((a, b) => a.name.localeCompare(b.name)), []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);

  const code = countries.find((x) => x.c === f.cc)?.code;
  const link = () => {
    const msg = `Hello Arbee Jets, I would like to request a private charter.\n\n` +
      `Name: ${f.first.trim()} ${f.last.trim()}\nEmail: ${f.email.trim()}\nPhone: +${code} ${f.phone.replace(/^0+/, "").trim()}\n\n` +
      `From: ${trip.from}\nTo: ${trip.to}\nTrip: ${trip.type === "round" ? "Round trip" : "One way"}\n` +
      `Depart: ${fmt(trip.depart)}\n${trip.type === "round" ? `Return: ${fmt(trip.ret)}\n` : ""}Passengers: ${trip.pax}`;
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
  };
  const submit = (e) => {
    e.preventDefault();
    if (!f.first.trim() || !f.last.trim()) return setErr("Please enter your full names and surname.");
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr("Please enter a valid email address.");
    if (f.phone.replace(/\D/g, "").length < 6) return setErr("Please enter a valid phone number.");
    setErr(""); setDone(true);
    window.open(link(), "_blank", "noopener");
  };

  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="mt">
        <button className="x" aria-label="Close" onClick={onClose}>×</button>
        {!done ? (
          <form onSubmit={submit} noValidate>
            <h3 id="mt">Almost there</h3>
            <div className="trip">
              <strong>{trip.from}</strong> to <strong>{trip.to}</strong><br />
              {fmt(trip.depart)}{trip.type === "round" ? ` to ${fmt(trip.ret)}` : " (one way)"} · {trip.pax} passenger{trip.pax > 1 ? "s" : ""}
            </div>
            <label className="mf"><span>Full names</span><input autoFocus autoComplete="given-name" value={f.first} onChange={set("first")} /></label>
            <label className="mf"><span>Surname</span><input autoComplete="family-name" value={f.last} onChange={set("last")} /></label>
            <label className="mf"><span>Email address</span><input type="email" autoComplete="email" value={f.email} onChange={set("email")} /></label>
            <div className="mf">
              <span>Phone number</span>
              <div className="phone">
                <select aria-label="Country code" value={f.cc} onChange={set("cc")}>
                  {countries.map((x) => <option key={x.c} value={x.c}>{x.name} (+{x.code})</option>)}
                </select>
                <input type="tel" autoComplete="tel-national" inputMode="tel" aria-label="Phone number" value={f.phone} onChange={set("phone")} />
              </div>
            </div>
            {err && <p className="err" role="alert">{err}</p>}
            <button className="btn gold" type="submit">Send my request</button>
          </form>
        ) : (
          <div>
            <h3>Thank you, {f.first.trim().split(" ")[0]}.</h3>
            <p className="done-p">Your trip details are ready in WhatsApp. Press send there and we will come back to you shortly.</p>
            <a className="btn gold" href={link()} target="_blank" rel="noopener noreferrer">Open WhatsApp again</a>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BookingBar() {
  const [list, setList] = useState([]);
  const [type, setType] = useState("round");
  const [pax, setPax] = useState(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [depart, setDepart] = useState("");
  const [ret, setRet] = useState("");
  const [open, setOpen] = useState(false);
  const dId = useId(), rId = useId();
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const ready = from.trim().length > 1 && to.trim().length > 1 && depart && (type === "oneway" || ret);
  const load = () => loadAirports().then(setList);

  return (
    <div className="booking">
      <div className="inner">
        <div className="pills">
          <div className="pill seg" role="group" aria-label="Trip type">
            <button type="button" className={type === "round" ? "on" : ""} onClick={() => setType("round")}>Round Trip</button>
            <button type="button" className={type === "oneway" ? "on" : ""} onClick={() => setType("oneway")}>One Way</button>
          </div>
          <div className="pill pax" role="group" aria-label="Passengers">
            <button type="button" aria-label="Fewer passengers" disabled={pax <= 1} onClick={() => setPax(pax - 1)}>−</button>
            <span aria-live="polite">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7" r="4.5" /><path d="M3 22c0-5 4-8 9-8s9 3 9 8z" /></svg>
              {pax}
            </span>
            <button type="button" aria-label="More passengers" disabled={pax >= 19} onClick={() => setPax(pax + 1)}>+</button>
          </div>
        </div>
        <form className="bar" onSubmit={(e) => { e.preventDefault(); if (ready) setOpen(true); }}>
          <AirportField label="From" ph="Origin" value={from} onChange={setFrom} list={list} onLoad={load} />
          <button type="button" className="swap" aria-label="Swap origin and destination" onClick={() => { setFrom(to); setTo(from); }}>⇄</button>
          <AirportField label="To" ph="Destination" value={to} onChange={setTo} list={list} onLoad={load} />
          <div className="field">
            <label htmlFor={dId}>Depart</label>
            <input id={dId} type="date" min={today} value={depart}
              onChange={(e) => { setDepart(e.target.value); if (ret && e.target.value > ret) setRet(""); }} />
          </div>
          <div className={`field ${type === "oneway" ? "off" : ""}`}>
            <label htmlFor={rId}>Return</label>
            <input id={rId} type="date" min={depart || today} value={ret} disabled={type === "oneway"} onChange={(e) => setRet(e.target.value)} />
          </div>
          <button className="go" type="submit" disabled={!ready} aria-label="Continue to your details">→</button>
        </form>
      </div>
      {open && <EnquiryModal trip={{ from, to, type, depart, ret, pax }} onClose={() => setOpen(false)} />}
    </div>
  );
}
