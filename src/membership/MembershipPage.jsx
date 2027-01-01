import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { getCountries, getCountryCallingCode } from "libphonenumber-js/min";
import { PRICES, money, joiningFee, cleanCode } from "./pricing.js";

/* ---------- Things you may want to edit ---------- */

/* Optional secure payment links. When a link is filled in, the thank-you screen shows a "Pay now" button.
   Each amount needs its own link: full price and 15% referral price, in each currency. */
const PAY_LINKS = { ZAR: { 0: "", 15: "" }, USD: { 0: "", 15: "" } };

const PLAN = {
  name: "12-Month Membership", short: "12-Month",
  perks: [
    "VIP airport escorting and protection, arranged through licensed security partners",
    "Access to our luxury vehicle rental partners",
    "Invitations to private networking events",
    "Dedicated member line to the Arbee Jets team",
  ],
};

const BENEFITS = [
  { icon: "shield", title: "VIP escorting and protection", text: "Be met at the aircraft door and escorted through the airport, with close protection arranged through licensed, vetted security partners wherever you land." },
  { icon: "car", title: "Luxury vehicle rentals", text: "Premium and exotic vehicles waiting on arrival, delivered to the airport or your hotel, with a chauffeur if you prefer." },
  { icon: "star", title: "Private networking events", text: "Invitation-only gatherings for members and their guests, bringing together people in aviation, business and luxury lifestyle." },
];

/* ---------- Helpers ---------- */

const WHATSAPP = "27827955194";
const NAV = [["/", "Home"], ["/#about", "About us"], ["/#services", "Our services"], ["/aircraft/range-explorer/", "Range explorer"], ["/membership/", "Membership"], ["/#contact", "Contact us"]];
const goTo = (href) => { window.location.href = href; };
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (c) => { try { return regionNames.of(c) || c; } catch { return c; } };

/* A partner can share arbeejets.co.za/membership/?ref=THEIRCODE and the code fills in automatically */
const readRef = () => {
  try { return cleanCode(new URLSearchParams(window.location.search).get("ref")); }
  catch { return ""; }
};
const readCur = () => (new URLSearchParams(window.location.search).get("cur")?.toUpperCase() === "USD" ? "USD" : "ZAR");

function CurrencyPicker({ cur, setCur }) {
  return (
    <div className="mb-cur" role="group" aria-label="Payment currency">
      <span>Pay in</span>
      {Object.keys(PRICES).map((c) => (
        <button type="button" key={c} className={c === cur ? "on" : ""} aria-pressed={c === cur} onClick={() => setCur(c)}>{c}</button>
      ))}
    </div>
  );
}

const ICONS = {
  shield: <path d="M12 2.5l8 3v6c0 5-3.4 9.2-8 10.9-4.6-1.7-8-5.9-8-10.9v-6z" />,
  car: <><path d="M3 16v-3.2l2-5.3h14l2 5.3V16M3 16h18M3 16v2.5h3V16M18 16v2.5h3V16" /><circle cx="7.5" cy="13.2" r="1" /><circle cx="16.5" cy="13.2" r="1" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
};

function Bg({ src }) {
  const [ok, setOk] = useState(true);
  return (
    <div className="mb-bg" style={ok ? { backgroundImage: `url(${src})` } : undefined}>
      <img src={src} alt="" hidden onError={() => setOk(false)} />
    </div>
  );
}

function MHeader() {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [logoOk, setLogoOk] = useState(true);
  useEffect(() => {
    const f = () => setSolid(window.scrollY > 40);
    f(); window.addEventListener("scroll", f);
    return () => window.removeEventListener("scroll", f);
  }, []);
  return (
    <header className={`header ${solid ? "solid" : ""}`}>
      <button className="logo" onClick={() => goTo("/")} aria-label="Arbee Jets home">
        {logoOk ? <img src="/images/logo.png" alt="Arbee Jets" onError={() => setLogoOk(false)} /> : <span className="wordmark">Arbee Jets</span>}
      </button>
      <div className="hnav-right">
        <nav className={open ? "open" : ""}>
          {NAV.map(([href, label]) => <button key={href} onClick={() => goTo(href)}>{label}</button>)}
        </nav>
        <a className="rq-btn" href="/request-a-quote/">Request a Quote</a>
        <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
      </div>
    </header>
  );
}

