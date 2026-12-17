import { useState, useMemo } from "react";
import { NAVY, YELLOW, RED, GRAY, BODY, FONT, Icon, column } from "./ui";
import { categorySummary, barColor } from "./AccountScreen";

const SHADOW = "0 1px 3px rgba(10,0,148,.14)";
const chip = (on) => ({ flex: "none", minHeight: 40, padding: "0 16px", borderRadius: 20, border: 0, background: on ? NAVY : "#fff", color: on ? "#fff" : NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", boxShadow: on ? "none" : SHADOW, whiteSpace: "nowrap" });

export default function ShelfList({ c, onBack, onCount, onEditParts }) {
  const items = c.inventory || [];
  const [q, setQ] = useState("");
  const [view, setView] = useState("all");
  const [open, setOpen] = useState({});
  const low = useMemo(() => items.filter((i) => i.currentStock < i.parLevel), [items]);
  const term = q.trim().toLowerCase();
  const groups = useMemo(() => {
    let l = view === "reorder" ? low : items;
    if (term) l = l.filter((i) => `${i.partNum} ${i.description} ${i.pos || ""}`.toLowerCase().includes(term));
    const sums = new Map(categorySummary(l).map((k) => [k.name, k]));
    return [...sums.values()].map((k) => ({ ...k, rows: l.filter((i) => (i.category || "Other") === k.name).sort((a, b) => (view === "reorder" ? a.currentStock / (a.parLevel || 1) - b.currentStock / (b.parLevel || 1) : (parseInt(a.pos) || 9999) - (parseInt(b.pos) || 9999))) }));
  }, [items, low, view, term]);
  const isOpen = (k) => (term ? true : open[k] ?? view === "reorder");
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 160, background: "#f2f4fa", overflowY: "auto", fontFamily: FONT, color: BODY, paddingBottom: "calc(env(safe-area-inset-bottom) + 150px)" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 5, background: "linear-gradient(180deg,#0e00b8,#0A0094 55%,#060066)", color: "#fff", borderBottom: `4px solid ${YELLOW}`, padding: "calc(env(safe-area-inset-top) + 12px) 14px 12px", display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={onBack} aria-label="Back" style={{ width: 40, height: 40, borderRadius: 12, border: 0, background: "rgba(255,255,255,.15)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flex: "none" }}><Icon name="back" size={22} /></button>
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 20, fontWeight: 800 }}>Shelf</div><div style={{ fontSize: 13, opacity: 0.85, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name} · {items.length} items</div></div>
        <button onClick={onEditParts} style={{ minHeight: 40, padding: "0 12px", borderRadius: 12, border: 0, background: "rgba(255,255,255,.15)", color: "#fff", fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer", flex: "none" }}>Edit parts</button>
      </div>
      <div style={{ ...column, padding: "12px 12px 0" }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search part, name or number" style={{ width: "100%", boxSizing: "border-box", height: 48, borderRadius: 14, border: 0, boxShadow: SHADOW, padding: "0 16px", fontSize: 16, fontFamily: "inherit", background: "#fff" }} />
        <div style={{ display: "flex", gap: 8, padding: "12px 0 4px" }}>
          <button style={chip(view === "all")} onClick={() => setView("all")}>All {items.length}</button>
          <button style={chip(view === "reorder")} onClick={() => setView("reorder")}>Reorder {low.length}</button>
        </div>
        {groups.length === 0 && <div style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, marginTop: 8, padding: 30, textAlign: "center", color: GRAY }}>{view === "reorder" ? "Nothing needs reordering." : "No matching parts."}</div>}
        {groups.map((g) => {
          const col = barColor(g.have, g.par), pct = Math.max(3, Math.min(100, g.par ? (g.have / g.par) * 100 : 100)), op = isOpen(g.name);
          return (
            <div key={g.name} style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, marginTop: 10, overflow: "hidden" }}>
              <button onClick={() => setOpen((o) => ({ ...o, [g.name]: !op }))} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", border: 0, background: "none", fontFamily: "inherit", cursor: "pointer", textAlign: "left", borderLeft: `5px solid ${YELLOW}` }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 17, fontWeight: 800, color: NAVY }}>{g.name} <span style={{ color: "#555f82", fontWeight: 600, fontSize: 14 }}>({g.count})</span></div>
                  <div style={{ height: 7, borderRadius: 4, background: "#dfe5f5", marginTop: 7 }}><div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: col }} /></div>
                </div>
                <div style={{ textAlign: "right", flex: "none" }}><div style={{ fontSize: 14, fontWeight: 800, color: col }}>{g.have} of {g.par}</div>{g.low > 0 && <div style={{ fontSize: 12, fontWeight: 800, color: RED }}>{g.low} to order</div>}</div>
                <span style={{ color: NAVY, display: "flex", transform: op ? "rotate(90deg)" : "none" }}><Icon name="chevron" size={20} /></span>
              </button>
              {op && g.rows.slice(0, 200).map((i) => {
                const need = Math.max(0, i.parLevel - i.currentStock);
                const p = Math.max(4, Math.min(100, (i.currentStock / (i.parLevel || 1)) * 100));
                const c2 = need === 0 ? "#1f9d4c" : i.currentStock === 0 || p < 30 ? "#c62828" : "#d99a00";
                return (
                  <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 16px", borderTop: "1px solid #e8ecf6" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 16, fontWeight: 800 }}>{i.description}</div>
                      <div style={{ fontSize: 13, color: "#555f82" }}>Part number {i.partNum || "—"}{i.pos ? ` · POS ${i.pos}` : ""}</div>
                      <div style={{ height: 6, borderRadius: 3, background: "#dfe5f5", marginTop: 6 }}><div style={{ width: `${p}%`, height: "100%", borderRadius: 3, background: c2 }} /></div>
                    </div>
                    <div style={{ textAlign: "right", flex: "none", width: 78 }}>
                      <div style={{ fontSize: 22, fontWeight: 800, color: c2, lineHeight: 1.1 }}>{i.currentStock}</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#555f82" }}>on shelf</div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: need ? RED : "#1f9d4c" }}>{need ? `Order ${need}` : "OK"}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 170, background: "#fff", borderTop: "1px solid #dde3f2", padding: "10px 12px calc(env(safe-area-inset-bottom) + 10px)" }}>
        <div style={{ ...column }}>
          <button onClick={() => onCount(c)} style={{ width: "100%", minHeight: 54, borderRadius: 14, border: 0, background: "linear-gradient(#ffd75e,#f5b800)", color: "#1a1a1a", fontSize: 17, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", boxShadow: "0 3px 0 #c9a200" }}>Start shelf count</button>
        </div>
      </div>
    </div>
  );
}
