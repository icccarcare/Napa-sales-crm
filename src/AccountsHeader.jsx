import { useState } from "react";
import { NAVY, RED, YELLOW, HomeLogo } from "./ui";

// Slim home header: logo on the left, Add and Menu on the right
export default function AccountsHeader({ overdue, onAdd, onDashboard, onCalls, onPromos, onInventory, onSignOut }) {
  const [open, setOpen] = useState(false);
  const pick = (action) => () => { setOpen(false); action(); };
  const button = { padding: "10px 14px", borderRadius: 8, border: 0, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap" };
  const badge = <span style={{ background: RED, color: "#fff", borderRadius: 20, padding: "1px 7px", fontSize: 12, marginLeft: 8 }}>{overdue}</span>;
  const items = [["📊", "Dashboard", onDashboard], ["📋", "Call List", onCalls], ["🏷️", "Promos", onPromos], ["📦", "Inventory", onInventory]];
  if (onSignOut) items.push(["🚪", "Sign out", onSignOut]);

  return (
    <header style={{ position: "sticky", top: 0, zIndex: 50, background: NAVY, borderBottom: `4px solid ${YELLOW}` }}>
      <div style={{ maxWidth: 1440, margin: "0 auto", padding: "calc(env(safe-area-inset-top) + 9px) 14px 9px", display: "flex", alignItems: "center", gap: 8 }}>
        <HomeLogo />
        <div style={{ flex: 1 }} />
        <button onClick={onAdd} style={{ ...button, background: RED, color: "#fff" }}>＋ Add</button>
        <div style={{ position: "relative" }}>
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} style={{ ...button, background: YELLOW, color: NAVY }}>☰ Menu{overdue > 0 && badge}</button>
          {open && <>
            <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0 }} />
            <div style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", width: 220, background: "#fff", borderRadius: 12, overflow: "hidden", boxShadow: "0 12px 32px rgba(0,0,0,.3)", border: "1.5px solid #dde5f4" }}>
              {items.map(([icon, label, action]) => (
                <button key={label} onClick={pick(action)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "14px 16px", background: "#fff", border: 0, borderTop: label === "Sign out" ? "2px solid #dde5f4" : "1px solid #f1f5f9", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
                  <span>{icon}</span>{label}{label === "Call List" && overdue > 0 && badge}
                </button>
              ))}
            </div>
          </>}
        </div>
      </div>
    </header>
  );
}
