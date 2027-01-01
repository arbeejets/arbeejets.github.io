import { useEffect, useRef, useState } from "react";

/* Contact details for the quote. Uses the website's existing sendLead, so it arrives in the CRM as usual. */
export default function Enquiry({ trip, onClose }) {
  const box = useRef(null);
  const [state, setState] = useState("");
  useEffect(() => { box.current.showModal(); }, []);
  const submit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    setState("sending");
    try {
      const { sendLead } = await import("../lead.js");
      await sendLead({ ...trip, ...f });
      setState("done");
    } catch { setState("failed"); }
  };
  return (
    <dialog ref={box} className="rx-modal" onClose={onClose}>
      <button className="rx-x" onClick={onClose} aria-label="Close">×</button>
      <h2>Request a Quote</h2>
      <p className="rx-muted">{trip.from} to {trip.to}<br />{trip.type}, {trip.depart}{trip.ret ? ` to ${trip.ret}` : ""}, passengers: {trip.pax}</p>
      {state === "done" ? <p role="status">Thank you. Your enquiry has reached Arbee Jets and we’ll be in touch.</p> : (
        <form onSubmit={submit}>
          <label>Name<input name="name" required maxLength="80" autoComplete="name" /></label>
          <label>Email<input name="email" type="email" required maxLength="120" autoComplete="email" /></label>
          <label>Phone<input name="phone" type="tel" required maxLength="30" autoComplete="tel" /></label>
          <button className="rx-gold" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send enquiry"}</button>
          {state === "failed" && <p role="alert">Your enquiry could not be sent. Please try again or email info@arbeejets.co.za.</p>}
        </form>
      )}
    </dialog>
  );
}
