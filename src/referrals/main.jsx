/* Private team page: create referral codes, send them to CFS and track the CFS fee.
   The database rules (firestore.referrals.rules) are what keep it private. */
import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, doc, getDocs, getFirestore, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { FIREBASE } from "../crm/config.js";

const FIRST = 25, NEXT = 100, FEE = 10000; // FEE: rand, per paying client, whichever currency they pay in
const app = getApps().length ? getApp() : initializeApp(FIREBASE);
const db = getFirestore(app);
const auth = getAuth(app);
const ABC = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O or 1/I/L

function randomChars(n) {
  let out = "";
  while (out.length < n) {
    const [b] = crypto.getRandomValues(new Uint8Array(1));
    if (b < 248) out += ABC[b % ABC.length];
  }
  return out;
}

async function createBatch(expected) {
  await runTransaction(db, async (tx) => {
    const meta = doc(db, "referralMeta", "state");
    const snap = await tx.get(meta);
    const done = snap.exists() ? snap.data().batches : 0;
    if (done !== expected) throw new Error("Already created. Refresh the page.");
    const batch = done + 1;
    for (let i = 0; i < (batch === 1 ? FIRST : NEXT); i++) {
      tx.set(doc(db, "referralCodes", `CFS-${randomChars(4)}-${randomChars(4)}`), { batch, discount: batch === 1 ? 15 : 0, used: false });
    }
    tx.set(meta, { batches: batch });
  });
}

const link = (code) => `${window.location.origin}/membership/?ref=${code}`;

function download(codes) {
  const rows = [["Code", "Discount %", "Status", "Link"], ...codes.map((c) => [c.id, c.discount, c.used ? "Used" : "Available", link(c.id)])];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
  a.download = "cfs-referral-codes.csv";
  a.click();
}

function Page() {
  const [user, setUser] = useState(undefined);
  const [codes, setCodes] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  const load = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, "referralCodes"));
      setCodes(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.batch - b.batch || Number(b.used) - Number(a.used) || a.id.localeCompare(b.id)));
    } catch (e) { setMsg(`Could not load codes: ${e.code || e.message}`); }
  }, []);
  useEffect(() => { if (user) load(); else setCodes(null); }, [user, load]);

  const run = async (fn) => {
    setBusy(true); setMsg("");
    try { await fn(); await load(); } catch (e) { setMsg(e.message); }
    setBusy(false);
  };

  if (user === undefined) return <p>Loading…</p>;
  if (!user) return (
    <form onSubmit={(e) => { e.preventDefault(); const f = e.target.elements; run(() => signInWithEmailAndPassword(auth, f.email.value, f.pw.value)); }}>
      <h1>Team sign in</h1>
      <p>If you are already signed in to the <a href="/crm/">CRM</a>, this page opens by itself.</p>
      <input name="email" type="email" placeholder="Email" required />
      <input name="pw" type="password" placeholder="Password" required />
      <button disabled={busy}>Sign in</button>
      <p role="alert">{msg}</p>
    </form>
  );

  const list = codes || [];
  const batches = list.reduce((m, c) => Math.max(m, c.batch), 0);
  const used = list.filter((c) => c.used).length;
  const due = list.filter((c) => c.clientPaidAt && !c.cfsPaidAt).length;
  const paid = list.filter((c) => c.cfsPaidAt).length;
  const canAdd = codes && (batches === 0 || used === list.length);
  const mark = (c, data) => run(() => updateDoc(doc(db, "referralCodes", c.id), data));
  const day = (t) => t?.toDate().toLocaleDateString("en-ZA") || "";

  return (
    <>
      <h1>CFS referral codes</h1>
      <p>{used} of {list.length} used. CFS fee owing: <b>R{(due * FEE).toLocaleString("en-US")}</b>. Paid so far: R{(paid * FEE).toLocaleString("en-US")}.</p>
      <button disabled={busy || !canAdd} onClick={() => run(() => createBatch(batches))}>{batches === 0 ? `Create first ${FIRST} codes (15% off)` : `Add ${NEXT} codes (no discount)`}</button>
      <button disabled={!list.length} onClick={() => download(list)}>Download CSV for CFS</button>
      <button onClick={() => signOut(auth)}>Sign out</button>
      {codes && batches > 0 && !canAdd && <p>The next {NEXT} unlock when every current code is used.</p>}
      <p role="alert">{msg}</p>
      <div className="t"><table>
        <thead><tr><th>Code</th><th>Discount</th><th>Used on</th><th>CRM task ID</th><th>Next step</th></tr></thead>
        <tbody>{list.map((c) => (
          <tr key={c.id}>
            <td>{c.id}</td><td>{c.discount}%</td><td>{c.used ? day(c.usedAt) : "Available"}</td><td>{c.taskId || ""}</td>
            <td>
              {!c.used && <button onClick={() => navigator.clipboard.writeText(link(c.id))}>Copy link</button>}
              {c.used && !c.clientPaidAt && <>
                <button disabled={busy} onClick={() => mark(c, { clientPaidAt: serverTimestamp() })}>Client has paid</button>
                <button disabled={busy} onClick={() => mark(c, { used: false, usedAt: null, taskId: null })}>Release code</button>
              </>}
              {c.clientPaidAt && !c.cfsPaidAt && <button disabled={busy} onClick={() => mark(c, { cfsPaidAt: serverTimestamp() })}>Mark CFS paid</button>}
              {c.cfsPaidAt && `CFS paid ${day(c.cfsPaidAt)}`}
            </td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Page />);
