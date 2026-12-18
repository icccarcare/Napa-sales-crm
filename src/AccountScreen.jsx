import { useState, useRef, useMemo } from "react";
import shield from "./assets/napa-shield.png";
import { NAVY, YELLOW, RED, GREEN, GRAY, BODY, FONT, Icon, fmtDate, column } from "./ui";

const SHADOW = "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)";
const HEAD = "linear-gradient(180deg,#0e00b8 0%,#0A0094 55%,#060066 100%)";
const GOLD_BTN = "linear-gradient(#ffd75e,#f5b800)";
const Card = ({ children, style }) => <div style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, padding: "14px 16px", ...style }}>{children}</div>;
const Label = ({ children }) => <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: "#555f82" }}>{children}</div>;

function Action({ icon, label, primary, href, onClick, disabled }) {
  const style = { flex: 1, minHeight: 68, borderRadius: 16, border: 0, boxShadow: primary ? "0 3px 0 #04004a, 0 6px 12px rgba(10,0,148,.25)" : SHADOW, background: primary ? "linear-gradient(#1a0ccf,#0A0094)" : "linear-gradient(#fff,#f1f4fb)", color: primary ? "#fff" : NAVY, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 14, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", textDecoration: "none", opacity: disabled ? 0.45 : 1 };
  const inner = <><Icon name={icon} size={24} />{label}</>;
  return href ? <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" style={style}>{inner}</a> : <button onClick={onClick} disabled={disabled} style={style}>{inner}</button>;
}

// Wraps one of the old edit panels so each change saves right away
export function LiveFields({ c, onUpdate, Panel }) {
  const ref = useRef(c);
  const [f, setF] = useState(c);
  const set = (k, v) => { ref.current = { ...ref.current, [k]: v }; setF(ref.current); onUpdate(ref.current); };
  return <Panel f={f} set={set} />;
}

function Fold({ icon, title, sub, children }) {
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ padding: 0 }}>
      <button onClick={() => setOpen((o) => !o)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", border: 0, background: "none", fontFamily: "inherit", cursor: "pointer", textAlign: "left", minHeight: 60 }}>
        <span style={{ color: NAVY, display: "flex", width: 28, justifyContent: "center" }}><Icon name={icon} size={24} /></span>
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 16, fontWeight: 800, color: "#101640" }}>{title}</div>{sub && <div style={{ fontSize: 13, color: "#555f82", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</div>}</div>
        <span style={{ color: "#101640", display: "flex", transform: open ? "rotate(90deg)" : "none" }}><Icon name="chevron" size={20} /></span>
      </button>
      {open && <div style={{ padding: "0 16px 14px" }}>{children}</div>}
    </Card>
  );
}

function NapaHex({ size = 30 }) {
  return <img src={shield} alt="NAPA" width={size * 1.03} height={size} style={{ display: "block" }} />;
}

// The six full calendar months before this one (same rule as the spend levels)
export function lastSixMonths() {
  const now = new Date();
  return [6, 5, 4, 3, 2, 1].map((i) => { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });
}
const money = (n) => n >= 10000 ? `$${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}K` : n >= 1000 ? `$${(n / 1000).toFixed(1)}K` : `$${Math.round(n)}`;

