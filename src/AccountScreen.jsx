import { useState, useRef } from "react";
import { NAVY, YELLOW, RED, GREEN, GRAY, BODY, FONT, Icon, fmtDate, column } from "./ui";

const SHADOW = "0 1px 3px rgba(10,0,148,.14)";
const Card = ({ children, style, onClick }) => <div onClick={onClick} style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, padding: "14px 16px", ...style }}>{children}</div>;
const Label = ({ children }) => <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: "#555f82" }}>{children}</div>;

function Action({ icon, label, primary, href, onClick, disabled }) {
  const style = { flex: 1, minHeight: 64, borderRadius: 16, border: 0, boxShadow: SHADOW, background: primary ? NAVY : "#fff", color: primary ? "#fff" : NAVY, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 13, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", textDecoration: "none", opacity: disabled ? 0.45 : 1 };
  const inner = <><Icon name={icon} size={22} />{label}</>;
  return href ? <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" style={style}>{inner}</a> : <button onClick={onClick} disabled={disabled} style={style}>{inner}</button>;
}

// Wraps one of the old edit panels so each change saves right away
export function LiveFields({ c, onUpdate, Panel }) {
  const ref = useRef(c);
  const [f, setF] = useState(c);
  const set = (k, v) => { ref.current = { ...ref.current, [k]: v }; setF(ref.current); onUpdate(ref.current); };
  return <Panel f={f} set={set} />;
}

function Fold({ title, sub, children, open: initial = false }) {
  const [open, setOpen] = useState(initial);
  return (
    <Card style={{ padding: 0 }}>
      <button onClick={() => setOpen((o) => !o)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "14px 16px", border: 0, background: "none", fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
        <div style={{ flex: 1 }}><div style={{ fontSize: 15, fontWeight: 800, color: "#101640" }}>{title}</div>{sub && <div style={{ fontSize: 13, color: "#555f82" }}>{sub}</div>}</div>
        <span style={{ color: GRAY, display: "flex", transform: open ? "rotate(90deg)" : "none" }}><Icon name="chevron" size={18} /></span>
      </button>
      {open && <div style={{ padding: "0 16px 14px" }}>{children}</div>}
    </Card>
  );
}

// items: [{title, sub, node}] collapsible sections holding the existing panels
export default function AccountScreen({ c, status, spend, priBadge, mapLink, busy, visitDaysNode, sections, onBack, onVisit, onBrief, onLog, onEdit, onOpenShelf }) {
  const items = c.inventory || [];
  const low = items.filter((i) => i.currentStock < i.parLevel);
  const worst = [...low].sort((a, b) => a.currentStock / (a.parLevel || 1) - b.currentStock / (b.parLevel || 1)).slice(0, 3);
  const address = c.fullAddress || c.address;
  const sub = [c.acctNum && `Acct #${c.acctNum}`, c.type, c.priority && `${c.priority} priority`].filter(Boolean).join(" · ");
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 150, background: "#f2f4fa", overflowY: "auto", fontFamily: FONT, color: BODY, paddingBottom: "calc(env(safe-area-inset-bottom) + 90px)" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 5, background: NAVY, color: "#fff", borderBottom: `4px solid ${YELLOW}`, padding: "calc(env(safe-area-inset-top) + 12px) 14px 12px", display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={onBack} aria-label="Back" style={{ width: 40, height: 40, borderRadius: 12, border: 0, background: "rgba(255,255,255,.15)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flex: "none" }}><Icon name="back" size={22} /></button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2 }}>{c.name}</div>
          <div style={{ fontSize: 13, opacity: 0.85 }}>{sub || c.town}</div>
        </div>
        <button onClick={onEdit} style={{ minHeight: 40, padding: "0 14px", borderRadius: 12, border: 0, background: YELLOW, color: "#1a1a1a", fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", flex: "none" }}>Edit</button>
      </div>
      <div style={{ ...column, padding: "12px 12px 0", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <Action icon="phone" label="Call" href={c.phone ? `tel:${c.phone}` : undefined} onClick={onEdit} disabled={!c.phone} />
          <Action icon="navigate" label="Navigate" href={address ? mapLink : undefined} onClick={onEdit} disabled={!address} />
          <Action icon="visit" label={c.isStocking ? "Shelf count" : "Visit"} primary onClick={onVisit} disabled={busy} />
          <Action icon="shelf" label="Brief" onClick={onBrief} />
        </div>

        <Card style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          {priBadge}{status}{spend}
          <span style={{ flex: 1 }} />
          <button onClick={onLog} style={{ minHeight: 36, padding: "0 12px", borderRadius: 10, border: `1.5px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>Quick log</button>
        </Card>

        {c.isStocking && (
          <Card style={{ borderTop: `4px solid ${YELLOW}`, padding: "12px 16px 14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><Label>Stocking account</Label></div>
            <div style={{ display: "flex", marginTop: 8 }}>
              {[[items.length, "shelf items", NAVY], [low.length, "to reorder", low.length ? RED : GREEN], [c.lastVisit ? fmtDate(c.lastVisit) : "None", "last visit", "#8a5a00"]].map(([v, l, col]) => (
                <div key={l} style={{ flex: 1, textAlign: "center" }}><div style={{ fontSize: typeof v === "number" ? 26 : 18, fontWeight: 800, color: col, lineHeight: typeof v === "number" ? 1.1 : "29px" }}>{v}</div><div style={{ fontSize: 12, fontWeight: 700, color: "#555f82" }}>{l}</div></div>
              ))}
            </div>
            {low.length > 0 && <button onClick={onVisit} style={{ width: "100%", marginTop: 10, background: "#fdecea", border: 0, borderRadius: 10, padding: "10px 12px", display: "flex", alignItems: "center", gap: 8, color: "#b3261e", fontSize: 14, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}><Icon name="warn" size={18} />Reorder needed<span style={{ flex: 1 }} /><span style={{ fontSize: 13 }}>Build pick sheet ›</span></button>}
            <div style={{ marginTop: 6 }}>
              {worst.map((i) => {
                const pct = Math.max(4, Math.min(100, (i.currentStock / (i.parLevel || 1)) * 100));
                const col = i.currentStock === 0 || pct < 30 ? "#b3261e" : "#d99a00";
                return (
                  <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderTop: "1px solid #e8ecf6" }}>
                    <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{i.description}{i.partNum ? ` · ${i.partNum}` : ""}</div><div style={{ height: 6, borderRadius: 3, background: "#dfe5f5", marginTop: 5 }}><div style={{ width: `${pct}%`, height: "100%", borderRadius: 3, background: col }} /></div></div>
                    <div style={{ textAlign: "right", flex: "none", width: 92, fontSize: 13, fontWeight: 800, color: col }}>{i.currentStock} of {i.parLevel} stock</div>
                  </div>
                );
              })}
            </div>
            <button onClick={onOpenShelf} style={{ width: "100%", minHeight: 48, marginTop: 10, borderRadius: 12, border: 0, background: YELLOW, color: "#1a1a1a", fontSize: 15, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", boxShadow: "0 3px 0 #c9a200", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>See all {items.length} items on the shelf <Icon name="chevron" size={18} /></button>
          </Card>
        )}

        <Card>
          {address
            ? <a href={mapLink} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15, fontWeight: 700, color: BODY, textDecoration: "none" }}><span style={{ color: NAVY, display: "flex" }}><Icon name="navigate" size={18} /></span>{address}</a>
            : <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15, color: GRAY }}><Icon name="navigate" size={18} />No address yet</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15, fontWeight: 700, marginTop: 8 }}><span style={{ color: NAVY, display: "flex" }}><Icon name="phone" size={18} /></span>{[c.contact, c.phone].filter(Boolean).join(" · ") || <span style={{ color: GRAY, fontWeight: 600 }}>No phone yet</span>}</div>
          {c.email && <div style={{ fontSize: 14, color: GRAY, marginTop: 6 }}>{c.email}</div>}
          <div style={{ marginTop: 12 }}>{visitDaysNode}</div>
        </Card>

        {c.notes && <Card><Label>Notes</Label><div style={{ fontSize: 15, marginTop: 4, whiteSpace: "pre-wrap" }}>{c.notes}</div></Card>}

        {sections.map((s) => <Fold key={s.title} title={s.title} sub={s.sub}>{s.node}</Fold>)}
      </div>
    </div>
  );
}
