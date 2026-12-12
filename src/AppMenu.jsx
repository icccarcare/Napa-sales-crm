import { useState } from "react";
import { NAVY, RED } from "./ui";

// Plain white "hamburger + MENU" in the top right of every main screen, like a website
export default function AppMenu({ overdue, onTeam, onAdd, onDashboard, onCalls, onPromos, onInventory, onSignOut }) {
  const [open, setOpen] = useState(false);
  const pick = (action) => () => { setOpen(false); action(); };
  const badge = <span style={{ background: RED, color: "#fff", borderRadius: 20, padding: "1px 7px", fontSize: 12, marginLeft: 8 }}>{overdue}</span>;
  const items = [["＋", "Add customer", onAdd], ["🏆", "Team Board", onTeam], ["📊", "Dashboard", onDashboard], ["📋", "Call List", onCalls], ["🏷️", "Promos", onPromos], ["📦", "Inventory", onInventory]];
  if (onSignOut) items.push(["🚪", "Sign out", onSignOut]);
  const bar = <span style={{ display: "block", width: 28, height: 3, borderRadius: 2, background: "#fff" }} />;

  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <button onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open} style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: "none", border: 0, padding: "2px 4px", color: "#fff", fontFamily: "inherit", cursor: "pointer" }}>
        {bar}{bar}{bar}
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".06em", lineHeight: 1 }}>MENU</span>
        {overdue > 0 && <span style={{ position: "absolute", top: -4, right: -8, background: RED, color: "#fff", borderRadius: 20, padding: "0 6px", fontSize: 11, fontWeight: 800 }}>{overdue}</span>}
      </button>
      {open && <>
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0 }} />
        <div style={{ position: "absolute", right: 0, top: "calc(100% + 8px)", width: 220, background: "#fff", borderRadius: 12, overflow: "hidden", boxShadow: "0 12px 32px rgba(0,0,0,.3)", border: "1.5px solid #dde5f4" }}>
          {items.map(([icon, label, action]) => (
            <button key={label} onClick={pick(action)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "14px 16px", background: "#fff", border: 0, borderTop: label === "Sign out" ? "2px solid #dde5f4" : "1px solid #f1f5f9", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
              <span>{icon}</span>{label}{label === "Call List" && overdue > 0 && badge}
            </button>
          ))}
        </div>
      </>}
    </div>
  );
}
