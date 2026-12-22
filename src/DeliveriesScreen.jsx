import { useState, useMemo } from "react";
import usePlanned, { invoiceText, asPlace, addDelivery, setDone, removeDelivery, clearDone, saveOrder } from "./deliveriesDb";
import { navLink, getMapApp, bestOrder } from "./RouteTab";
import { Top } from "./MoreScreen";
import { NAVY, YELLOW, GRAY, GREEN, RED, Icon, column } from "./ui";
import { timeText } from "./useDeliveries";
import useTeam from "./team";
import { statusOf, goOut, markDelivered, initials, combineTrip, tripGo } from "./ticketsDb";
import { stopsOf, tripTitle } from "./TripScreen";
import { Pill } from "./TicketScreen";

const SHADOW = "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)";
const GOLD_BTN = "linear-gradient(#ffd75e,#f5b800)";
const STORE = { lat: 33.409, lng: -96.9415 }, NO_PIN = { lat: 33.3998, lng: -96.9601 };
const CARS = ["Transit", "Escape", "Walk", "Either"];

export function GoButton({ r, size = 40 }) {
  return <a href={navLink(asPlace(r), getMapApp())} target="_blank" rel="noreferrer" style={{ flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, minWidth: 64, height: size, padding: "0 14px", borderRadius: 12, background: GOLD_BTN, boxShadow: "0 3px 0 #c9a200", color: NAVY, fontWeight: 800, fontSize: 15, textDecoration: "none" }}><Icon name="navigate" size={18} />Go</a>;
}

// The little sheet that asks which car and what to bring
export function AddDeliverySheet({ customer, onClose, onAdded }) {
  const [car, setCar] = useState("Either");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => {
    setBusy(true);
    const e = await addDelivery({ customerId: customer.id, car, note: note.trim() });
    setBusy(false);
    if (e) { setErr("Could not save. Check your signal and try again."); return; }
    onAdded?.();
    onClose();
  };
  const chip = (on) => ({ minHeight: 44, padding: "0 18px", borderRadius: 22, border: on ? 0 : "1.5px solid #c8d3e8", background: on ? NAVY : "#fff", color: on ? "#fff" : NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" });
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(16,22,64,.45)", display: "flex", alignItems: "flex-end" }}>
      <div role="dialog" aria-label="Add to deliveries" onClick={(e) => e.stopPropagation()} style={{ width: "100%", background: "#f3f6fb", borderRadius: "20px 20px 0 0", padding: "10px 16px calc(env(safe-area-inset-bottom) + 16px)", boxShadow: "0 -8px 30px rgba(0,0,0,.25)" }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: "#c8d3e8", margin: "0 auto 12px" }} />
        <div style={{ fontSize: 19, fontWeight: 800, color: NAVY }}>Add to today's deliveries</div>
        <div style={{ fontSize: 14, color: GRAY, margin: "2px 0 14px" }}>{customer.name}{customer.town ? ` · ${customer.town}` : ""}</div>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#555f82", marginBottom: 6 }}>Which car</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>{CARS.map((c) => <button key={c} onClick={() => setCar(c)} style={chip(car === c)}>{c}</button>)}</div>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#555f82", marginBottom: 6 }}>What to bring (optional)</div>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Example: 2 air filters, 1 battery" style={{ width: "100%", boxSizing: "border-box", minHeight: 48, borderRadius: 12, border: "1.5px solid #c8d3e8", padding: "0 12px", fontSize: 16, fontFamily: "inherit", marginBottom: 14 }} />
        {err && <div style={{ color: RED, fontWeight: 700, marginBottom: 8 }}>{err}</div>}
        <button onClick={save} disabled={busy} style={{ width: "100%", minHeight: 52, borderRadius: 14, border: 0, background: GOLD_BTN, boxShadow: "0 3px 0 #c9a200", color: NAVY, fontWeight: 800, fontSize: 17, fontFamily: "inherit", cursor: "pointer", opacity: busy ? 0.6 : 1 }}>{busy ? "Adding…" : "Add to deliveries"}</button>
      </div>
    </div>
  );
}

