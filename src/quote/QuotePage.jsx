import { useEffect, useState } from "react";
import BookingBar from "../BookingBar.jsx";

/* The same four photos as the home page slideshow */
const PHOTOS = ["/images/hero-jet-sunset.jpg", "/images/hero-handshake-tarmac.jpg", "/images/hero-private-charter.jpg", "/images/hero-global-flight.jpg"];
const NAV = [["/", "Home"], ["/#about", "About us"], ["/#services", "Our services"], ["/aircraft/range-explorer/", "Range explorer"], ["/membership/", "Membership"], ["/#contact", "Contact us"]];
const goTo = (href) => { window.location.href = href; };

function Slide({ src, n, on }) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`photo slide s${n} ${on ? "on" : ""}`} style={ok ? { backgroundImage: `url(${src})` } : undefined}>
      <img src={src} alt="" hidden onError={() => setOk(false)} />
      <div className="shade qp-shade" />
    </div>
  );
}

function QHeader() {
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

export default function QuotePage() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % PHOTOS.length), 7000);
    return () => clearInterval(t);
  }, []);
  return (
    <>
      <QHeader />
      <section className="hero">
        <div className="slides">
          {PHOTOS.map((src, n) => <Slide key={src} src={src} n={n} on={n === i} />)}
          <div className="qp-copy">
            <h1>Request a Quote</h1>
            <p>
              Please fill out the form below to get connected with the Arbee Jets Sales Team.<br />
              Private jet charter costs are subject to various factors and start at <em>R50,000 per hour</em>.
            </p>
          </div>
        </div>
        <BookingBar />
      </section>
    </>
  );
}
