import { useState, useEffect, useCallback } from "react";
import useTeam, { currentPersonName } from "./team";
import { listTasks, saveTask, setDone, deleteTask } from "./tasksDb";
import { NAVY, RED, YELLOW, GRAY, LINE, BODY, GOLD_LIGHT, isoDate, fmtDate, Header, BigButton, Chip, ErrorBox, cardStyle, column } from "./ui";

const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDate(d); };
const label = { fontSize: 11, fontWeight: 800, color: GRAY, textTransform: "uppercase", letterSpacing: ".05em" };
const input = { width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: 10, border: "1.5px solid #c8d3e8", fontSize: 16, fontFamily: "inherit", background: "#fff" };

export function PersonDot({ member, size = 26 }) {
  if (!member) return <span style={{ width: size, height: size, borderRadius: "50%", background: "#e2e8f5", color: GRAY, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, flexShrink: 0 }} title="Nobody yet">?</span>;
  return <span title={member.name} style={{ width: size, height: size, borderRadius: "50%", background: member.color, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: Math.round(size * 0.46), fontWeight: 800, flexShrink: 0 }}>{member.name[0]}</span>;
}

export function TaskRow({ t, members, onToggle, onOpen, today }) {
  const who = members.find((m) => m.id === t.assigned_to);
  const late = !t.done && t.due_date && t.due_date < today;
  const when = !t.due_date ? "No date" : t.due_date === today ? "Today" : t.due_date === addDays(1) ? "Tomorrow" : fmtDate(t.due_date).replace(/, \d{4}$/, "");
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderTop: `1px solid ${LINE}` }}>
      <input type="checkbox" checked={t.done} onChange={() => onToggle(t)} aria-label={`Done: ${t.title}`} style={{ width: 24, height: 24, accentColor: NAVY, flexShrink: 0, margin: 0, cursor: "pointer" }} />
      <button onClick={() => onOpen(t)} style={{ flex: 1, minWidth: 0, textAlign: "left", background: "none", border: 0, padding: 0, fontFamily: "inherit", cursor: "pointer" }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: t.done ? GRAY : NAVY, textDecoration: t.done ? "line-through" : "none" }}>{t.title}</div>
        <div style={{ fontSize: 12, color: GRAY }}>{[t.customer?.name, when].filter(Boolean).join(" · ")}</div>
      </button>
      {late && <span style={{ background: YELLOW, color: NAVY, fontSize: 11, fontWeight: 800, padding: "3px 8px", borderRadius: 999, flexShrink: 0 }}>Overdue</span>}
      <PersonDot member={who} />
    </div>
  );
}

