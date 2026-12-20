import { useEffect, useState } from "react";
import BookingBar from "./BookingBar.jsx";

const WHATSAPP = "27827955194";

/* Drop your photos into /public/images using these names (see README). */
const IMG = {
  logo: "/images/logo.png",
  hero1: "/images/hero-jet-sunset.jpg",
  hero2: "/images/hero-handshake-tarmac.jpg",
  hero3: "/images/hero-global-flight.jpg",
  hero4: "/images/hero-private-charter.jpg",
  about: "/images/about-cockpit.jpg",
};

const SLIDES = [
  { img: IMG.hero1, title: "Welcome to Arbee Jets", text: "An independent aircraft acquisition company connecting global buyers with exceptional aircraft, with private charter flights arranged worldwide." },
  { img: IMG.hero2, title: "Sell your aircraft", text: "Individual owner or dealership, we find the right buyer for your aircraft, quietly and efficiently.", mode: "seller", btn: "Find a buyer" },
  { img: IMG.hero4, title: "Private charter", text: "Fly privately within South Africa, across Africa or internationally. Tell us where and when, and we arrange the flight.", mode: "charter", btn: "Request a charter" },
  { img: IMG.hero3, title: "Your aircraft, found", text: "Through our worldwide network of dealers, we locate the aircraft that matches your needs." },
];

const NAV = [["home", "Home"], ["about", "About us"], ["services", "Our services"], ["contact", "Contact us"]];

const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

function Photo({ src, className = "", children }) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`photo ${className}`} style={ok ? { backgroundImage: `url(${src})` } : undefined}>
      <img src={src} alt="" hidden onError={() => setOk(false)} />
      {children}
    </div>
  );
}

function Header({ onQuote }) {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [logoOk, setLogoOk] = useState(true);
  useEffect(() => {
    const f = () => setSolid(window.scrollY > 40);
    f(); window.addEventListener("scroll", f);
    return () => window.removeEventListener("scroll", f);
  }, []);
  const nav = (id) => { setOpen(false); go(id); };
  return (
    <header className={`header ${solid ? "solid" : ""}`}>
      <button className="logo" onClick={() => nav("home")} aria-label="Arbee Jets home">
        {logoOk
          ? <img src={IMG.logo} alt="Arbee Jets" onError={() => setLogoOk(false)} />
          : <span className="wordmark">Arbee Jets</span>}
      </button>
      <div className="hright">
        <nav className={open ? "open" : ""}>
          {NAV.map(([id, label]) => <button key={id} onClick={() => nav(id)}>{label}</button>)}
        </nav>
        <button className="quote-btn" onClick={() => { setOpen(false); onQuote(); }}>Request a Quote</button>
        <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
      </div>
    </header>
  );
}

function QuoteOverlay({ onClose }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === "Escape" && !document.querySelector(".dp, .modal-bg")) onClose(); };
    document.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="quote-ov" role="dialog" aria-modal="true" aria-labelledby="quote-title">
      <Photo src={IMG.hero1} className="q-bg s0"><div className="shade q-shade" /></Photo>
      <button className="q-x" aria-label="Close" onClick={onClose}>×</button>
      <div className="q-copy">
        <h2 id="quote-title">Request a Quote</h2>
        <p>Please fill out the form below to get connected with the Arbee Jets Sales Team.<br />
          Private jet charter costs are subject to various factors and start at <em>R50,000 per hour</em>.</p>
      </div>
      <BookingBar />
    </div>
  );
}

function Hero({ onChoose }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 7000);
    return () => clearInterval(t);
  }, []);
  return (
    <section id="home" className="hero">
      <div className="slides">
      {SLIDES.map((s, n) => (
        <Photo key={n} src={s.img} className={`slide s${n} ${n === i ? "on" : ""}`}>
          <div className="shade" />
          <div className="slide-copy">
            <h1>{s.title}</h1>
            <p>{s.text}</p>
            <div className="btns">
              <button className="btn solid" onClick={() => go("services")}>Our services</button>
              {s.mode
                ? <button className="btn" onClick={() => onChoose(s.mode)}>{s.btn}</button>
                : <button className="btn" onClick={() => go("contact")}>Contact us</button>}
            </div>
          </div>
        </Photo>
      ))}
      <div className="dots">
        {SLIDES.map((_, n) => <button key={n} className={n === i ? "on" : ""} aria-label={`Slide ${n + 1}`} onClick={() => setI(n)} />)}
      </div>
    </div>
      <BookingBar />
    </section>
  );
}

