import { useState, useMemo } from "react";
import { NAVY, YELLOW, RED, GRAY, BODY, FONT, Icon, column } from "./ui";

const SHADOW = "0 1px 3px rgba(10,0,148,.14)";
const chip = (on) => ({ flex: "none", minHeight: 40, padding: "0 16px", borderRadius: 20, border: 0, background: on ? NAVY : "#fff", color: on ? "#fff" : NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", boxShadow: on ? "none" : SHADOW, whiteSpace: "nowrap" });

export default function ShelfList({ c, onBack, onCount, onEditParts }) {
  const items = c.inventory || [];
  const [q, setQ] = useState("");
  const [view, setView] = useState("reorder");
  const [limit, setLimit] = useState(60);
  const low = useMemo(() => items.filter((i) => i.currentStock < i.parLevel), [items]);
  const cats = useMemo(() => [...new Set(items.map((i) => i.category || "Other"))].sort(), [items]);
  const term = q.trim().toLowerCase();
  const shown = useMemo(() => {
    let l = view === "reorder" ? low : view === "all" ? items : items.filter((i) => (i.category || "Other") === view);
    if (term) l = l.filter((i) => `${i.partNum} ${i.description} ${i.pos || ""}`.toLowerCase().includes(term));
    return [...l].sort((a, b) => (view === "reorder" ? a.currentStock / (a.parLevel || 1) - b.currentStock / (b.parLevel || 1) : (parseInt(a.pos) || 9999) - (parseInt(b.pos) || 9999)));
  }, [items, low, view, term]);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 160, background: "#f2f4fa", overflowY: "auto", fontFamily: FONT, color: BODY, paddingBottom: "calc(env(safe-area-inset-bottom) + 150px)" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 5, background: NAVY, color: "#fff", borderBottom: `4px solid ${YELLOW}`, padding: "calc(env(safe-area-inset-top) + 12px) 14px 12px", display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={onBack} aria-label="Back" style={{ width: 40, height: 40, borderRadius: 12, border: 0, background: "rgba(255,255,255,.15)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flex: "none" }}><Icon name="back" size={22} /></button>
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 20, fontWeight: 800 }}>Shelf</div><div style={{ fontSize: 13, opacity: 0.85, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name} · {items.length} items</div></div>
        <button onClick={onEditParts} style={{ minHeight: 40, padding: "0 12px", borderRadius: 12, border: 0, background: "rgba(255,255,255,.15)", color: "#fff", fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer", flex: "none" }}>Edit parts</button>
      </div>
      <div style={{ ...column, padding: "12px 12px 0" }}>
        <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(60); }} placeholder="Search part, name or number" style={{ width: "100%", boxSizing: "border-box", height: 48, borderRadius: 14, border: 0, boxShadow: SHADOW, padding: "0 16px", fontSize: 16, fontFamily: "inherit", background: "#fff" }} />
        <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "12px 0 4px" }}>
          <button style={chip(view === "reorder")} onClick={() => { setView("reorder"); setLimit(60); }}>Reorder {low.length}</button>
          <button style={chip(view === "all")} onClick={() => { setView("all"); setLimit(60); }}>All {items.length}</button>
          {cats.map((k) => <button key={k} style={chip(view === k)} onClick={() => { setView(k); setLimit(60); }}>{k}</button>)}
        </div>
        <div style={{ background: "#fff", borderRadius: 16, boxShadow: SHADOW, marginTop: 8, overflow: "hidden" }}>
          {shown.length === 0 && <div style={{ padding: 30, textAlign: "center", color: GRAY }}>{view === "reorder" ? "Nothing needs reordering." : "No matching parts."}</div>}
          {shown.slice(0, limit).map((i, k) => {
            const need = Math.max(0, i.parLevel - i.currentStock);
            const pct = Math.max(4, Math.min(100, (i.currentStock / (i.parLevel || 1)) * 100));
            const col = need === 0 ? "#0b6b38" : i.currentStock === 0 || pct < 30 ? "#b3261e" : "#d99a00";
            return (
              <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderTop: k ? "1px solid #e8ecf6" : "none" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>{i.description}</div>
                  <div style={{ fontSize: 13, color: "#555f82" }}>Part number {i.partNum || "—"}{i.pos ? ` · POS ${i.pos}` : ""}</div>
                  <div style={{ height: 6, borderRadius: 3, background: "#dfe5f5", marginTop: 7 }}><div style={{ width: `${pct}%`, height: "100%", borderRadius: 3, background: col }} /></div>
                </div>
                <div style={{ textAlign: "right", flex: "none", width: 78 }}>
                  <div style={{ fontSize: 22, fontWeight: 800, color: col, lineHeight: 1.1 }}>{i.currentStock}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#555f82" }}>on shelf</div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: need ? RED : "#0b6b38" }}>{need ? `Order ${need}` : "OK"}</div>
                </div>
              </div>
            );
          })}
        </div>
        {shown.length > limit && <button onClick={() => setLimit((n) => n + 100)} style={{ width: "100%", minHeight: 48, marginTop: 10, borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" }}>Show more ({shown.length - limit} left)</button>}
      </div>
      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 170, background: "#fff", borderTop: "1px solid #dde3f2", padding: "10px 12px calc(env(safe-area-inset-bottom) + 10px)" }}>
        <div style={{ ...column }}>
          <button onClick={() => onCount(c)} style={{ width: "100%", minHeight: 54, borderRadius: 14, border: 0, background: YELLOW, color: "#1a1a1a", fontSize: 17, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", boxShadow: "0 3px 0 #c9a200" }}>Start shelf count</button>
        </div>
      </div>
    </div>
  );
}