function TaskSheet({ task, members, customers, me, onClose, onSaved }) {
  const [f, setF] = useState(() => task || { title: "", notes: "", customer_id: null, assigned_to: me?.id || null, due_date: isoDate() });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    if (!f.title.trim()) return setErr("Type what needs to be done.");
    setBusy(true);
    try { await saveTask({ ...f, title: f.title.trim(), created_by: f.id ? f.created_by : currentPersonName() }); onSaved(); }
    catch (e) { setErr(e.message || String(e)); setBusy(false); }
  };
  const remove = async () => { if (!window.confirm("Delete this task?")) return; setBusy(true); try { await deleteTask(f.id); onSaved(); } catch (e) { setErr(e.message || String(e)); setBusy(false); } };
  const days = [["Today", isoDate()], ["Tomorrow", addDays(1)], ["Next week", addDays(7)]];
  return (
    <div className="sheet-back" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div className="sheet" style={{ background: "#fff", borderRadius: 16, width: "100%", maxWidth: 520, maxHeight: "92vh", overflowY: "auto", boxShadow: "0 24px 60px rgba(0,0,0,0.3)" }}>
        <div style={{ background: NAVY, color: "#fff", padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", borderRadius: "16px 16px 0 0" }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>{f.id ? "Edit task" : "New task"}</div>
          <button onClick={onClose} aria-label="Close" style={{ background: "none", border: 0, color: "#fff", fontSize: 22, cursor: "pointer" }}>✕</button>
        </div>
        <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
          <div><div style={label}>What needs to be done?</div><input style={{ ...input, marginTop: 6 }} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Example: Bring quote to the shop" /></div>
          <div><div style={label}>Who is it for?</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
              {members.map((m) => <Chip key={m.id} active={f.assigned_to === m.id} color={m.color} onClick={() => set("assigned_to", f.assigned_to === m.id ? null : m.id)}>{m.name}</Chip>)}
            </div></div>
          <div><div style={label}>Customer (optional)</div>
            <select style={{ ...input, marginTop: 6 }} value={f.customer_id ?? ""} onChange={(e) => set("customer_id", e.target.value ? Number(e.target.value) : null)}>
              <option value="">No customer</option>
              {[...customers].sort((a, b) => (a.name || "").localeCompare(b.name || "")).map((c) => <option key={c.id} value={c.id}>{c.name}{c.town ? ` (${c.town})` : ""}</option>)}
            </select></div>
          <div><div style={label}>Due</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
              {days.map(([t, v]) => <Chip key={t} active={f.due_date === v} onClick={() => set("due_date", v)}>{t}</Chip>)}
              <Chip active={!f.due_date} onClick={() => set("due_date", null)}>No date</Chip>
            </div>
            <input type="date" style={{ ...input, marginTop: 8 }} value={f.due_date || ""} onChange={(e) => set("due_date", e.target.value || null)} aria-label="Pick a date" /></div>
          <div><div style={label}>Notes (optional)</div><textarea style={{ ...input, marginTop: 6, minHeight: 70 }} value={f.notes || ""} onChange={(e) => set("notes", e.target.value)} /></div>
          {err && <div style={{ color: RED, fontSize: 14 }}>{err}</div>}
          <BigButton onClick={save} disabled={busy} color={YELLOW} text={NAVY}>{f.id ? "Save changes" : "Add task"}</BigButton>
          {f.id && <BigButton onClick={remove} disabled={busy} outline color={RED}>Delete task</BigButton>}
        </div>
      </div>
    </div>
  );
}

export default function Tasks({ customers }) {
  const { members, me } = useTeam();
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState(null); // null = start on "Mine" when someone is picked
  const [sheet, setSheet] = useState(null); // null | "new" | task
  const today = isoDate();
  const load = useCallback(async () => { setError(null); try { setTasks(await listTasks()); } catch (e) { setError(e); setTasks([]); } }, []);
  useEffect(() => { load(); window.addEventListener("tasks-changed", load); return () => window.removeEventListener("tasks-changed", load); }, [load]);

  const view = filter || (me ? me.id : "all");
  const shown = (tasks || []).filter((t) => view === "all" || t.assigned_to === view);
  const open = shown.filter((t) => !t.done);
  const groups = [
    ["Overdue", open.filter((t) => t.due_date && t.due_date < today)],
    ["Today", open.filter((t) => t.due_date === today)],
    ["Later", open.filter((t) => t.due_date && t.due_date > today)],
    ["No date", open.filter((t) => !t.due_date)],
    ["Done this week", shown.filter((t) => t.done)],
  ];
  const toggle = async (t) => { try { await setDone(t.id, !t.done); } catch (e) { setError(e); } };

  return (
    <div style={column}>
      <Header title="Tasks" subtitle={`${open.length} open`} />
      <div style={{ display: "flex", gap: 6, padding: "10px 12px 0", overflowX: "auto" }}>
        {me && <Chip active={view === me.id} onClick={() => setFilter(me.id)}>Mine</Chip>}
        <Chip active={view === "all"} onClick={() => setFilter("all")}>Everyone</Chip>
        {members.filter((m) => m.id !== me?.id).map((m) => <Chip key={m.id} active={view === m.id} color={m.color} onClick={() => setFilter(m.id)}>{m.name}</Chip>)}
      </div>
      <div style={{ padding: "10px 12px 0" }}><BigButton onClick={() => setSheet("new")} color={YELLOW} text={NAVY}>＋ New task</BigButton></div>
      <ErrorBox error={error} onRetry={load} />
      {tasks === null && <div style={{ ...cardStyle, color: GRAY }}>Loading tasks…</div>}
      {tasks && !shown.length && <div style={{ ...cardStyle, color: GRAY, textAlign: "center" }}>No tasks here yet. Tap New task to add one.</div>}
      {groups.filter(([, l]) => l.length).map(([name, list]) => (
        <div key={name}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "14px 14px 0", fontWeight: 800, color: name === "Overdue" ? RED : NAVY, fontSize: 15 }}><span>{name}</span><span style={{ color: GRAY, fontSize: 12, fontWeight: 600 }}>{list.length}</span></div>
          <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
            {list.map((t, i) => <div key={t.id} style={i === 0 ? { marginTop: -1 } : null}><TaskRow t={t} members={members} onToggle={toggle} onOpen={setSheet} today={today} /></div>)}
          </div>
        </div>
      ))}
      {sheet && <TaskSheet task={sheet === "new" ? null : sheet} members={members} customers={customers} me={me} onClose={() => setSheet(null)} onSaved={() => setSheet(null)} />}
    </div>
  );
}