function Services({ onChoose }) {
  return (
    <section id="services" className="section services">
      <div className="wrap">
        <h2>Our services</h2>
        <p className="lead">Buying, selling or flying, we connect you with the right aircraft through our global network.</p>
        <div className="svc-grid">
          <article>
            <h3>Aircraft acquisition</h3>
            <p className="who">For buyers</p>
            <p>Tell us what you need and we do the searching. We tap into aircraft dealers around the world to locate, shortlist and negotiate the aircraft that fits your mission and budget.</p>
            <ul>
              <li>Needs and budget consultation</li>
              <li>Global dealer sourcing</li>
              <li>Shortlisting and comparison</li>
              <li>Negotiation support through to purchase</li>
            </ul>
            <button className="btn dark" onClick={() => onChoose("buyer")}>Find my aircraft</button>
          </article>
          <article>
            <h3>Aircraft sales</h3>
            <p className="who">For sellers and dealerships</p>
            <p>Selling an aircraft? We find you a suitable, qualified buyer through our network of buyers and dealers, so your aircraft reaches the right people without the noise.</p>
            <ul>
              <li>Discreet market introduction</li>
              <li>Qualified buyer matching</li>
              <li>Worldwide dealer reach</li>
              <li>Guidance from enquiry to handover</li>
            </ul>
            <button className="btn dark" onClick={() => onChoose("seller")}>Find a buyer</button>
          </article>
          <article>
            <h3>Private charter</h3>
            <p className="who">For travellers</p>
            <p>Need to fly privately? Tell us where and when, and we arrange your flight with licensed charter operators, within South Africa, across Africa or internationally.</p>
            <ul>
              <li>Charters within South Africa and Africa</li>
              <li>International flights</li>
              <li>Quotes tailored to your trip</li>
              <li>One point of contact from request to landing</li>
            </ul>
            <button className="btn dark" onClick={() => onChoose("charter")}>Request a charter</button>
          </article>
        </div>
      </div>
    </section>
  );
}

/* Add your real partners here. Logos go in /public/images/partners/ (PNG with a transparent background).
   The strip stays hidden while this list is empty. If a logo file is missing, the company name is shown as text. */
const PARTNERS = [
  // { name: "Company name", logo: "/images/partners/company-name.png", url: "https://www.company.com" },
];

function PartnerLogo({ p }) {
  const [ok, setOk] = useState(Boolean(p.logo));
  const inner = ok
    ? <img src={p.logo} alt={p.name} onError={() => setOk(false)} />
    : <span className="p-name">{p.name}</span>;
  return p.url
    ? <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={p.name}>{inner}</a>
    : inner;
}

function Partners() {
  if (!PARTNERS.length) return null;
  return (
    <section className="partners" aria-label="Our partners">
      <div className="wrap">
        <p className="p-label">Our partners</p>
        <ul>
          {PARTNERS.map((p) => <li key={p.name}><PartnerLogo p={p} /></li>)}
        </ul>
      </div>
    </section>
  );
}

