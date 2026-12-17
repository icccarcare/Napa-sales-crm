import { NAVY, YELLOW, RED, GRAY, BODY, WEEK, DAYS, fmtDate, Icon } from "./ui";

const SHADOW = "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)";
const stop = (fn) => (e) => { e.stopPropagation(); fn?.(); };
const circle = { width: 48, height: 48, borderRadius: 24, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, display: "flex", alignItems: "center", justifyContent: "center", flex: "none", textDecoration: "none", cursor: "pointer", padding: 0 };
const action = { flex: 1, minHeight: 56, whiteSpace: "nowrap", flexShrink: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 16, border: "2px solid #d5ddf3", background: "linear-gradient(#fff,#f1f4fb)", color: NAVY, fontSize: 15, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", textDecoration: "none", boxShadow: "0 2px 0 #c9d3ec, 0 4px 8px rgba(10,0,148,.08)" };
const ico = (n) => <span style={{ display: "flex", flex: "none" }}><Icon name={n} size={20} /></span>;

export default function CustomerCard({ c, days, status, spend, followUp, reorder, mapLink, distance, busy, onOpen, onBrief, onLog, onVisit }) {
  const today = DAYS[new Date().getDay()];
  const lastVisit = c.lastVisit ? `Last visit ${fmtDate(c.lastVisit)}` : "No visit logged";
  const address = c.fullAddress || c.address;
  return (
    <div onClick={onOpen} style={{ display: "flex", flexDirection: "column", background: "#fff", borderRadius: 18, cursor: "pointer", boxShadow: SHADOW, overflow: "hidden" }}>
      <div style={{ background: "linear-gradient(180deg,#0e00b8 0%,#0A0094 55%,#060066 100%)", color: "#fff", padding: "14px 16px", borderBottom: `4px solid ${YELLOW}`, display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 18, lineHeight: 1.25 }}>{c.name}</div>
          <div style={{ fontSize: 13, opacity: 0.9, marginTop: 3 }}>{[c.acctNum && `Acct #${c.acctNum}`, c.type, c.priority && `${c.priority} priority`].filter(Boolean).join(" · ")}</div>
        </div>
        {status && <div style={{ flex: "none" }}>{status}</div>}
      </div>

      <div style={{ padding: "12px 16px 0", display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 15, fontWeight: 800, color: BODY }}>
            <span style={{ color: NAVY, display: "flex", marginTop: 1 }}><Icon name="pin" size={18} /></span>
            <span>{address || <span style={{ color: GRAY, fontWeight: 600 }}>No address{c.town ? ` · ${c.town}` : ""}</span>}{distance && <span style={{ color: GRAY, fontWeight: 600 }}> · {distance}</span>}</span>
          </div>
          {(c.contact || c.phone) && <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, color: BODY, marginTop: 6 }}><span style={{ color: NAVY, display: "flex" }}><Icon name="phone" size={18} /></span>{[c.contact, c.phone].filter(Boolean).join(" · ")}</div>}
        </div>
        <div style={{ display: "flex", gap: 8 }} onClick={(e) => e.stopPropagation()}>
          {address && mapLink && <a href={mapLink} target="_blank" rel="noopener noreferrer" aria-label="Navigate" style={circle}><Icon name="navigate" size={22} /></a>}
          {c.phone && <a href={`tel:${c.phone}`} aria-label="Call" style={{ ...circle, background: NAVY, color: "#fff" }}><Icon name="phone" size={22} /></a>}
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "12px 16px 0", paddingTop: 12, borderTop: "1px solid #e8ecf6" }}>
        {WEEK.map((d) => {
          const on = days.includes(d);
          return <span key={d} style={{ fontSize: 14, fontWeight: 800, padding: "5px 13px", borderRadius: 999, background: on ? "linear-gradient(#ffd75e,#f5b800)" : "#e6e8fb", color: on ? "#1a1a1a" : "#555f82", boxShadow: on ? "0 2px 0 #c9a200" : "none", outline: on && d === today ? `2px solid ${RED}` : "none", outlineOffset: 1 }}>{d}</span>;
        })}
      </div>

      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px 12px", margin: "12px 16px 0", paddingTop: 12, borderTop: "1px solid #e8ecf6", fontSize: 14, color: "#101640", fontWeight: 600 }}>
        {spend}
        {c.isStocking && <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ color: NAVY, display: "flex" }}><Icon name="shelf" size={18} /></span>{(c.inventory || []).length} shelf items</span>}
        <span style={{ display: "flex", alignItems: "center", gap: 6, color: GRAY }}><span style={{ color: NAVY, display: "flex" }}><Icon name="visit" size={18} /></span>{lastVisit}</span>
      </div>
      {(followUp || reorder) && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 16px 0", fontSize: 13, fontWeight: 800 }}>
        {followUp && <span style={{ padding: "5px 11px", borderRadius: 10, background: followUp.overdue ? "#fdecea" : "#fff3cd", color: followUp.overdue ? "#b3261e" : "#7a5200" }}>{followUp.text}</span>}
        {reorder && <span style={{ padding: "5px 11px", borderRadius: 10, background: "#fdecea", color: "#b3261e", display: "flex", alignItems: "center", gap: 6 }}><Icon name="warn" size={16} />Reorder needed</span>}
      </div>}

      <div style={{ display: "flex", gap: 8, padding: "14px 16px 16px", marginTop: "auto" }} onClick={(e) => e.stopPropagation()}>
        <button onClick={stop(onBrief)} style={action}>{ico("shelf")}Brief</button>
        <button onClick={stop(onLog)} style={action}>{ico("clipboard")}Quick Log</button>
        <button disabled={busy} onClick={stop(onVisit)} style={{ ...action, flex: 1.25, fontSize: 17, background: "linear-gradient(180deg,#f0382e 0%,#d10f0f 45%,#a80000 100%)", border: "2px solid #8f0000", color: "#fff", boxShadow: "inset 0 1px 0 rgba(255,255,255,.45), 0 4px 0 #6e0000, 0 8px 14px rgba(180,0,0,.35)", textShadow: "0 1px 2px rgba(0,0,0,.35)", opacity: busy ? 0.7 : 1 }}>{ico("pin")}Visit</button>
      </div>
    </div>
  );
}