function SpendBanner({ c, tier }) {
  const months = lastSixMonths();
  const vals = months.map((m) => parseFloat((c.spendHistory || []).find((h) => h.month === m)?.amount) || 0);
  const avg = vals.reduce((a, b) => a + b, 0) / 6;
  const recent = vals.slice(3).reduce((a, b) => a + b, 0), before = vals.slice(0, 3).reduce((a, b) => a + b, 0);
  const trend = before === 0 && recent === 0 ? null : before === 0 || recent > before * 1.1 ? ["Rising", "#1f9d4c"] : recent < before * 0.9 ? ["Falling", "#c62828"] : ["Steady", "#1f9d4c"];
  const max = Math.max(...vals, 1);
  const monthColor = (v) => v >= 10000 ? "#ffd24a" : v >= 5000 ? "#4f9dff" : v >= 2500 ? "#e5e9f0" : "#ff5c5c";
  const monthName = months.map((m) => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString("en-US", { month: "short" }));
  return (
    <div style={{ borderRadius: 16, background: tier.grad, color: tier.text, padding: "14px 16px", boxShadow: "0 3px 0 rgba(0,0,0,.25), 0 6px 14px rgba(0,0,0,.2)", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(120deg,rgba(255,255,255,.22) 0%,rgba(255,255,255,0) 40%)" }} />
      <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: ".08em", textShadow: "0 1px 2px rgba(0,0,0,.35)" }}>MONTHLY SPEND</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 2 }}>
            <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1, textShadow: "0 2px 3px rgba(0,0,0,.35)" }}>{tier.value === "" ? "$0" : money(avg)}</div>
            {trend && <span style={{ background: trend[1], color: "#fff", fontWeight: 800, fontSize: 13, borderRadius: 14, padding: "4px 12px", boxShadow: "0 2px 0 rgba(0,0,0,.25)" }}>{trend[0]}</span>}
          </div>
          <div style={{ fontSize: 12, opacity: 0.9, marginTop: 2 }}>6-month average</div>
        </div>
        <div style={{ flex: "none", width: 150 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8 }}><NapaHex size={26} /><span style={{ fontSize: 22, fontWeight: 800, letterSpacing: ".02em", textShadow: "0 1px 3px rgba(0,0,0,.4)" }}>{tier.name}</span></div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 62, marginTop: 6, background: "rgba(0,0,0,.32)", borderRadius: 10, padding: "6px 8px 4px" }}>
            {vals.map((v, i) => (
              <div key={i} title={`${monthName[i]}: $${Math.round(v).toLocaleString()}`} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: 2 }}>
                <div style={{ width: "100%", height: `${Math.max(6, (v / max) * 100)}%`, minHeight: 4, borderRadius: "3px 3px 0 0", background: monthColor(v), boxShadow: "0 1px 0 rgba(0,0,0,.3)" }} />
                <div style={{ fontSize: 9, fontWeight: 700, opacity: 0.9, lineHeight: 1 }}>{monthName[i]}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function categorySummary(items) {
  const m = new Map();
  items.forEach((i) => { const k = i.category || "Other"; const r = m.get(k) || { name: k, have: 0, par: 0, count: 0, low: 0, ok: 0 }; r.have += i.currentStock || 0; r.par += i.parLevel || 0; r.count++; if (i.currentStock < i.parLevel) r.low++; else r.ok++; m.set(k, r); });
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export const barColor = (ok, count) => { const p = count ? ok / count : 1; return p >= 1 ? "#1f9d4c" : p < 0.3 ? "#c62828" : "#d99a00"; };

function Legend() {
  return (
    <div style={{ borderRadius: 16, background: "linear-gradient(#0e00b8,#060066)", color: "#fff", padding: "12px 14px", boxShadow: SHADOW }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".06em", marginBottom: 8 }}>CUSTOMER LEVELS · MONTHLY SPEND</div>
      <div style={{ display: "flex", gap: 6 }}>
        {[["GOLD", "$10,000+", "linear-gradient(#ffe27a,#e0a800)", "#3a2a00"], ["BLUE", "$5K – $10K", "linear-gradient(#4d8dff,#1747c8)", "#fff"], ["SILVER", "$2.5K – $5K", "linear-gradient(#f4f6f9,#b9c0cb)", "#2b3340"], ["RED", "$0 – $2.5K", "linear-gradient(#ff5a5a,#c40000)", "#fff"]].map(([n, r, g, col]) => (
          <div key={n} style={{ flex: 1, textAlign: "center" }}><div style={{ background: g, color: col, borderRadius: 14, fontWeight: 800, fontSize: 13, padding: "5px 0", boxShadow: "0 2px 0 rgba(0,0,0,.3)" }}>{n}</div><div style={{ fontSize: 11, marginTop: 4, opacity: 0.95 }}>{r}</div></div>
        ))}
      </div>
    </div>
  );
}

// sections: [{icon,title,sub,node}] collapsible rows holding the existing panels
export default function AccountScreen({ c, tier, status, spend, priBadge, mapLink, busy, visitDaysNode, sections, onBack, onVisit, onBrief, onLog, onEdit, onOpenShelf, onDeliver }) {
  const items = c.inventory || [];
  const low = items.filter((i) => i.currentStock < i.parLevel);
  const cats = useMemo(() => categorySummary(items), [items]);
  const address = c.fullAddress || c.address;
  const sub = [c.acctNum && `Acct #${c.acctNum}`, c.type, c.priority && `${c.priority} priority`].filter(Boolean).join(" · ");
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 150, background: "linear-gradient(#eef1fb,#f2f4fa)", overflowY: "auto", fontFamily: FONT, color: BODY, paddingBottom: "calc(env(safe-area-inset-bottom) + 90px)" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 5, background: HEAD, color: "#fff", borderBottom: `4px solid ${YELLOW}`, boxShadow: "0 3px 8px rgba(0,0,0,.25)", padding: "calc(env(safe-area-inset-top) + 12px) 14px 12px", display: "flex", alignItems: "center", gap: 10 }}>
        <button onClick={onBack} aria-label="Back" style={{ width: 42, height: 42, borderRadius: 12, border: 0, background: "linear-gradient(#2a1fd6,#0c0080)", boxShadow: "0 2px 0 #04004a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flex: "none" }}><Icon name="back" size={22} /></button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2 }}>{c.name}</div>
          <div style={{ fontSize: 13, opacity: 0.9 }}>{sub || c.town}</div>
        </div>
        <button onClick={onEdit} style={{ minHeight: 42, padding: "0 16px", borderRadius: 12, border: 0, background: GOLD_BTN, boxShadow: "0 3px 0 #c9a200", color: "#1a1a1a", fontWeight: 800, fontSize: 16, fontFamily: "inherit", cursor: "pointer", flex: "none" }}>Edit</button>
      </div>
      <div style={{ ...column, padding: "12px 12px 0", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <Action icon="phone" label="Call" href={c.phone ? `tel:${c.phone}` : undefined} onClick={onEdit} disabled={!c.phone} />
          <Action icon="navigate" label="Navigate" href={address ? mapLink : undefined} onClick={onEdit} disabled={!address} />
          <Action icon="visit" label={c.isStocking ? "Shelf Count" : "Visit"} primary onClick={onVisit} disabled={busy} />
          <Action icon="shelf" label="Brief" onClick={onBrief} />
        </div>
        {onDeliver && <button onClick={onDeliver} style={{ minHeight: 48, borderRadius: 14, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}><Icon name="truck" size={22} />Deliver today</button>}

        <SpendBanner c={c} tier={tier} />

        <Card style={{ padding: "12px 16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 10 }}>
            {priBadge}{status}{spend}
            <span style={{ flex: 1 }} />
            <button onClick={onLog} style={{ minHeight: 36, padding: "0 14px", borderRadius: 10, border: `1.5px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>Quick log</button>
          </div>
          {address
            ? <a href={mapLink} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800, color: BODY, textDecoration: "none" }}><span style={{ color: NAVY, display: "flex" }}><Icon name="pin" size={20} /></span>{address}</a>
            : <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, color: GRAY }}><Icon name="pin" size={20} />No address yet</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800, marginTop: 8 }}><span style={{ color: NAVY, display: "flex" }}><Icon name="phone" size={20} /></span>{[c.contact, c.phone].filter(Boolean).join(" · ") || <span style={{ color: GRAY, fontWeight: 600 }}>No phone yet</span>}</div>
          {c.email && <div style={{ fontSize: 14, color: GRAY, marginTop: 6 }}>{c.email}</div>}
          <div style={{ borderTop: "1px solid #e8ecf6", marginTop: 12, paddingTop: 12 }}>{visitDaysNode}</div>
        </Card>

        {c.isStocking && (
          <Card style={{ borderTop: `5px solid ${YELLOW}`, padding: "12px 16px 14px" }}>
            <Label>Stocking account</Label>
            <div style={{ display: "flex", marginTop: 10 }}>
              {[[items.length, "Shelf items", NAVY], [low.length, "To reorder", low.length ? "#c62828" : GREEN], [c.lastVisit ? fmtDate(c.lastVisit) : "None", "Last visit", "#1f7a3c"]].map(([v, l, col], k) => (
                <div key={l} style={{ flex: 1, textAlign: "center", borderLeft: k ? "1px solid #e8ecf6" : "none" }}><div style={{ fontSize: typeof v === "number" ? 30 : 20, fontWeight: 800, color: col, lineHeight: typeof v === "number" ? 1.1 : "33px" }}>{v}</div><div style={{ fontSize: 13, fontWeight: 700, color: "#101640" }}>{l}</div></div>
              ))}
            </div>
            {low.length > 0 && <button onClick={onVisit} style={{ width: "100%", marginTop: 12, background: "#fdecea", border: 0, borderRadius: 10, padding: "11px 12px", display: "flex", alignItems: "center", gap: 8, color: "#c62828", fontSize: 16, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", boxShadow: "inset 0 0 0 1px #f6c9c5" }}><Icon name="warn" size={20} />Reorder needed<span style={{ flex: 1 }} /><span style={{ fontSize: 14 }}>Build pick sheet ›</span></button>}
            <div style={{ marginTop: 6 }}>
              {cats.map((k) => {
                const pct = Math.max(3, Math.min(100, k.count ? (k.ok / k.count) * 100 : 100));
                const col = barColor(k.ok, k.count);
                return (
                  <div key={k.name} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderTop: "1px solid #e8ecf6" }}>
                    <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 16, fontWeight: 800 }}>{k.name}</div><div style={{ fontSize: 13, color: "#555f82", fontWeight: 600 }}>{k.count} part numbers</div><div style={{ height: 7, borderRadius: 4, background: "#dfe5f5", marginTop: 5, boxShadow: "inset 0 1px 2px rgba(0,0,0,.12)" }}><div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: col }} /></div></div>
                    <div style={{ textAlign: "right", flex: "none", width: 96, fontSize: 14, fontWeight: 800, color: col }}>{k.low ? `${k.low} to order` : "All stocked"}</div>
                  </div>
                );
              })}
            </div>
            <button onClick={onOpenShelf} style={{ width: "100%", minHeight: 52, marginTop: 10, borderRadius: 14, border: 0, background: GOLD_BTN, color: "#1a1a1a", fontSize: 17, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", boxShadow: "0 3px 0 #c9a200, 0 6px 10px rgba(200,160,0,.3)", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>See all {items.length} items on the shelf <Icon name="chevron" size={20} /></button>
          </Card>
        )}

        {sections.map((s) => <Fold key={s.title} icon={s.icon} title={s.title} sub={s.sub}>{s.node}</Fold>)}
        <Legend />
      </div>
    </div>
  );
}
