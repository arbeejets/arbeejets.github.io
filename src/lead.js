import { getApp, getApps, initializeApp } from "firebase/app";
import { addDoc, collection, getFirestore } from "firebase/firestore";
import emailjs from "@emailjs/browser";
import { FIREBASE } from "./crm/config.js";

/* Sends a website enquiry into the team CRM as a task in the "New Clients" tab.
   Loaded only when someone actually submits the form, so it never slows the public site. */
export async function sendLead(d) {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE);
  const db = getFirestore(app);
  const now = Date.now();
  const lines = [
    "New website enquiry",
    `Name: ${d.name}`,
    `Email: ${d.email}`,
    `Phone: ${d.phone}`,
    "",
    `From: ${d.from}`,
    `To: ${d.to}`,
    `Trip: ${d.type}`,
    `Depart: ${d.depart}`,
    ...(d.ret ? [`Return: ${d.ret}`] : []),
    `Passengers: ${d.pax}`,
  ];
  const task = {
    title: `Enquiry: ${d.name}, ${d.from} to ${d.to}`.slice(0, 140),
    colId: "newclients",
    notes: [{ id: String(now), text: lines.join("\n").slice(0, 1900), by: "website", at: now }],
    due: "",
    assignees: [],
    assignee: "",
    by: "website",
    at: now,
    upd: now,
    updBy: "website",
    order: now,
    source: "website",
  };
  await Promise.race([
    addDoc(collection(db, "tasks"), task),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 12000)),
  ]);
    console.log("Firestore enquiry saved. Attempting EmailJS notification...");

  try {
    const response = await emailjs.send(
      "service_ptj3ik1",
      "template_x9eiz9p",
      {
        inquiry_title: task.title,
        inquiry_details: task.notes[0].text,
        client_name: d.name,
      },
      {
        publicKey: "Md5l20vOUGsMF0dmj",
      }
    );

    console.log("EmailJS notification successful:", response.status);
  } catch (emailError) {
    console.error("EmailJS notification failed:", emailError);
  }
}
