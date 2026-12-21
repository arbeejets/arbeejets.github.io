import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
        placeholder={ph} maxLength={100} value={value}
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
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hp, setHp] = useState("");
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
  const submit = async (e) => {
    e.preventDefault();
    if (!f.first.trim() || !f.last.trim()) return setErr("Please enter your full names and surname.");
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr("Please enter a valid email address.");
    if (f.phone.replace(/\D/g, "").length < 6) return setErr("Please enter a valid phone number.");
    setErr("");
    if (hp) { setDone(true); return; } /* hidden field filled in: a bot, so pretend it worked */
    setSending(true);
    try {
      const { sendLead } = await import("./lead.js");
      await sendLead({
        name: `${f.first.trim()} ${f.last.trim()}`,
        email: f.email.trim(),
        phone: `+${code} ${f.phone.replace(/^0+/, "").trim()}`,
        from: trip.from.trim(), to: trip.to.trim(),
        type: trip.type === "round" ? "Round trip" : "One way",
        depart: fmt(trip.depart), ret: trip.type === "round" ? fmt(trip.ret) : "", pax: trip.pax,
      });
      setDone(true);
    } catch {
      setFailed(true);
      setErr("We couldn’t send your request just now. Please try again, or contact us on WhatsApp.");
    }
    setSending(false);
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
            <label className="mf"><span>Full names</span><input autoFocus autoComplete="given-name" maxLength={60} value={f.first} onChange={set("first")} /></label>
            <label className="mf"><span>Surname</span><input autoComplete="family-name" maxLength={60} value={f.last} onChange={set("last")} /></label>
            <label className="mf"><span>Email address</span><input type="email" autoComplete="email" maxLength={120} value={f.email} onChange={set("email")} /></label>
            <div className="mf">
              <span>Phone number</span>
              <div className="phone">
                <select aria-label="Country code" value={f.cc} onChange={set("cc")}>
                  {countries.map((x) => <option key={x.c} value={x.c}>{x.name} (+{x.code})</option>)}
                </select>
                <input type="tel" autoComplete="tel-national" inputMode="tel" aria-label="Phone number" maxLength={25} value={f.phone} onChange={set("phone")} />
              </div>
            </div>
            {err && <p className="err" role="alert">{err}</p>}
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="company" value={hp} onChange={(e) => setHp(e.target.value)} />
            <button className="btn gold" type="submit" disabled={sending}>{sending ? "Sending…" : "Send my request"}</button>
            {failed && <a className="btn" style={{ marginTop: 10, display: "block" }} href={link()} target="_blank" rel="noopener noreferrer">Message us on WhatsApp instead</a>}
          </form>
        ) : (
          <div>
            <h3>Thank you, {f.first.trim().split(" ")[0]}.</h3>
            <p className="done-p">Your request has been sent to the Arbee Jets sales team. We will be in touch with you shortly.</p>
            <button className="btn gold" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}

const pad = (n) => String(n).padStart(2, "0");
const CHEV = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>;

function Month({ y, m, today, depart, ret, end, onPick, onHover }) {
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; /* weeks start on Monday */
  const n = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(lead).fill(0), ...Array.from({ length: n }, (_, i) => i + 1)];
  const range = depart && end && end > depart;
  return (
    <div className="mon">
      <h4>{new Date(y, m, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h4>
      <div className="dow">{["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d}>{d}</span>)}</div>
      <div className="days">
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const k = `${y}-${pad(m + 1)}-${pad(d)}`;
          const st = k === depart, en = k === ret;
          const band = range && k > depart && k < end ? " in" : range && k === depart ? " bs" : range && k === end ? " be" : "";
          return (
            <div key={i} className={`cell${band}`}>
              <button type="button" disabled={k < today} className={st || en ? "sel" : ""}
                aria-pressed={st || en} aria-label={new Date(k + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                onClick={() => onPick(k)} onMouseEnter={() => onHover(k)}>{d}</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DatePicker({ depart, ret, oneWay, today, step, setStep, onChange, onClose }) {
  const ref = useRef(null);
  const [ty, tm] = today.split("-").map(Number);
  const [by, bm] = depart ? depart.split("-").map(Number) : [ty, tm];
  const [view, setView] = useState({ y: by, m: bm - 1 });
  const [hover, setHover] = useState("");
  useEffect(() => {
    const down = (e) => { if (ref.current && !ref.current.contains(e.target) && !e.target.closest(".datef")) onClose(); };
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", esc); };
  }, [onClose]);

  const pick = (d) => {
    if (oneWay) { onChange(d, ""); onClose(); return; }
    if (step === "depart" || !depart || d < depart) { onChange(d, ""); setStep("return"); return; }
    onChange(depart, d);
  };
  const shift = (n) => { const x = new Date(view.y, view.m + n, 1); setView({ y: x.getFullYear(), m: x.getMonth() }); };
  const next = new Date(view.y, view.m + 1, 1);
  const end = ret || (!oneWay && step === "return" && depart ? hover : "");
  const atStart = view.y === ty && view.m === tm - 1;
  const box = (id, label, val) => (
    <button type="button" className={`dp-box ${step === id ? "on" : ""}`} onClick={() => setStep(id)}>
      <small>{label}</small><span>{val ? fmt(val) : "Select"}</span>
    </button>
  );
  return (
    <div className="dp" ref={ref} role="dialog" aria-label="Choose travel dates" onMouseLeave={() => setHover("")}>
      <div className="dp-head">
        {box("depart", "Depart", depart)}
        {!oneWay && box("return", "Return", ret)}
        <button type="button" className="dp-done" onClick={onClose}>Done</button>
      </div>
      <div className="dp-body">
        <Month y={view.y} m={view.m} today={today} depart={depart} ret={ret} end={end} onPick={pick} onHover={setHover} />
        <Month y={next.getFullYear()} m={next.getMonth()} today={today} depart={depart} ret={ret} end={end} onPick={pick} onHover={setHover} />
        <div className="dp-nav">
          <button type="button" aria-label="Previous month" disabled={atStart} onClick={() => shift(-1)}>‹</button>
          <button type="button" aria-label="Next month" onClick={() => shift(1)}>›</button>
        </div>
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
  const [dp, setDp] = useState(false);
  const [step, setStep] = useState("depart");
  const closeDp = useCallback(() => setDp(false), []);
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
          <button type="button" className={`datef ${dp && step === "depart" ? "act" : ""}`} onClick={() => { setStep("depart"); setDp(true); }}>
            <span className="lbl">Depart</span>
            <span className={`val ${depart ? "" : "ph"}`}>{depart ? fmt(depart) : "Select"}</span>{CHEV}
          </button>
          <button type="button" className={`datef ${type === "oneway" ? "off" : ""} ${dp && step === "return" ? "act" : ""}`} disabled={type === "oneway"}
            onClick={() => { setStep(depart ? "return" : "depart"); setDp(true); }}>
            <span className="lbl">Return</span>
            <span className={`val ${ret ? "" : "ph"}`}>{ret ? fmt(ret) : "Select"}</span>{CHEV}
          </button>
          <button className="go" type="submit" disabled={!ready} aria-label="Continue to your details">→</button>
          {dp && <DatePicker depart={depart} ret={ret} oneWay={type === "oneway"} today={today} step={step} setStep={setStep}
            onChange={(d, r) => { setDepart(d); setRet(r); }} onClose={closeDp} />}
        </form>
      </div>
      {open && createPortal(<EnquiryModal trip={{ from, to, type, depart, ret, pax }} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}
