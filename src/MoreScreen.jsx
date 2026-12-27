import { useState, useEffect } from "react";
import useTeam from "./team";
import useVehicles, { isMoving, atStore, seenText } from "./useVehicles";
import VehicleScreen from "./VehicleScreen";
import { NAVY, RED, YELLOW, GREEN, GRAY, column } from "./ui";
import { supabase } from "./supabase";
import useFxSettings, { setFx, isDecember } from "./fxSettings";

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


// Turns on phone alerts for new deliveries. On iPhone this only works from the Home Screen app.
const b64ToBytes = (b64) => { const pad = "=".repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))); };
function AlertsCard() {
  const { me } = useTeam();
  const [state, setState] = useState("checking"); // checking | unsupported | needs-install | off | on | blocked | busy | error
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { setState(ios && !standalone ? "needs-install" : "unsupported"); return; }
    if (Notification.permission === "denied") { setState("blocked"); return; }
    navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription()).then((sub) => setState(sub && Notification.permission === "granted" ? "on" : "off")).catch(() => setState("off"));
  }, []);
  // Remember which person this phone belongs to, so drivers get the Ready alerts and the picker gets the picking reminder
  useEffect(() => {
    if (state !== "on" || !me?.name) return;
    navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription()).then((sub) => { if (sub) supabase.from("push_subscriptions").update({ member: me.name }).eq("endpoint", sub.endpoint).then(() => {}); }).catch(() => {});
  }, [state, me?.name]);
  const turnOn = async () => {
    setState("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "blocked" : "off"); return; }
      const reg = await navigator.serviceWorker.ready;
      const r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/push-send`);
      const { publicKey } = await r.json();
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
      const j = sub.toJSON();
      const { error } = await supabase.from("push_subscriptions").upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, who: navigator.userAgent.slice(0, 120), member: me?.name || null }, { onConflict: "endpoint" });
      setState(error ? "error" : "on");
    } catch { setState("error"); }
  };
  const turnOff = async () => {
    try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) { await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe(); } } catch { /* ignore */ }
    setState("off");
  };
  const msg = {
    checking: "", unsupported: "This phone or browser can't show alerts.",
    "needs-install": "On iPhone, first add the app to your Home Screen (see Install above), then open it from the icon and come back here.",
    blocked: "Alerts are blocked. Turn them on for NAPA CRM in your phone's Settings, then come back.",
    error: "Something went wrong. Try again in a minute.",
  }[state];
  return (
    <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid #dde5f4", marginTop: 14, padding: "12px 14px" }}>
      <div style={{ fontSize: 16, fontWeight: 800, color: NAVY }}>Delivery alerts</div>
      <div style={{ fontSize: 13, color: GRAY, margin: "2px 0 10px" }}>Buzz this phone when a new delivery comes in from an emailed invoice.</div>
      {msg && <div style={{ fontSize: 14, color: state === "error" || state === "blocked" ? RED : "#2a3550", marginBottom: 8, lineHeight: 1.4 }}>{msg}</div>}
      {(state === "off" || state === "error" || state === "busy") && <button onClick={turnOn} disabled={state === "busy"} style={{ width: "100%", minHeight: 48, borderRadius: 12, border: 0, background: "linear-gradient(#ffd75e,#f5b800)", boxShadow: "0 3px 0 #c9a200", color: NAVY, fontWeight: 800, fontSize: 16, fontFamily: "inherit", cursor: "pointer", opacity: state === "busy" ? 0.6 : 1 }}>{state === "busy" ? "Turning on…" : "Turn on alerts"}</button>}
      {state === "on" && <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ flex: 1, color: "#0b6b32", fontWeight: 800, fontSize: 15 }}>Alerts are on for this phone</span><button onClick={turnOff} style={{ minHeight: 40, padding: "0 14px", borderRadius: 10, border: "2px solid #dde5f4", background: "#fff", color: NAVY, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}>Turn off</button></div>}
    </div>
  );
}

// Who drives: they get the Ready alert right away. Everyone gets the 5 minute reminder.
function EffectsCard() {
  const fx = useFxSettings();
  const dec = isDecember();
  const tog = (on) => <span style={{ flex: "none", width: 48, height: 28, borderRadius: 14, background: on ? GREEN : "#c9d1ea", position: "relative", display: "inline-block" }}><span style={{ position: "absolute", top: 2, left: on ? 22 : 2, width: 24, height: 24, borderRadius: 12, background: "#fff", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} /></span>;
  const line = (name, title, sub, on) => (
    <button onClick={() => setFx(name, !on)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", background: "none", border: 0, borderTop: "1px solid #e6eaf5", padding: "10px 0", fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
      <span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 15, fontWeight: 800, color: "#101640" }}>{title}</span><span style={{ display: "block", fontSize: 12, color: GRAY }}>{sub}</span></span>
      {tog(on)}
    </button>
  );
  return (
    <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid #dde5f4", marginTop: 14, padding: "12px 14px" }}>
      <div style={{ fontSize: 16, fontWeight: 800, color: NAVY }}>Screen effects</div>
      <div style={{ fontSize: 13, color: GRAY, margin: "2px 0 8px" }}>These only change this phone. They are always off on ticket and trip screens.</div>
      {line("weather", "Weather effects", "Rain and thunderstorms show up when it is really happening in Pilot Point", fx.weather)}
      {dec && line("snow", "Holiday snow", "Falling snow that piles up along the bottom. Shows only in December", fx.snow)}
    </div>
  );
}
function DriversCard() {
  const [people, setPeople] = useState([]);
  useEffect(() => { supabase.from("team_members").select("id, name, drives").eq("active", true).order("sort_order").order("name").then(({ data }) => setPeople(data || [])); }, []);
  const flip = async (p) => {
    const next = !p.drives;
    setPeople((l) => l.map((x) => (x.id === p.id ? { ...x, drives: next } : x)));
    const { error } = await supabase.from("team_members").update({ drives: next }).eq("id", p.id);
    if (error) setPeople((l) => l.map((x) => (x.id === p.id ? { ...x, drives: !next } : x)));
  };
  const tog = (on) => <span style={{ flex: "none", width: 48, height: 28, borderRadius: 14, background: on ? GREEN : "#c9d1ea", position: "relative", display: "inline-block" }}><span style={{ position: "absolute", top: 2, left: on ? 22 : 2, width: 24, height: 24, borderRadius: 12, background: "#fff", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} /></span>;
  return (
    <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid #dde5f4", marginTop: 14, padding: "12px 14px" }}>
      <div style={{ fontSize: 16, fontWeight: 800, color: NAVY }}>Who drives</div>
      <div style={{ fontSize: 13, color: GRAY, margin: "2px 0 8px" }}>Drivers get a phone alert the moment an order is ready. Everyone gets one if no driver has taken it after 5 minutes. Whoever starts picking gets one if it takes over 8 minutes.</div>
      {people.map((p) => (
        <button key={p.id} onClick={() => flip(p)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", background: "none", border: 0, borderTop: "1px solid #e6eaf5", padding: "10px 0", fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
          <span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 15, fontWeight: 800, color: "#101640" }}>{p.name}</span><span style={{ display: "block", fontSize: 12, color: GRAY }}>{p.drives ? "Gets Ready alerts right away" : "Gets the 5 minute reminder only"}</span></span>
          {tog(p.drives)}
        </button>
      ))}
      <div style={{ fontSize: 12, color: GRAY, marginTop: 6 }}>Each person also needs to turn on alerts on their own phone, with their name picked on Home.</div>
    </div>
  );
}

// "More": everything that isn't in the bottom bar, one tap away
export default function MoreScreen({ overdue, go, onSignOut, onBack }) {
  const { me } = useTeam();
  const items = [
    ["Deliveries", "Today's stops, with Go buttons", () => go("deliveries")],
    ["Delivery report", "Times, parts, shorts and who did what", () => go("deliveryReport")],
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
        <AlertsCard />
        <DriversCard />
        <EffectsCard />
        {onSignOut && <button onClick={onSignOut} style={{ marginTop: 14, width: "100%", minHeight: 50, borderRadius: 12, border: "2px solid #dde5f4", background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" }}>Sign out</button>}
        <div style={{ textAlign: "center", color: GRAY, fontSize: 13, marginTop: 14 }}>The bottom bar keeps what you use all day. Everything else lives here.</div>
      </div>
    </div>
  );
}
