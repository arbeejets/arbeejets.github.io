import { getApp, getApps, initializeApp } from "firebase/app";
import { addDoc, collection, doc, getDoc, getFirestore, runTransaction, serverTimestamp } from "firebase/firestore";
import { FIREBASE } from "./crm/config.js";
import { money, joiningFee, PRICES } from "./membership/pricing.js";

/* Sends website enquiries into the team CRM as tasks in the "New Clients" tab.
   Loaded only when someone actually submits a form, so it never slows the public site. */
function newTask(title, lines) {
  const now = Date.now();
  return {
    title: title.slice(0, 140),
    colId: "newclients",
    notes: [{ id: String(now), text: lines.join("\n").slice(0, 1900), by: "website", at: now }],
    due: "", assignees: [], assignee: "",
    by: "website", at: now, upd: now, updBy: "website", order: now, source: "website",
  };
}

const getDb = () => getFirestore(getApps().length ? getApp() : initializeApp(FIREBASE));
const withTimeout = (p) => Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 12000))]);
const save = (task) => withTimeout(addDoc(collection(getDb(), "tasks"), task));

/* Returns { used, discount } or null if the code does not exist */
export async function checkCode(code) {
  const snap = await withTimeout(getDoc(doc(getDb(), "referralCodes", code)));
  return snap.exists() ? snap.data() : null;
}

export function sendLead(d) {
  return save(newTask(`Enquiry: ${d.name}, ${d.from} to ${d.to}`, [
    "New website enquiry",
    `Name: ${d.name}`, `Email: ${d.email}`, `Phone: ${d.phone}`, "",
    `From: ${d.from}`, `To: ${d.to}`, `Trip: ${d.type}`, `Depart: ${d.depart}`,
    ...(d.ret ? [`Return: ${d.ret}`] : []),
    `Passengers: ${d.pax}`,
  ]));
}

function membershipTask(d, discount) {
  const cur = d.currency;
  return newTask(`Membership: ${d.name} (${d.planShort}, ${cur})`, [
    "New MEMBERSHIP application",
    `Plan: ${d.plan}`,
    `Joining fee: ${money(cur, joiningFee(cur, discount))}${discount ? ` (${discount}% referral discount)` : ""}, first 12 months included`,
    `Renewal: ${money(cur, PRICES[cur].renewal)} every 12 months`,
    `Name: ${d.name}`, `Email: ${d.email}`, `Phone: ${d.phone}`,
    `Referral code: ${d.ref || "none"}`, "",
    "To do: confirm the details, send secure payment information" + (d.ref ? ", and verify the code on the Referrals page." : "."),
  ]);
}

/* With a code, the application and the "code used" mark are saved together or not at all,
   so one code can never be used twice. */
export async function sendMembership(d) {
  if (!d.ref) { await save(membershipTask(d, 0)); return { discount: 0 }; }
  const db = getDb();
  const codeRef = doc(db, "referralCodes", d.ref);
  const taskRef = doc(collection(db, "tasks"));
  const discount = await withTimeout(runTransaction(db, async (tx) => {
    const snap = await tx.get(codeRef);
    if (!snap.exists() || snap.data().used) throw new Error("bad-code");
    tx.set(taskRef, membershipTask(d, snap.data().discount));
    tx.update(codeRef, { used: true, usedAt: serverTimestamp(), taskId: taskRef.id });
    return snap.data().discount;
  }));
  return { discount };
}
