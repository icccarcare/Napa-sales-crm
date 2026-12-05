import { NAVY, RED, GRAY, LINE, BODY, GOLD_LIGHT, WEEK, DAYS, fmtDate } from "./ui";

const action = { flex: 1, minHeight: 40, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 10, border: `1.5px solid ${LINE}`, background: "#fff", color: NAVY, fontSize: 13, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", textDecoration: "none" };
const stop = (fn) => (e) => { e.stopPropagation(); fn?.(); };

export default function CustomerCard({ c, days, status, spend, followUp, reorder, mapLink, distance, busy, onOpen, onBrief, onLog, onVisit }) {
  const today = DAYS[new Date().getDay()];
  const lastVisit = c.lastVisit ? `Last visit ${fmtDate(c.lastVisit)}` : "No visit logged";
  const address = c.fullAddress || c.address;
  return (
    <div onClick={onOpen} style={{ display: "flex", flexDirection: "column", background: "#fff", borderRadius: 14, padding: 16, cursor: "pointer", border: `1px solid ${LINE}`, boxShadow: "0 1px 3px rgba(0,0,0,.08)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 17, color: "#111827", lineHeight: 1.25 }}>{c.name}</div>
          <div style={{ fontSize: 13, color: GRAY, marginTop: 3 }}>{[c.acctNum && `Acct #${c.acctNum}`, c.type, c.priority && `${c.priority} priority`].filter(Boolean).join(" · ")}</div>
        </div>
        {status}
      </div>
      <div style={{ fontSize: 14, color: BODY, marginTop: 10 }}>
        {address ? <a href={mapLink} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ color: BODY, textDecoration: "none" }}>{address}</a> : <span style={{ color: GRAY }}>No address{c.town ? ` · ${c.town}` : ""}</span>}
        {distance && <span style={{ color: GRAY }}> · {distance}</span>}
      </div>
      {(c.contact || c.phone) && <div style={{ fontSize: 13, color: GRAY, marginTop: 3 }}>{[c.contact, c.phone].filter(Boolean).join(" · ")}</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 11 }}>
        {WEEK.map((d) => {
          const on = days.includes(d);
          return <span key={d} style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 999, background: on ? (d === today ? RED : NAVY) : "#f1f5f9", color: on ? "#fff" : "#94a3b8" }}>{d}</span>;
        })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 11, paddingTop: 10, borderTop: "1px solid #f1f5f9", fontSize: 13, color: GRAY }}>
        {spend}
        <span>{c.isStocking ? `${(c.inventory || []).length} shelf items · ` : ""}{lastVisit}</span>
      </div>
      {(followUp || reorder) && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8, fontSize: 12, fontWeight: 700 }}>
        {followUp && <span style={{ padding: "4px 9px", borderRadius: 8, background: followUp.overdue ? "#fee2e2" : GOLD_LIGHT, color: followUp.overdue ? "#991b1b" : "#7a5200" }}>{followUp.text}</span>}
        {reorder && <span style={{ padding: "4px 9px", borderRadius: 8, background: "#fee2e2", color: "#991b1b" }}>Reorder needed</span>}
      </div>}
      <div style={{ display: "flex", gap: 6, marginTop: "auto", paddingTop: 12 }} onClick={(e) => e.stopPropagation()}>
        {c.phone && <a href={`tel:${c.phone}`} style={action}>Call</a>}
        <button onClick={stop(onBrief)} style={action}>Brief</button>
        <button onClick={stop(onLog)} style={action}>Quick Log</button>
        <button disabled={busy} onClick={stop(onVisit)} style={{ ...action, background: RED, borderColor: RED, color: "#fff" }}>Visit</button>
      </div>
    </div>
  );
}
