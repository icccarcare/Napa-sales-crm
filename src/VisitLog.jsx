import { useState, useEffect, useCallback } from "react";
import { listVisits, totals } from "./visitsDb";
import { NAVY, RED, YELLOW, GRAY, isoDate, fmtDate, fmtTime, fmtDuration, Header, StatusBadge, visitStatus, ErrorBox, searchStyle, cardStyle, column } from "./ui";

export default function VisitLog({ customers, onOpenVisit, onOpenCustomer }) {
  const [visits, setVisits] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState("");
  const load = useCallback(async () => {
    setError(null);
    try { setVisits(await listVisits()); } catch (e) { setError(e); setVisits([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const byId = new Map(customers.map((c) => [c.id, c]));
  // Full visits, plus quick logs and calls saved on each customer
  const entries = [
    ...(visits || []).map((v) => ({ key: v.id, date: v.visit_date, time: v.started_at, customer: byId.get(v.customer_id), visit: v, text: v.notes || "" })),
    ...customers.flatMap((c) => (c.callLog || []).filter((l) => !String(l.id).startsWith("visit-"))
      .map((l) => ({ key: `${c.id}-${l.id}`, date: l.date, time: typeof l.id === "number" ? new Date(l.id).toISOString() : "", customer: c, text: l.note || "" }))),
  ];
  const term = q.trim().toLowerCase();
  const shown = entries.filter((e) => e.customer && e.date && (!term || [e.customer.name, e.customer.town, e.customer.acctNum, e.text].join(" ").toLowerCase().includes(term)))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.time).localeCompare(String(a.time)));
  const today = isoDate();
  const groups = new Map(term ? [] : [[today, []]]); // TODAY always sits on top
  for (const e of shown) { if (!groups.has(e.date)) groups.set(e.date, []); groups.get(e.date).push(e); }
  const ordered = [...groups].sort(([a], [b]) => (a === today ? -1 : b === today ? 1 : b.localeCompare(a)));

  return (
    <div style={column}>
      <Header title="Visit Log" subtitle="Every customer, newest first" />
      <div style={{ padding: "10px 12px 0" }}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer, town, notes…" style={searchStyle} /></div>
      <ErrorBox error={error} onRetry={load} />
      {!visits && <div style={{ padding: 30, textAlign: "center", color: GRAY }}>Loading visits…</div>}
      {visits && ordered.map(([date, list]) => {
        const isToday = date === today;
        return (
          <section key={date} style={isToday ? { background: "#fff4d1", borderBottom: `3px solid ${YELLOW}`, padding: "0 0 12px", marginTop: 12 } : undefined}>
            <div style={{ padding: "14px 14px 0", fontWeight: 800, fontSize: isToday ? 17 : 13, color: isToday ? NAVY : GRAY }}>
              {isToday ? `⭐ TODAY — ${fmtDate(date)}` : fmtDate(date).toUpperCase()}
              <span style={{ fontWeight: 600, fontSize: 12 }}> · {list.length}</span>
            </div>
            {list.length === 0 && <div style={{ padding: "8px 14px 0", color: GRAY, fontSize: 14 }}>No visits yet today.</div>}
            {list.map((e) => {
              const v = e.visit;
              const t = v && totals(v.visit_items || []);
              return (
                <div key={e.key} onClick={() => (v ? onOpenVisit(v, e.customer) : onOpenCustomer(e.customer))} style={{ ...cardStyle, cursor: "pointer", borderLeft: `4px solid ${isToday ? RED : NAVY}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ fontWeight: 800, color: NAVY }}>{e.customer.name}</div>
                    {v ? <StatusBadge status={visitStatus(v)} /> : <span style={{ fontSize: 12, fontWeight: 700, color: GRAY }}>Quick log</span>}
                  </div>
                  <div style={{ fontSize: 12, color: GRAY, marginTop: 2 }}>{e.customer.town}</div>
                  {v && <div style={{ fontSize: 13, marginTop: 5 }}>Start {fmtTime(v.started_at)}{v.completed_at ? ` · End ${fmtTime(v.completed_at)} · ${fmtDuration(v.duration_minutes)}` : " · in progress"}</div>}
                  {t && t.counted > 0 && <div style={{ fontSize: 13, color: GRAY, marginTop: 3 }}>{t.counted} counted · {t.units} units needed · {t.pulled}/{t.lines} pulled</div>}
                  {e.text && <div style={{ fontSize: 13, marginTop: 5 }}>{e.text}</div>}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