function About() {
  return (
    <section id="about" className="section about">
      <div className="wrap about-grid">
        <Photo src={IMG.about} className="about-img" />
        <div>
          <h2>About us</h2>
          <p className="lead">Independent by design. Connected everywhere.</p>
          <p>Arbee Jets is an independent aircraft acquisition company. We do not own aircraft or hangars, which means we have no stock to push. Our only job is matching you with the right aircraft, the right buyer or the right flight.</p>
          <p>Through our relationships with aircraft dealers and licensed charter operators across the globe, we can source from a far wider market than any single seller offers. Whether you are buying your first aircraft, selling one from a fleet, or need a private charter within South Africa, across Africa or internationally, you get honest advice and a direct line to the people who make it happen.</p>
          <div className="values">
            <div><strong>Independent</strong><span>No inventory, no bias.</span></div>
            <div><strong>Global</strong><span>Dealers on every continent.</span></div>
            <div><strong>Personal</strong><span>One point of contact.</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}

const BUYER_STEPS = [
  { key: "name", q: "What is your name?", ph: "Full name", type: "text", btn: "Continue" },
  { key: "budget", q: "What is your budget?", ph: "e.g. USD 2,500,000", type: "text", btn: "Continue" },
  { key: "location", q: "Where in the world do you live?", ph: "City and country", type: "text", btn: "Send to Arbee Jets" },
];

const CHARTER_STEPS = [
  { key: "route", q: "Where would you like to fly from and to?", ph: "e.g. Johannesburg to Cape Town", type: "text", btn: "Continue" },
  { key: "dates", q: "When are you flying, and how many passengers?", ph: "e.g. 12 March, 4 passengers", type: "text", btn: "Continue" },
  { key: "name", q: "What is your name?", ph: "Full name", type: "text", btn: "Send to Arbee Jets" },
];

const SELLER_STEPS = [
  { key: "name", q: "What is your name?", ph: "Full name", type: "text", btn: "Continue" },
  { key: "aircraft", q: "What aircraft are you selling?", ph: "e.g. 2015 Cessna Citation CJ3", type: "text", btn: "Continue" },
  { key: "location", q: "Where in the world do you live?", ph: "City and country", type: "text", btn: "Send to Arbee Jets" },
];

function Contact({ mode }) {
  const STEPS = mode === "seller" ? SELLER_STEPS : mode === "charter" ? CHARTER_STEPS : BUYER_STEPS;
  const [step, setStep] = useState(0);
  const [vals, setVals] = useState({ name: "", budget: "", aircraft: "", route: "", dates: "", location: "" });
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");

  const msg = () =>
    mode === "seller"
      ? `Hello Arbee Jets, I would like to sell an aircraft.\n\nName: ${vals.name}\nAircraft: ${vals.aircraft}\nLocation: ${vals.location}`
      : mode === "charter"
      ? `Hello Arbee Jets, I would like to request a private charter.\n\nName: ${vals.name}\nRoute: ${vals.route}\nDate and passengers: ${vals.dates}`
      : `Hello Arbee Jets, I would like to enquire about an aircraft.\n\nName: ${vals.name}\nBudget: ${vals.budget}\nLocation: ${vals.location}`;

  const link = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg())}`;

  const submit = (e) => {
    e.preventDefault();
    const s = STEPS[step];
    if (!vals[s.key].trim()) { setErr("Please answer to continue."); return; }
    setErr("");
    if (step < STEPS.length - 1) { setStep(step + 1); return; }
    setDone(true);
    window.open(link, "_blank", "noopener");
  };

  return (
    <section id="contact" className="section contact">
      <div className="wrap contact-wrap">
        <h2>Contact us</h2>
        <p className="lead">Three quick questions and we will take it from there.</p>
        <div className="flow">
          {!done ? (
            <form key={step} onSubmit={submit} className="q">
              <div className="progress" aria-hidden="true">
                {STEPS.map((_, n) => <i key={n} className={n <= step ? "on" : ""} />)}
              </div>
              <label htmlFor="ans">{STEPS[step].q}</label>
              <input id="ans" autoFocus={step > 0} type={STEPS[step].type} placeholder={STEPS[step].ph}
                value={vals[STEPS[step].key]}
                onChange={(e) => setVals({ ...vals, [STEPS[step].key]: e.target.value })} />
              {err && <p className="err" role="alert">{err}</p>}
              <button className="btn gold" type="submit">{STEPS[step].btn}</button>
            </form>
          ) : (
            <div className="q thanks">
              <h3>Thank you, {vals.name.split(" ")[0]}.</h3>
              <p>Your details are ready in WhatsApp. Press send there and we will be in touch shortly.</p>
              <a className="btn gold" href={link} target="_blank" rel="noopener noreferrer">Open WhatsApp again</a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer>
      <div className="wrap foot-grid">
        <div>
          <h4>Who we are</h4>
          <p>Arbee Jets is an independent aircraft acquisition company connecting global buyers with exceptional aircraft, and sellers with the right buyers.</p>
        </div>
        <div>
          <h4>Contact</h4>
          <p><a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">WhatsApp +27 82 795 5194</a></p>
          <p><a href="mailto:info@arbeejets.co.za">info@arbeejets.co.za</a></p>
        </div>
        <div>
          <h4>Explore</h4>
          {NAV.map(([id, l]) => <p key={id}><a href={`#${id}`} onClick={(e) => { e.preventDefault(); go(id); }}>{l}</a></p>)}
        </div>
      </div>
      <p className="copy">© {new Date().getFullYear()} Arbee Jets. All rights reserved.</p>
    </footer>
  );
}

export default function App() {
  const [mode, setMode] = useState("buyer");
  const [quote, setQuote] = useState(false);
  const choose = (m) => { setMode(m); setTimeout(() => go("contact"), 50); };
  return (<><Header onQuote={() => setQuote(true)} /><Hero onChoose={choose} /><Services onChoose={choose} /><Partners /><About /><Contact key={mode} mode={mode} /><Footer />{quote && <QuoteOverlay onClose={() => setQuote(false)} />}</>);
}
