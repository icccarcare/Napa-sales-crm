import { useState, useEffect, useMemo } from "react";
import { supabase } from "./supabase";
import { Top } from "./MoreScreen";
import { NAVY, GRAY, column } from "./ui";
import { storeInstant, minsBetween, initials } from "./ticketsDb";

const SHADOW = "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)";
const card = { background: "#fff", borderRadius: 14, boxShadow: SHADOW, padding: "12px 14px" };
const label = { fontSize: 12, fontWeight: 800, color: "#555f82", letterSpacing: ".05em", textTransform: "uppercase" };
const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
const mins = (m) => (m == null ? "–" : m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`);
const dayKey = (d) => new Date(d).toLocaleDateString("en-CA");

function rangeStart(r) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (r === "week") { const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); } // Monday
  if (r === "month") d.setDate(1);
  return d;
}

export default function DeliveryReport({ onBack }) {
  const [range, setRange] = useState("week");
  const [cust, setCust] = useState("");
  const [person, setPerson] = useState("");
  const [rows, setRows] = useState(null);
  const [showShort, setShowShort] = useState(false);
  useEffect(() => {
    setRows(null);
    supabase.from("planned_deliveries").select("id, customer_id, car, invoice_no, invoice_at, pick_started_at, ready_at, ready_by, out_at, delivered_by, done_at, customers(name), delivery_lines(part, descr, qty, status, short_note)")
      .not("done_at", "is", null).gte("done_at", rangeStart(range).toISOString()).order("done_at", { ascending: false }).limit(2000)
      .then(({ data }) => setRows(data || []));
  }, [range]);

  const custs = useMemo(() => [...new Map((rows || []).map((r) => [r.customer_id, r.customers?.name || "Customer"])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [rows]);
  const people = useMemo(() => [...new Set((rows || []).flatMap((r) => [r.ready_by, r.delivered_by]).filter(Boolean))].sort(), [rows]);
  const list = useMemo(() => (rows || []).filter((r) => (!cust || String(r.customer_id) === cust) && (!person || r.ready_by === person || r.delivered_by === person)), [rows, cust, person]);

  const stats = useMemo(() => {
    const pick = [], wait = [], drive = [], total = [];
    const byDay = {}, parts = {}, shorts = [], who = {};
    const w = (n) => (who[n] ||= { delivered: 0, picked: 0, pickMins: [], total: [] });
    list.forEach((r) => {
      const inv = storeInstant(r.invoice_at);
      const p = minsBetween(inv || r.pick_started_at, r.ready_at), wt = minsBetween(r.ready_at, r.out_at), dr = minsBetween(r.out_at, r.done_at), t = minsBetween(inv, r.done_at);
      if (p != null) pick.push(p); if (wt != null) wait.push(wt); if (dr != null) drive.push(dr); if (t != null) total.push(t);
      byDay[dayKey(r.done_at)] = (byDay[dayKey(r.done_at)] || 0) + 1;
      (r.delivery_lines || []).forEach((l) => {
        if (l.status === "short") shorts.push({ ...l, customer: r.customers?.name, at: r.done_at, inv: r.invoice_no });
        else { const k = l.part || l.descr; const g = (parts[k] ||= { part: l.part, descr: l.descr, qty: 0 }); g.qty += Number(l.qty) || 0; }
      });
      if (r.delivered_by) { const x = w(r.delivered_by); x.delivered++; if (t != null) x.total.push(t); }
      if (r.ready_by) { const x = w(r.ready_by); x.picked++; if (p != null) x.pickMins.push(p); }
    });
    return { count: list.length, pick: avg(pick), wait: avg(wait), drive: avg(drive), total: avg(total), byDay, shorts, parts: Object.values(parts).sort((a, b) => b.qty - a.qty).slice(0, 5), who };
  }, [list]);

  // Bars: one per open day (the store is closed Sundays) from the start of the range to today
  const days = useMemo(() => {
    const out = [], d = rangeStart(range), end = new Date();
    for (; d <= end; d.setDate(d.getDate() + 1)) if (d.getDay() !== 0) out.push({ key: dayKey(d), name: d.toLocaleDateString("en-US", { weekday: "short" }), num: d.getDate() });
    return out;
  }, [range]);
  const maxDay = Math.max(1, ...days.map((x) => stats.byDay[x.key] || 0));
  const seg = stats.pick != null || stats.wait != null || stats.drive != null ? [["Pick", stats.pick || 0, NAVY], ["Waiting", stats.wait || 0, "#6b72c8"], ["Drive", stats.drive || 0, "#a35a00"]] : null;
  const segTotal = seg ? seg.reduce((a, s) => a + s[1], 0) || 1 : 1;
  const chip = (on) => ({ flex: "none", minHeight: 38, padding: "0 14px", borderRadius: 19, border: on ? 0 : "1.5px solid #c9d1ea", background: on ? NAVY : "#fff", color: on ? "#fff" : NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" });
  const sel = { flex: 1, minWidth: 0, minHeight: 42, borderRadius: 10, border: "1.5px solid #c9d1ea", background: "#fff", color: NAVY, fontWeight: 700, fontSize: 14, fontFamily: "inherit", padding: "0 8px" };
  const tile = (v, l, onClick, warn) => <button onClick={onClick} disabled={!onClick} style={{ ...card, flex: 1, padding: "10px 6px", textAlign: "center", border: warn ? "2px solid #e3c98a" : 0, fontFamily: "inherit", cursor: onClick ? "pointer" : "default" }}><span style={{ display: "block", fontSize: 22, fontWeight: 800, color: warn ? "#8a4b00" : NAVY, lineHeight: 1.1 }}>{v}</span><span style={{ display: "block", fontSize: 12, fontWeight: 700, color: GRAY }}>{l}</span>{onClick && <span style={{ display: "block", fontSize: 11, fontWeight: 800, color: "#8a4b00" }}>tap to see</span>}</button>;

  return (
    <div>
      <Top title="Delivery report" onBack={onBack} />
      <div style={{ ...column, padding: 12, paddingBottom: 30, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>{[["today", "Today"], ["week", "This week"], ["month", "This month"]].map(([k, t]) => <button key={k} onClick={() => setRange(k)} style={chip(range === k)}>{t}</button>)}</div>
        <div style={{ display: "flex", gap: 8 }}>
          <select value={cust} onChange={(e) => setCust(e.target.value)} style={sel}><option value="">All customers</option>{custs.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
          <select value={person} onChange={(e) => setPerson(e.target.value)} style={sel}><option value="">Everyone</option>{people.map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </div>
        {rows === null && <div style={{ color: GRAY, padding: 10 }}>Loading…</div>}
        {rows !== null && <>
          <div style={{ display: "flex", gap: 8 }}>
            {tile(stats.count, "Deliveries")}
            {tile(mins(stats.total), "Invoice to door")}
            {tile(stats.shorts.length, "Short items", stats.shorts.length ? () => setShowShort(true) : null, stats.shorts.length > 0)}
          </div>
          {stats.count === 0 && <div style={{ ...card, color: GRAY, fontSize: 15, lineHeight: 1.45 }}>No finished deliveries in this range yet. They show up here after someone taps Delivered.</div>}
          {seg && stats.count > 0 && <div style={card}>
            <div style={{ ...label, marginBottom: 8 }}>Average time by step</div>
            <div style={{ display: "flex", borderRadius: 8, overflow: "hidden" }}>{seg.filter((s) => s[1] > 0).map(([n, v, c]) => <div key={n} style={{ width: `${(v / segTotal) * 100}%`, minWidth: 34, background: c, color: "#fff", fontSize: 12, fontWeight: 800, height: 28, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap" }}>{v}</div>)}</div>
            <div style={{ fontSize: 12, color: GRAY, marginTop: 6 }}>{seg.map(([n, v]) => `${n} ${mins(v)}`).join(" · ")}</div>
          </div>}
          {stats.count > 0 && <div style={card}>
            <div style={label}>Deliveries per day</div>
            <div style={{ display: "flex", gap: days.length > 12 ? 1 : 4, marginTop: 6 }}>
              {days.map((x, i) => { const n = stats.byDay[x.key] || 0; return <div key={x.key} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: 104, gap: 3 }}>
                {(days.length <= 12 || n > 0) && <div style={{ fontSize: 11, fontWeight: 800, color: NAVY }}>{n}</div>}
                <div style={{ width: "70%", height: Math.round((n / maxDay) * 70), minHeight: n ? 3 : 0, background: NAVY, borderRadius: "4px 4px 0 0" }} />
                <div style={{ fontSize: 11, color: GRAY, fontWeight: 700, whiteSpace: "nowrap", visibility: days.length <= 12 || i % 5 === 0 ? "visible" : "hidden" }}>{days.length <= 12 ? x.name : x.num}</div>
              </div>; })}
            </div>
          </div>}
          {stats.parts.length > 0 && <div style={card}>
            <div style={{ ...label, marginBottom: 2 }}>Most delivered parts</div>
            {stats.parts.map((p) => <div key={p.part || p.descr} style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "6px 0", borderTop: "1px solid #e6eaf5" }}><div style={{ flex: "none", width: 92, fontSize: 13, fontWeight: 800, color: NAVY, wordBreak: "break-all" }}>{p.part || "–"}</div><div style={{ flex: 1, fontSize: 13 }}>{p.descr}</div><div style={{ fontSize: 13, fontWeight: 800, color: NAVY }}>{p.qty}</div></div>)}
          </div>}
          {Object.keys(stats.who).length > 0 && <div style={card}>
            <div style={{ ...label, marginBottom: 2 }}>By person</div>
            {Object.entries(stats.who).sort((a, b) => b[1].delivered + b[1].picked - (a[1].delivered + a[1].picked)).map(([n, x]) => <div key={n} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderTop: "1px solid #e6eaf5", fontSize: 13 }}>
              <b style={{ minWidth: 40 }}>{initials(n)}</b>
              <span style={{ flex: 1, color: GRAY }}>{x.picked ? `${x.picked} picked` : ""}{x.picked && x.delivered ? " · " : ""}{x.delivered ? `${x.delivered} delivered` : ""}</span>
              <b style={{ color: NAVY }}>{x.pickMins.length ? `${mins(avg(x.pickMins))} pick` : x.total.length ? `${mins(avg(x.total))} to door` : ""}</b>
            </div>)}
          </div>}
        </>}
      </div>
      {showShort && (
        <div onClick={() => setShowShort(false)} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(16,22,64,.45)", display: "flex", alignItems: "flex-end" }}>
          <div role="dialog" aria-label="Short items" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "82%", overflowY: "auto", background: "#f3f6fb", borderRadius: "20px 20px 0 0", padding: "12px 16px calc(env(safe-area-inset-bottom) + 18px)" }}>
            <div style={{ width: 40, height: 4, borderRadius: 2, background: "#c8d3e8", margin: "0 auto 10px" }} />
            <div style={{ fontSize: 19, fontWeight: 800, color: NAVY }}>Short items</div>
            <div style={{ fontSize: 13, color: GRAY, margin: "2px 0 10px" }}>Parts that were not on the shelf when a ticket was picked. Good ones to think about stocking.</div>
            {stats.shorts.map((s, i) => <div key={i} style={{ ...card, marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b style={{ color: NAVY, fontSize: 14, wordBreak: "break-all" }}>{s.part || "No part number"}</b><b style={{ color: NAVY }}>×{s.qty}</b></div>
              <div style={{ fontSize: 14 }}>{s.descr}</div>
              <div style={{ fontSize: 13, color: GRAY, marginTop: 2 }}>{s.customer}{s.inv ? ` · Inv ${s.inv}` : ""} · {new Date(s.at).toLocaleDateString([], { month: "short", day: "numeric" })}</div>
              {s.short_note && <div style={{ fontSize: 13, fontWeight: 700, color: "#8a4b00", marginTop: 2 }}>{s.short_note}</div>}
            </div>)}
            <button onClick={() => setShowShort(false)} style={{ width: "100%", minHeight: 48, borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 16, fontFamily: "inherit", cursor: "pointer" }}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
