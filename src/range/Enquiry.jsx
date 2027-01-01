import { useState } from "react";
import { codes } from "./airports.js";

/* Uses the website's existing sendLead, so enquiries arrive in the CRM like any other */
export default function Enquiry({ from, to, selected }) {
  const [state, setState] = useState("");
  const label = (a) => (a ? `${a.name} (${codes(a)})` : "");
  const submit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    setState("sending");
    try {
      const { sendLead } = await import("../lead.js");
      const craft = selected.map((a) => a.name).join(", ");
      await sendLead({ ...f, type: `One way (Range Explorer${craft ? `: ${craft}` : ""})` });
      setState("done");
    } catch { setState("failed"); }
  };
  if (state === "done") return <p role="status">Thank you. Your enquiry has reached Arbee Jets and we’ll be in touch.</p>;
  return (
    <form className="rx-form" onSubmit={submit}>
      <label>From<input name="from" required maxLength="120" key={from?.id} defaultValue={label(from)} /></label>
      <label>To<input name="to" required maxLength="120" key={to?.id} defaultValue={label(to)} /></label>
      <label>Departure date<input name="depart" type="date" required min={new Date().toISOString().slice(0, 10)} /></label>
      <label>Passengers<input name="pax" type="number" min="1" max="200" required defaultValue="2" /></label>
      <label>Name<input name="name" required maxLength="80" autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required maxLength="120" autoComplete="email" /></label>
      <label>Phone<input name="phone" type="tel" required maxLength="30" autoComplete="tel" /></label>
      <button className="btn gold" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send charter enquiry"}</button>
      {state === "failed" && <p role="alert">Your enquiry could not be sent. Please try again or email info@arbeejets.co.za.</p>}
    </form>
  );
}
