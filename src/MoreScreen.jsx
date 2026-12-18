import { useState, useEffect } from "react";
import useTeam from "./team";
import useVehicles, { isMoving, atStore, seenText } from "./useVehicles";
import VehicleScreen from "./VehicleScreen";
import { NAVY, RED, YELLOW, GREEN, GRAY, column } from "./ui";

const row = { display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 60, padding: "10px 14px", background: "#fff", border: 0, borderTop: "1px solid #eef2f9", fontFamily: "inherit", cursor: "pointer", textAlign: "left" };

export function Top({ title, onBack, right }) {
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 20, background: NAVY, color: "#fff", borderBottom: `4px solid ${YELLOW}`, padding: "calc(env(safe-area-inset-top) + 12px) 14px 12px", display: "flex", alignItems: "center", gap: 10 }}>
      {onBack && <button onClick={onBack} aria-label="Back" style={{ background: "rgba(255,255,255,.15)", border: 0, color: "#fff", fontSize: 22, width: 38, height: 38, borderRadius: 10, cursor: "pointer" }}>‹</button>}
      <div style={{ flex: 1, fontSize: 20, fontWeight: 800 }}>{title}</div>
      {right}
    </div>
  );
}

// Delivery cars: pick a car to see its trips, fuel and engine
export function CarsScreen({ onBack }) {
  const cars = useVehicles();
  const [open, setOpen] = useState(null);
  return (
    <div>
      <Top title="Delivery cars" onBack={onBack} />
      <div style={{ ...column, padding: 12 }}>
        <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid #dde5f4", overflow: "hidden" }}>
          {cars.length === 0 && <div style={{ padding: 14, color: GRAY }}>No car reports yet.</div>}
          {cars.map((c, i) => {
            const fuel = c.stats?.fuelLevel;
            return <button key={c.imei} onClick={() => setOpen(c)} style={{ ...row, borderTop: i ? "1px solid #eef2f9" : 0 }}>
              <span style={{ width: 12, height: 12, borderRadius: 6, background: isMoving(c) ? GREEN : GRAY, flex: "none" }} />
              <span style={{ flex: 1 }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: NAVY }}>{c.nickname}</span><br />
                <span style={{ fontSize: 13, color: GRAY }}>{isMoving(c) ? `Driving · ${Math.round(c.last_speed)} mph` : atStore(c) ? "At NAPA" : "Parked"} · {seenText(c.last_seen)}{fuel != null ? ` · ${Math.round(fuel)}% fuel` : ""}</span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 800, color: NAVY }}>Trips ›</span>
            </button>;
          })}
        </div>
      </div>
      {open && <VehicleScreen car={open} onClose={() => setOpen(null)} />}
    </div>
  );
}


// Shows how to put the app on the phone's home screen (hidden once it is installed)
function InstallCard() {
  const [ask, setAsk] = useState(null); // Android/Chrome gives a real Install button
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = (e) => { e.preventDefault(); setAsk(e); };
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);
  const installed = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone;
  if (installed) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return (
    <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid #dde5f4", marginTop: 14, overflow: "hidden" }}>
      <button onClick={() => (ask ? ask.prompt() : setOpen(!open))} style={{ ...row, borderTop: 0 }}>
        <img src="/icons/icon-192.png" alt="" style={{ width: 40, height: 40, borderRadius: 9, flex: "none" }} />
        <span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 16, fontWeight: 800, color: NAVY }}>Install on your phone</span><span style={{ display: "block", fontSize: 13, color: GRAY, marginTop: 2 }}>Opens like an app, with its own icon</span></span>
        <span style={{ color: GRAY, fontSize: 20 }}>{ask ? "+" : open ? "⌃" : "›"}</span>
      </button>
      {open && !ask && (
        <div style={{ padding: "4px 16px 14px", fontSize: 14, lineHeight: 1.5, color: "#2a3550" }}>
          {ios ? <>
            <b>iPhone:</b> open this page in <b>Safari</b>, tap the <b>Share</b> button (square with an arrow at the bottom), scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.
          </> : <>
            <b>Android:</b> open this page in <b>Chrome</b>, tap the <b>⋮</b> menu at the top right, then <b>Add to Home screen</b> (or <b>Install app</b>).<br /><br />
            <b>iPhone:</b> use Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.
          </>}
        </div>
      )}
    </div>
  );
}

// "More": everything that isn't in the bottom bar, one tap away
export default function MoreScreen({ overdue, go, onSignOut, onBack }) {
  const { me } = useTeam();
  const items = [
    ["Deliveries", "Today's stops, with Go buttons", () => go("deliveries")],
    ["Delivery cars", "Live map, trips, fuel and engine", () => go("cars")],
    ["Phone calls", "Every call, who it was, add unknowns", () => go("calls")],
    ["Call list", "Customers to follow up with", () => go("callList"), overdue],
    ["Visit log", "Who visited whom, and when", () => go("log")],
    ["Sales and goals", "Daily report, scoreboard, sell-out challenge", () => go("sales")],
    ["Team board", "Who is doing what this week", () => go("team")],
    ["Territory dashboard", "Customers and spend at a glance", () => go("dashboard")],
    ["Inventory", "Stocking accounts and shelf counts", () => go("inventory")],
    ["Promos", "Current promotions", () => go("promos")],
    ["Add a customer", "New account", () => go("add")],
  ];
  return (
    <div>
      <Top title="More" onBack={onBack} right={me && <span style={{ fontSize: 13, fontWeight: 800 }}>Hi {me.name}</span>} />
      <div style={{ ...column, padding: 12, paddingBottom: 20 }}>
        <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid #dde5f4", overflow: "hidden" }}>
          {items.map(([t, s, f, badge], i) => (
            <button key={t} onClick={f} style={{ ...row, borderTop: i ? "1px solid #eef2f9" : 0 }}>
              <span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 16, fontWeight: 800, color: NAVY }}>{t}</span><span style={{ display: "block", fontSize: 13, color: GRAY, marginTop: 2 }}>{s}</span></span>
              {badge > 0 && <span style={{ background: RED, color: "#fff", borderRadius: 20, padding: "1px 8px", fontSize: 13, fontWeight: 800 }}>{badge}</span>}
              <span style={{ color: GRAY, fontSize: 20 }}>›</span>
            </button>
          ))}
        </div>
        <InstallCard />
        {onSignOut && <button onClick={onSignOut} style={{ marginTop: 14, width: "100%", minHeight: 50, borderRadius: 12, border: "2px solid #dde5f4", background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" }}>Sign out</button>}
        <div style={{ textAlign: "center", color: GRAY, fontSize: 13, marginTop: 14 }}>The bottom bar keeps what you use all day. Everything else lives here.</div>
      </div>
    </div>
  );
}