function JoinModal({ cur, setCur, refCode, onClose }) {
  const [f, setF] = useState({ first: "", last: "", email: "", cc: "ZA", phone: "", ref: refCode });
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [checked, setChecked] = useState("");
  const [codeMsg, setCodeMsg] = useState("");
  const [hp, setHp] = useState("");
  const countries = useMemo(() =>
    getCountries().map((c) => ({ c, name: countryName(c), code: getCountryCallingCode(c) })).sort((a, b) => a.name.localeCompare(b.name)), []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const code = countries.find((x) => x.c === f.cc)?.code;
  const ref = cleanCode(f.ref);
  const fee = joiningFee(cur, discount);

  /* Looks the code up shortly after typing stops, so the client sees their price before applying */
  useEffect(() => {
    setDiscount(0); setChecked(""); setCodeMsg("");
    if (ref.length < 8) return;
    let live = true;
    const t = setTimeout(async () => {
      try {
        const { checkCode } = await import("../lead.js");
        const c = await checkCode(ref);
        if (!live) return;
        if (!c) return setCodeMsg("We don’t recognise this code.");
        if (c.used) return setCodeMsg("This code has already been used.");
        setDiscount(c.discount); setChecked(ref);
        setCodeMsg(c.discount ? `${c.discount}% off your joining fee.` : "Referral code accepted.");
      } catch { if (live) setCodeMsg("We’ll check this code when you submit."); }
    }, 500);
    return () => { live = false; clearTimeout(t); };
  }, [ref]);

  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);

  const wa = () => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hello Arbee Jets, I would like to apply for the ${PLAN.name}, paying in ${cur}.${ref ? ` Referral code: ${ref}.` : ""}`)}`;

  const submit = async (e) => {
    e.preventDefault();
    if (!f.first.trim() || !f.last.trim()) return setErr("Please enter your full names and surname.");
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr("Please enter a valid email address.");
    if (f.phone.replace(/\D/g, "").length < 6) return setErr("Please enter a valid phone number.");
    setErr("");
    if (hp) { setDone(true); return; }
    setSending(true);
    try {
      const { sendMembership } = await import("../lead.js");
      const result = await sendMembership({
        plan: PLAN.name, planShort: PLAN.short, currency: cur,
        name: `${f.first.trim()} ${f.last.trim()}`, email: f.email.trim(),
        phone: `+${code} ${f.phone.replace(/^0+/, "").trim()}`,
        ref,
      });
      setDiscount(result.discount);
      setDone(true);
    } catch (x) {
      if (x.message === "bad-code") setErr("This referral code is not valid or has already been used. Correct it or clear the field to continue.");
      else {
        setFailed(true);
        setErr("We couldn’t send your application just now. Please try again, or contact us on WhatsApp.");
      }
    }
    setSending(false);
  };

  return createPortal(
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="mb-mt">
        <button className="x" aria-label="Close" onClick={onClose}>×</button>
        {!done ? (
          <form onSubmit={submit} noValidate>
            <h3 id="mb-mt">Apply for membership</h3>
            <CurrencyPicker cur={cur} setCur={setCur} />
            <div className="trip"><strong>{PLAN.name}</strong><br />Joining fee: {discount > 0 && <s>{money(cur, PRICES[cur].joining)}</s>} {money(cur, fee)}, first 12 months included<br />Then {money(cur, PRICES[cur].renewal)} every 12 months</div>
            <label className="mf"><span>Full names</span><input autoFocus autoComplete="given-name" maxLength={60} value={f.first} onChange={set("first")} /></label>
            <label className="mf"><span>Surname</span><input autoComplete="family-name" maxLength={60} value={f.last} onChange={set("last")} /></label>
            <label className="mf"><span>Email address</span><input type="email" autoComplete="email" maxLength={120} value={f.email} onChange={set("email")} /></label>
            <div className="mf">
              <span>Phone number</span>
              <div className="phone">
                <select aria-label="Country code" value={f.cc} onChange={set("cc")}>
                  {countries.map((x) => <option key={x.c} value={x.c}>{x.name} (+{x.code})</option>)}
                </select>
                <input type="tel" inputMode="tel" autoComplete="tel-national" aria-label="Phone number" maxLength={25} value={f.phone} onChange={set("phone")} />
              </div>
            </div>
            <label className="mf"><span>Referral code (optional)</span><input maxLength={30} value={f.ref} onChange={set("ref")} placeholder="If a partner gave you a code" /></label>
            {codeMsg && <p className={`mb-codemsg ${checked ? "ok" : ""}`} role="status">{codeMsg}</p>}
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="company" value={hp} onChange={(e) => setHp(e.target.value)} />
            {err && <p className="err" role="alert">{err}</p>}
            <button className="btn gold" type="submit" disabled={sending}>{sending ? "Sending…" : "Submit application"}</button>
            {failed && <a className="btn" style={{ marginTop: 10, display: "block" }} href={wa()} target="_blank" rel="noopener noreferrer">Message us on WhatsApp instead</a>}
          </form>
        ) : (
          <div>
            <h3>Thank you, {f.first.trim().split(" ")[0]}.</h3>
            <p className="done-p">We have received your application for the {PLAN.name}. Your joining fee is {money(cur, fee)}. A member of the Arbee Jets team will contact you shortly to confirm your details and send your secure payment information.</p>
            {PAY_LINKS[cur][discount]
              ? <a className="btn gold" href={PAY_LINKS[cur][discount]} target="_blank" rel="noopener noreferrer">Pay now ({money(cur, fee)})</a>
              : <button className="btn gold" onClick={onClose}>Close</button>}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default function MembershipPage() {
  const refCode = useMemo(readRef, []);
  const [cur, setCur] = useState(readCur);
  const [joining, setJoining] = useState(false);
  const p = PRICES[cur];
  const closeJoin = useCallback(() => setJoining(false), []);

  return (
    <>
      <MHeader />
      <section className="mb-hero">
        <Bg src="/images/hero-global-flight.jpg" />
        <div className="mb-shade" />
        <div className="mb-inner">
          <p className="mb-eyebrow">The Arbee Jets Membership</p>
          <h1>Access that goes beyond the aircraft.</h1>
          <p className="mb-lead">Private escorting, luxury vehicles and invitation-only events for clients who fly privately. Reserved for a small circle of members.</p>
          <div className="btns">
            <button className="btn solid" onClick={() => document.getElementById("plans")?.scrollIntoView({ behavior: "smooth" })}>View membership</button>
            <button className="btn" onClick={() => document.getElementById("benefits")?.scrollIntoView({ behavior: "smooth" })}>What’s included</button>
          </div>
          {refCode && <p className="mb-ref">Referral code <strong>{refCode}</strong> will be added to your application</p>}
        </div>
      </section>

      <section id="benefits" className="mb-sec mb-benefits">
        <div className="wrap">
          <h2>Members-only access</h2>
          <p className="lead">Three benefits our regular clients do not have, arranged through our vetted partners.</p>
          <div className="mb-grid3">
            {BENEFITS.map((b) => (
              <article className="mb-card" key={b.title}>
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[b.icon]}</svg>
                <h3>{b.title}</h3>
                <p>{b.text}</p>
              </article>
            ))}
          </div>
          <p className="mb-note"><strong>Please note:</strong> membership does not include flights. Every charter is quoted separately by Arbee Jets and paid for as usual. Membership gives you access to the benefits above.</p>
        </div>
      </section>

      <section id="plans" className="mb-sec mb-plans">
        <div className="wrap">
          <h2>Your membership</h2>
          <p className="lead">One membership, payable in South African Rand or US Dollars.</p>
          <CurrencyPicker cur={cur} setCur={setCur} />
          <article className="mb-plan feat mb-single">
            <h3>{PLAN.name}</h3>
            <p className="mb-price">{money(cur, p.joining)}</p>
            <p className="mb-per">Joining fee, including your first 12 months free.<br />Thereafter {money(cur, p.renewal)} every 12 months.</p>
            <ul>{PLAN.perks.map((x) => <li key={x}>{x}</li>)}</ul>
            <button className="btn solid" onClick={() => setJoining(true)}>Apply now</button>
          </article>
        </div>
      </section>

      <section className="mb-sec mb-how">
        <div className="wrap">
          <h2>How it works</h2>
          <ol className="mb-steps">
            <li><b>1</b><span>Apply</span><p>Choose your currency and tell us who you are. If a partner gave you a referral code, add it.</p></li>
            <li><b>2</b><span>We confirm</span><p>Our team contacts you personally to confirm your details and send secure payment information.</p></li>
            <li><b>3</b><span>Welcome aboard</span><p>Your membership starts and your member line opens. Request a flight quote whenever you are ready.</p></li>
          </ol>
          <p className="mb-fine">Memberships are personal and non-transferable and are subject to the Arbee Jets membership terms. Benefits are delivered through third-party partners and are subject to availability. Vehicle rentals, flights and event guest costs beyond those stated are charged separately.</p>
        </div>
      </section>

      <footer>
        <div className="wrap foot-grid">
          <div><h4>Who we are</h4><p>Arbee Jets is an independent aircraft acquisition and private charter company. We connect global buyers with exceptional aircraft, sellers with the right buyers, and travellers with the right flight, within South Africa, across Africa and around the world.</p></div>
          <div><h4>Contact</h4>
            <p><a href="tel:+27827955194">+27 (82) 795 5194</a></p>
            <p><a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">WhatsApp +27 82 795 5194</a></p>
            <p><a href="mailto:info@arbeejets.co.za">info@arbeejets.co.za</a></p></div>
          <div><h4>Explore</h4>{NAV.map(([href, label]) => <p key={href}><a href={href}>{label}</a></p>)}</div>
        </div>
        <p className="copy">© {new Date().getFullYear()} Arbee Jets. All rights reserved.</p>
      </footer>

      {joining && <JoinModal cur={cur} setCur={setCur} refCode={refCode} onClose={closeJoin} />}
    </>
  );
}
