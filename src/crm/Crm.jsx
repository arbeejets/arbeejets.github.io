import { useEffect, useRef, useState } from "react";
import { initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getFirestore, limit, onSnapshot, orderBy, query, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { FIREBASE, USERS } from "./config.js";

const app = initializeApp(FIREBASE);
const auth = getAuth(app);
const db = getFirestore(app);

const DEFAULT_TABS = [["todo", "To Do"], ["daily", "Daily Tasks"], ["progress", "In Progress"], ["complete", "Complete"]];
const nameOf = (e) => e === "website" ? "Website enquiry" : USERS.find((u) => u.email === e)?.name || (e || "").split("@")[0];
const assigned = (t) => t.assignees || (t.assignee ? [t.assignee] : []);
const ago = (t) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
const todayStr = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const shortDate = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const log = (email, text, taskId = "") => addDoc(collection(db, "activity"), { text: `${nameOf(email)} ${text}`, at: Date.now(), taskId });
const patchTask = (email, t, f, text) => {
  updateDoc(doc(db, "tasks", t.id), { ...f, upd: Date.now(), updBy: email });
  if (text) log(email, text, t.id);
};
const moveTask = (email, t, col) => {
  if (!col || col.id === t.colId) return;
  patchTask(email, t, { colId: col.id, order: Date.now() }, `moved “${t.title}” to ${col.name}`);
};

function Login({ err }) {
  return (
    <div className="center">
      <div className="login">
        <img src="/images/logo.png" alt="Arbee Jets" onError={(e) => (e.target.style.display = "none")} />
        <h1>Team CRM</h1>
        <p>Private area for the Arbee Jets team.</p>
        <button className="btn gold" onClick={() => signInWithPopup(auth, new GoogleAuthProvider()).catch(() => {})}>Sign in with Google</button>
        {err && <p className="err">{err}</p>}
      </div>
    </div>
  );
}

function AddTask({ onAdd }) {
  const [v, setV] = useState("");
  return (
    <form className="add" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(""); } }}>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="+ Add a task" aria-label="Add a task" />
    </form>
  );
}

function AssignPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const down = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="ms" ref={ref}>
      <button type="button" className="ms-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        {value.length ? value.map(nameOf).join(", ") : "Unassigned"}
      </button>
      {open && (
        <div className="ms-list" role="listbox" aria-multiselectable="true">
          {USERS.map((u) => (
            <label key={u.email} className="ms-opt">
              <input type="checkbox" checked={value.includes(u.email)} onChange={() => onChange(u.email)} />{u.name}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function TaskModal({ t, cols, email, onClose }) {
  const [title, setTitle] = useState(t.title);
  const [note, setNote] = useState("");
  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState("");
  const patch = (f, text) => patchTask(email, t, f, text);
  const notes = t.notes || [];
  const saveEdit = () => {
    const text = draft.trim();
    const orig = notes.find((x) => x.id === editId);
    if (!text) return;
    if (orig && text !== orig.text) patch({ notes: notes.map((n) => (n.id === editId ? { ...n, text, edited: Date.now() } : n)) }, `edited a note on “${t.title}”`);
    setEditId(null);
  };
  const toggle = (who) => {
    const cur = assigned(t);
    const next = cur.includes(who) ? cur.filter((x) => x !== who) : [...cur, who];
    patch({ assignees: next, assignee: "" },
      next.length ? `assigned “${t.title}” to ${new Intl.ListFormat("en").format(next.map(nameOf))}` : `unassigned everyone from “${t.title}”`);
  };
  return (
    <div className="bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Task details">
        <button className="x" aria-label="Close" onClick={onClose}>×</button>
        <input className="ttl" value={title} aria-label="Task title" onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title.trim() !== t.title && patch({ title: title.trim() }, `renamed “${t.title}” to “${title.trim()}”`)} />
        <div className="g3">
          <label>Tab
            <select value={t.colId} onChange={(e) => moveTask(email, t, cols.find((c) => c.id === e.target.value))}>
              {cols.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <div>
            <span className="lbl">Assigned to</span>
            <AssignPicker value={assigned(t)} onChange={toggle} />
          </div>
          <label>Due date
            <span className="dd">
              <input type="date" value={t.due || ""} onChange={(e) => patch({ due: e.target.value }, e.target.value ? `set the due date of “${t.title}” to ${shortDate(e.target.value)}` : `cleared the due date of “${t.title}”`)} />
              {t.due && <button type="button" className="lnk" onClick={() => patch({ due: "" }, `cleared the due date of “${t.title}”`)}>Clear</button>}
            </span></label>
        </div>
        <h4>Notes</h4>
        {notes.length === 0 && <p className="mute">No notes yet.</p>}
        {notes.map((n) => (
          <div className="note" key={n.id}>
            {editId === n.id ? (
              <>
                <textarea autoFocus value={draft} aria-label="Edit note" onChange={(e) => setDraft(e.target.value)} />
                <div className="nacts">
                  <button className="btn gold sm" disabled={!draft.trim()} onClick={saveEdit}>Save</button>
                  <button className="btn sm" onClick={() => setEditId(null)}>Cancel</button>
                </div>
              </>
            ) : (
              <>
                <p>{n.text}</p>
                <small>{nameOf(n.by)} · {ago(n.at)}{n.edited ? " · edited" : ""}
                  <button className="lnk ico" aria-label="Edit note" title="Edit note" onClick={() => { setEditId(n.id); setDraft(n.text); }}>✎</button>
                  <button className="lnk" onClick={() => { if (editId === n.id) setEditId(null); patch({ notes: notes.filter((x) => x.id !== n.id) }, `removed a note from “${t.title}”`); }}>Remove</button>
                </small>
              </>
            )}
          </div>
        ))}
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write a note…" aria-label="New note" />
        <div className="acts">
          <button className="btn gold" disabled={!note.trim()} onClick={() => { patch({ notes: [...notes, { id: String(Date.now()), text: note.trim(), by: email, at: Date.now() }] }, `added a note to “${t.title}”`); setNote(""); }}>Add note</button>
          <button className="btn danger" onClick={() => { if (window.confirm("Delete this task for good?")) { deleteDoc(doc(db, "tasks", t.id)); log(email, `deleted “${t.title}”`); onClose(); } }}>Delete task</button>
        </div>
        <p className="mute">Created by {nameOf(t.by)} {ago(t.at)} · Last updated by {nameOf(t.updBy)} {ago(t.upd)}</p>
      </div>
    </div>
  );
}

function Board({ email }) {
  const [cols, setCols] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [acts, setActs] = useState([]);
  const [who, setWho] = useState("all");
  const [open, setOpen] = useState(null);
  const [drag, setDrag] = useState(null);
  const [newTab, setNewTab] = useState("");
  const [arrange, setArrange] = useState(false);
  const [feedOpen, setFeedOpen] = useState(() => { try { return localStorage.getItem("arbee-crm-feed") !== "0"; } catch { return true; } });
  const toggleFeed = () => {
    const next = !feedOpen;
    setFeedOpen(next);
    try { localStorage.setItem("arbee-crm-feed", next ? "1" : "0"); } catch { /* ignore */ }
  };
  const [dragCol, setDragCol] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    const bad = () => setErr("Could not load data. Check that the Firebase rules are published and your email is listed in them.");
    const u1 = onSnapshot(query(collection(db, "columns"), orderBy("order")), (s) => {
      setCols(s.docs.map((d) => ({ id: d.id, ...d.data() })));
      if (s.empty && !s.metadata.fromCache) DEFAULT_TABS.forEach(([id, name], i) => setDoc(doc(db, "columns", id), { name, order: i }));
      /* website enquiries land in this tab, so it must always exist */
      if (!s.metadata.fromCache && !s.docs.some((d) => d.id === "newclients")) setDoc(doc(db, "columns", "newclients"), { name: "New Clients", order: -1 });
    }, bad);
    const u2 = onSnapshot(collection(db, "tasks"), (s) => setTasks(s.docs.map((d) => ({ id: d.id, ...d.data() }))), bad);
    const u3 = onSnapshot(query(collection(db, "activity"), orderBy("at", "desc"), limit(15)), (s) => setActs(s.docs.map((d) => ({ id: d.id, ...d.data() }))), bad);
    return () => { u1(); u2(); u3(); };
  }, []);

  const addTask = (col, title) => {
    const now = Date.now();
    addDoc(collection(db, "tasks"), { title, colId: col.id, notes: [], due: "", assignees: who !== "all" && who !== "none" ? [who] : [], assignee: "", by: email, at: now, upd: now, updBy: email, order: now });
    log(email, `added “${title}” to ${col.name}`);
  };
  const addTab = (e) => {
    e.preventDefault();
    if (!newTab.trim()) return;
    addDoc(collection(db, "columns"), { name: newTab.trim(), order: cols.length ? Math.max(...cols.map((c) => c.order)) + 1 : 0 });
    setNewTab("");
  };
  const renameTab = (c) => { const n = window.prompt("Rename tab", c.name); if (n && n.trim()) updateDoc(doc(db, "columns", c.id), { name: n.trim() }); };
  const deleteTab = (c) => {
    if (tasks.some((t) => t.colId === c.id)) return window.alert("Move or delete the tasks in this tab first.");
    if (window.confirm(`Delete the “${c.name}” tab?`)) deleteDoc(doc(db, "columns", c.id));
  };

  const reorder = (from, to) => {
    if (!from || !to || from === to) return;
    const fi = cols.findIndex((c) => c.id === from), ti = cols.findIndex((c) => c.id === to);
    const ids = cols.map((c) => c.id).filter((id) => id !== from);
    ids.splice(ids.indexOf(to) + (fi < ti ? 1 : 0), 0, from);
    const b = writeBatch(db);
    ids.forEach((id, i) => b.update(doc(db, "columns", id), { order: i }));
    b.commit();
  };

  const shown = (t) => { const a = assigned(t); return who === "all" || (who === "none" ? !a.length : a.includes(who)); };
  const openTask = tasks.find((t) => t.id === open);
  const td = todayStr();

  return (
    <>
      <div className="bar">
        <div className="chips" role="group" aria-label="Filter by person">
          {[["all", "Everyone"], ...USERS.map((u) => [u.email, u.name]), ["none", "Unassigned"]].map(([k, l]) => (
            <button key={k} className={who === k ? "on" : ""} onClick={() => setWho(k)}>{l}</button>
          ))}
        </div>
        <div className="tools">
        <button type="button" className="btn ghost" onClick={toggleFeed}>{feedOpen ? "Hide activity" : "Show activity"}</button>
        <button type="button" className={`btn ${arrange ? "gold" : "ghost"}`} onClick={() => setArrange(!arrange)}>{arrange ? "Done arranging" : "Arrange tabs"}</button>
        <form className="newtab" onSubmit={addTab}>
          <input value={newTab} onChange={(e) => setNewTab(e.target.value)} placeholder="New tab name" aria-label="New tab name" />
          <button className="btn gold" type="submit">Add tab</button>
        </form>
        </div>
      </div>
      {err && <p className="err banner">{err}</p>}
      {arrange && <p className="hint">Arranging tabs: drag a tab by its handle or use the arrows. Tasks are locked until you press “Done arranging”.</p>}
      <div className={`layout ${feedOpen ? "" : "nofeed"}`} style={feedOpen ? undefined : { gridTemplateColumns: "minmax(0, 1fr)" }}>
        <div className="board">
          {cols.map((c, ci) => {
            const list = tasks.filter((t) => t.colId === c.id && shown(t)).sort((a, b) => (a.order || 0) - (b.order || 0));
            const finished = /complete|done/i.test(c.name);
            return (
              <section key={c.id} className={`col ${arrange ? "arr" : ""}`} draggable={arrange}
                onDragStart={() => arrange && setDragCol(c.id)} onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragCol) { reorder(dragCol, c.id); setDragCol(null); return; }
                  const t = tasks.find((x) => x.id === drag); if (t) moveTask(email, t, c); setDrag(null);
                }}>
                <header>
                  <h3>{arrange && <span className="handle" aria-hidden="true">⠿</span>}{c.name} <span>{list.length}</span></h3>
                  <span>{arrange && <><button aria-label={`Move ${c.name} left`} disabled={ci === 0} onClick={() => reorder(c.id, cols[ci - 1].id)}>◀</button><button aria-label={`Move ${c.name} right`} disabled={ci === cols.length - 1} onClick={() => reorder(c.id, cols[ci + 1].id)}>▶</button></>}<button aria-label={`Rename ${c.name}`} onClick={() => renameTab(c)}>✎</button>{c.id !== "newclients" && <button aria-label={`Delete ${c.name}`} onClick={() => deleteTab(c)}>×</button>}</span>
                </header>
                <div className="cards">
                {list.map((t) => (
                  <article key={t.id} className="task" draggable={!arrange} onDragStart={() => setDrag(t.id)} onClick={() => setOpen(t.id)} tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && setOpen(t.id)}>
                    <p>{t.title}</p>
                    <div className="meta">
                      {t.due && <span className={`due ${!finished && t.due < td ? "late" : t.due === td && !finished ? "soon" : ""}`}>{!finished && t.due < td ? "Overdue · " : ""}{shortDate(t.due)}</span>}
                      {t.source === "website" && <span className="due soon">Website</span>}
                      {(t.notes || []).length > 0 && <span>📝 {t.notes.length}</span>}
                      {assigned(t).length > 0 && <span className="whos">{assigned(t).map((a) => <span className="who" key={a} title={nameOf(a)}>{nameOf(a)[0]}</span>)}</span>}
                    </div>
                  </article>
                ))}
                </div>
                {!arrange && <AddTask onAdd={(title) => addTask(c, title)} />}
              </section>
            );
          })}
        </div>
        {feedOpen && <aside className="feed">
          <div className="fh" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}><h3 style={{ margin: 0 }}>Recent activity</h3><button type="button" aria-label="Minimise recent activity" title="Minimise" onClick={toggleFeed} style={{ width: 30, height: 30, fontSize: "1.5rem", lineHeight: 1, color: "#5d7186", borderRadius: "50%" }}>−</button></div>
          {acts.length === 0 && <p className="mute">Nothing yet.</p>}
          {acts.map((a) => <p key={a.id}>{a.text}<small>{ago(a.at)}</small></p>)}
        </aside>}
      </div>
      {openTask && <TaskModal key={openTask.id} t={openTask} cols={cols} email={email} onClose={() => setOpen(null)} />}
    </>
  );
}

export default function Crm() {
  const [user, setUser] = useState(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  const email = user?.email?.toLowerCase();
  const allowed = !!user && USERS.some((u) => u.email === email);
  if (user === undefined) return <div className="center"><p className="mute">Loading…</p></div>;
  if (!user) return <Login />;
  if (!allowed) return <div className="center"><div className="login"><h1>No access</h1><p>{user.email} is not on the team list.</p><button className="btn gold" onClick={() => signOut(auth)}>Sign out</button></div></div>;
  return (
    <div className="app">
      <header className="top">
        <img src="/images/logo.png" alt="Arbee Jets" onError={(e) => (e.target.style.display = "none")} />
        <span className="ttlh">Team CRM</span>
        <span className="usr">{nameOf(email)}<button onClick={() => signOut(auth)}>Sign out</button></span>
      </header>
      <Board email={email} />
    </div>
  );
}