// More › Deliveries
export default function DeliveriesScreen({ customers, onBack, onOpenCustomer, onOpenTicket, onOpenTrip }) {
  const { rows, ready } = usePlanned();
  const { me } = useTeam();
  const who = me?.name || null;
  const [filter, setFilter] = useState("All");
  const [stFilter, setStFilter] = useState("All");
  const [pick, setPick] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null); // null = normal list; an array = choosing orders for a trip
  const open = rows.filter((r) => !r.done_at), done = rows.filter((r) => r.done_at);
  const stOk = (r) => stFilter === "All" || (stFilter === "Done" ? !!r.done_at : statusOf(r) === stFilter.toLowerCase());
  const carOk = (car) => filter === "All" || car === filter || (car === "Either" && filter !== "Walk");
  const shown = (list) => list.filter((r) => stOk(r) && carOk(r.car));
  // Orders that share a trip_id are one trip card while any of them is still open
  const trips = useMemo(() => {
    const m = {};
    rows.forEach((r) => { if (r.trip_id) (m[r.trip_id] ||= []).push(r); });
    return Object.entries(m).filter(([, g]) => g.length >= 2 && g.some((r) => !r.done_at)).map(([id, g]) => ({ id, rows: g }));
  }, [rows]);
  const inTrip = new Set(trips.flatMap((t) => t.rows.map((r) => r.id)));
  const tripKey = (t) => { const o = t.rows.filter((r) => !r.done_at); return ["new", "picking", "ready", "out"][Math.min(...o.map((r) => ({ new: 0, picking: 1, ready: 2, out: 3 })[statusOf(r)]))]; };
  const tripShown = (t) => { const k = tripKey(t); const car = t.rows.find((r) => r.car && r.car !== "Either")?.car || "Either"; return (stFilter === "All" || stFilter.toLowerCase() === k) && carOk(car); };
  const canPick = (r) => !r.done_at && !r.out_at && !inTrip.has(r.id);
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const doCombine = async () => { const ids = sel; const t = await combineTrip(ids); setSel(null); if (t) onOpenTrip?.(t); };
  const count = (k) => rows.filter((r) => (k === "Done" ? !!r.done_at : statusOf(r) === k.toLowerCase())).length;
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return customers.filter((c) => (c.name || "").toLowerCase().includes(t) || String(c.acctNum || "").includes(t)).slice(0, 8);
  }, [q, customers]);
  const best = () => {
    const places = open.map((r) => ({ ...asPlace(r), _id: r.id }));
    const { order } = bestOrder(places, STORE, NO_PIN);
    saveOrder([...order.map((p) => p._id), ...done.map((r) => r.id)]);
  };
  const today = new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  const partsLine = (r) => {
    const its = r.items || [];
    if (!its.length) return null;
    const first = its.slice(0, 2).map((it) => `${it.part || it.desc} ×${it.qty}`).join(" · ");
    return its.length > 2 ? `${first} · +${its.length - 2} more` : first;
  };
  const card = (r, i, isDone) => {
    const st = statusOf(r);
    const selecting = sel !== null, pickable = selecting && canPick(r), picked = selecting && sel.includes(r.id);
    const prog = r.progress || { total: 0, checked: 0 };
    const detail = isDone ? `Delivered ${timeText(r.done_at)}${r.delivered_by ? ` · ${initials(r.delivered_by)}` : ""}${r.byCar ? " · caught by the car tracker" : ""}`
      : st === "out" ? `Left ${timeText(r.out_at)}${r.carSeen ? " · car stopped here, confirm it" : ""}`
      : st === "ready" ? `Ready ${timeText(r.ready_at)} · waiting for a driver`
      : prog.total ? `${prog.checked} of ${prog.total} lines checked${r.pick_started_by ? ` · ${initials(r.pick_started_by)}` : ""}` : (r.items?.length ? `${r.items.length} line${r.items.length === 1 ? "" : "s"} · tap to pick` : r.note || "Tap to open");
    const small = { flex: "none", minHeight: 44, padding: "0 16px", borderRadius: 12, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" };
    const action = isDone ? <button onClick={() => onOpenTicket?.(r.id)} aria-label="Open ticket" style={{ ...small, minWidth: 44, padding: 0, border: 0, background: "#d7f2e1", color: "#0b5a30" }}><Icon name="check" size={22} /></button>
      : st === "ready" && r.car === "Walk" ? <button onClick={() => goOut(r.id, who, "Walk")} style={{ ...small, border: 0, background: GOLD_BTN, boxShadow: "0 3px 0 #c9a200", color: NAVY }}>Walk</button>
      : st === "ready" ? <a href={navLink(asPlace(r), getMapApp())} target="_blank" rel="noreferrer" onClick={() => goOut(r.id, who, r.car === "Either" ? null : r.car)} style={{ ...small, display: "inline-flex", alignItems: "center", background: GOLD_BTN, boxShadow: "0 3px 0 #c9a200", color: NAVY, textDecoration: "none" }}>Go</a>
      : st === "out" ? <button onClick={() => markDelivered(r.id, who)} style={{ ...small, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY }}>Delivered</button>
      : <button onClick={() => onOpenTicket?.(r.id)} style={{ ...small, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY }}>Open</button>;
    const pct = prog.total ? Math.round((prog.checked / prog.total) * 100) : 0;
    return (
      <div key={r.id} style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, padding: "12px 12px", display: "flex", alignItems: "center", gap: 10, opacity: selecting && !pickable ? 0.4 : isDone ? 0.85 : 1, border: picked || (!selecting && !isDone && i === 0) ? `2px solid ${YELLOW}` : "2px solid transparent" }}>
        {pickable && <span onClick={() => toggle(r.id)} style={{ flex: "none", width: 30, height: 30, borderRadius: 9, boxSizing: "border-box", border: picked ? 0 : `2.5px solid ${NAVY}`, background: picked ? NAVY : "#fff", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>{picked && <Icon name="check" size={20} />}</span>}
        <button onClick={() => (selecting ? pickable && toggle(r.id) : onOpenTicket?.(r.id))} style={{ flex: 1, minWidth: 0, background: "none", border: 0, padding: 0, textAlign: "left", fontFamily: "inherit", cursor: "pointer" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}><span style={{ fontSize: 16, fontWeight: 800, color: NAVY, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.customers?.name || "Customer"}</span><Pill status={st} /></span>
          <span style={{ display: "block", fontSize: 13, color: GRAY, marginTop: 1 }}>{[r.customers?.acct_num, r.car !== "Either" && r.car, r.invoice_no && `Inv ${r.invoice_no}`, invoiceText(r.invoice_at)].filter(Boolean).join(" · ")}</span>
          <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: isDone ? "#0b6b32" : "#2a3550", marginTop: 2 }}>{detail}</span>
          {partsLine(r) && <span style={{ display: "block", fontSize: 12, fontWeight: 800, color: NAVY, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{partsLine(r)}</span>}
          {st === "picking" && prog.total > 0 && <span style={{ display: "block", height: 6, borderRadius: 3, background: "#f0e2c4", marginTop: 7, overflow: "hidden" }}><span style={{ display: "block", width: `${pct}%`, height: 6, background: "#d98a00" }} /></span>}
        </button>
        {!selecting && action}
        {!selecting && !isDone && st === "new" && <button onClick={() => { if (window.confirm("Take this stop off the list?")) removeDelivery(r.id); }} aria-label="Remove" style={{ background: "none", border: 0, color: GRAY, fontSize: 22, width: 28, height: 36, cursor: "pointer" }}>×</button>}
        {!selecting && isDone && <button onClick={() => removeDelivery(r.id)} aria-label="Remove" style={{ background: "none", border: 0, color: GRAY, fontSize: 22, width: 28, height: 36, cursor: "pointer" }}>×</button>}
      </div>
    );
  };
  const tripCard = (t) => {
    const o = t.rows.filter((r) => !r.done_at);
    const k = tripKey(t);
    const stops = stopsOf(t.rows);
    const waiting = o.filter((r) => !r.out_at && statusOf(r) !== "ready").length;
    const small = { flex: "none", minHeight: 44, padding: "0 16px", borderRadius: 12, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" };
    const car = t.rows.find((r) => r.car && r.car !== "Either")?.car;
    const lines = o.reduce((n, r) => n + (r.progress?.total || r.items?.length || 0), 0);
    return (
      <div key={t.id} style={{ background: "#fff", borderRadius: 16, padding: "12px 14px", border: `2px solid ${YELLOW}`, boxShadow: SHADOW, opacity: sel !== null ? 0.4 : 1 }}>
        <button onClick={() => sel === null && onOpenTrip?.(t.id)} style={{ display: "block", width: "100%", background: "none", border: 0, padding: 0, textAlign: "left", fontFamily: "inherit", cursor: "pointer" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}><span style={{ display: "flex", alignItems: "center", gap: 8, color: NAVY, minWidth: 0 }}><Icon name="truck" size={22} /><span style={{ fontSize: 16, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Trip: {tripTitle(t.rows)}</span></span><Pill status={k} /></span>
          <span style={{ display: "block", fontSize: 13, color: GRAY, marginTop: 2 }}>{o.length} order{o.length === 1 ? "" : "s"} · {stops.length} stop{stops.length === 1 ? "" : "s"} · {lines} lines{car ? ` · ${car}` : ""}</span>
          {stops.map((s, i) => (
            <span key={s.customerId} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: i ? "1px solid #e6eaf5" : 0, marginTop: i ? 0 : 6 }}>
              <span style={{ flex: "none", width: 24, height: 24, borderRadius: 12, background: s.status === "delivered" ? "#0b6b38" : NAVY, color: "#fff", fontSize: 13, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{s.status === "delivered" ? <Icon name="check" size={14} /> : i + 1}</span>
              <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 800, color: "#101640", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</span><span style={{ display: "block", fontSize: 12, color: GRAY }}>Inv {s.rows.map((r) => r.invoice_no).filter(Boolean).join(" + ")}</span></span>
              <Pill status={s.status} />
            </span>
          ))}
        </button>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: GRAY, flex: 1 }}>{k === "out" ? `Left ${timeText(o.find((r) => r.out_at)?.out_at)}` : waiting ? `Go unlocks when every order is ready` : "Every order is ready"}</span>
          <button onClick={() => onOpenTrip?.(t.id)} style={{ ...small, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY }}>Open</button>
        </div>
      </div>
    );
  };
  const chip = (on) => ({ minHeight: 38, padding: "0 14px", borderRadius: 19, border: 0, background: on ? NAVY : "#e6e9f6", color: on ? "#fff" : NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" });
  return (
    <div>
      <Top title="Deliveries" onBack={sel !== null ? () => setSel(null) : onBack} right={sel !== null ? <button onClick={() => setSel(null)} style={{ background: "none", border: 0, color: "#fff", fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" }}>Cancel</button> : <span style={{ fontSize: 13, fontWeight: 800 }}>{today}</span>} />
      <div style={{ ...column, padding: 12, paddingBottom: 30, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>
          {["All", "New", "Picking", "Ready", "Out", "Done"].map((f) => <button key={f} onClick={() => setStFilter(f)} style={{ ...chip(stFilter === f), flex: "none" }}>{f}{f === "All" ? ` ${rows.length}` : ` ${count(f)}`}</button>)}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {["All", "Escape", "Transit", "Walk"].map((f) => <button key={f} onClick={() => setFilter(f)} style={chip(filter === f)}>{f}{f === "All" ? ` ${rows.length}` : ` ${rows.filter((r) => r.car === f).length}`}</button>)}
        </div>
        {!ready && <div style={{ color: GRAY, padding: 14 }}>Loading…</div>}
        {ready && rows.length === 0 && <div style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, padding: 18, color: GRAY, fontSize: 15, lineHeight: 1.45 }}>No deliveries planned yet. Tap <b>Add delivery</b> below, or open a customer and tap <b>Deliver</b>.</div>}
        {trips.filter(tripShown).map(tripCard)}
        {shown(open.filter((r) => !inTrip.has(r.id))).map((r, i) => card(r, i, false))}
        {shown(done.filter((r) => !inTrip.has(r.id))).length > 0 && <div style={{ fontSize: 13, fontWeight: 800, color: "#555f82", letterSpacing: ".06em", textTransform: "uppercase", marginTop: 6 }}>Delivered today</div>}
        {shown(done.filter((r) => !inTrip.has(r.id))).map((r, i) => card(r, i, true))}
        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          <button onClick={() => setSel([])} disabled={open.filter(canPick).length < 2} style={{ flex: 1, minHeight: 48, borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", opacity: open.filter(canPick).length < 2 ? 0.45 : 1 }}>Combine</button>
          <button onClick={best} disabled={open.length < 2} style={{ flex: 1, minHeight: 48, borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", opacity: open.length < 2 ? 0.45 : 1 }}>Best order</button>
          <button onClick={() => setPick(true)} style={{ flex: 1, minHeight: 48, borderRadius: 12, border: 0, background: GOLD_BTN, boxShadow: "0 3px 0 #c9a200", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" }}>+ Add delivery</button>
        </div>
        {done.length > 0 && <button onClick={clearDone} style={{ background: "none", border: 0, color: GRAY, fontWeight: 700, fontSize: 14, fontFamily: "inherit", padding: 10, cursor: "pointer" }}>Clear delivered stops</button>}
      </div>
      {sel !== null && (
        <div style={{ position: "sticky", bottom: "calc(env(safe-area-inset-bottom) + 58px)", zIndex: 30, background: "#fff", borderTop: "1px solid #dde3f2", padding: "10px 12px 12px" }}>
          <div style={{ maxWidth: 520, margin: "0 auto" }}>
            <button disabled={sel.length < 2} onClick={doCombine} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", minHeight: 52, borderRadius: 14, border: 0, fontFamily: "inherit", fontWeight: 800, fontSize: 17, background: sel.length < 2 ? "#dfe3f0" : GOLD_BTN, boxShadow: sel.length < 2 ? "none" : "0 3px 0 #c9a200", color: sel.length < 2 ? "#4a5272" : NAVY, cursor: sel.length < 2 ? "default" : "pointer" }}>{sel.length < 2 ? "Tap 2 or more orders" : `Combine ${sel.length} orders into one trip`}</button>
            <div style={{ fontSize: 12, color: GRAY, textAlign: "center", marginTop: 6 }}>Each order keeps its own invoice and checklist.</div>
          </div>
        </div>
      )}
      {pick && !(typeof pick === "object") && (
        <div onClick={() => setPick(false)} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(16,22,64,.45)", display: "flex", alignItems: "flex-end" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "80%", overflowY: "auto", background: "#f3f6fb", borderRadius: "20px 20px 0 0", padding: "14px 16px calc(env(safe-area-inset-bottom) + 16px)" }}>
            <div style={{ fontSize: 19, fontWeight: 800, color: NAVY, marginBottom: 10 }}>Who is it for?</div>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer name or account number" style={{ width: "100%", boxSizing: "border-box", minHeight: 48, borderRadius: 12, border: "1.5px solid #c8d3e8", padding: "0 12px", fontSize: 16, fontFamily: "inherit" }} />
            {matches.map((c) => <button key={c.id} onClick={() => setPick(c)} style={{ display: "block", width: "100%", textAlign: "left", background: "#fff", border: 0, borderRadius: 12, padding: "10px 12px", marginTop: 8, fontFamily: "inherit", cursor: "pointer", boxShadow: SHADOW }}><span style={{ fontWeight: 800, color: NAVY, fontSize: 16 }}>{c.name}</span><br /><span style={{ fontSize: 13, color: GRAY }}>{[c.acctNum, c.town].filter(Boolean).join(" · ")}</span></button>)}
          </div>
        </div>
      )}
      {pick && typeof pick === "object" && <AddDeliverySheet customer={pick} onClose={() => { setPick(false); setQ(""); }} />}
    </div>
  );
}
