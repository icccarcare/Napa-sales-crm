import { useState, useEffect } from "react";
import { supabase } from "./supabase";
import { seenText, isMoving, atStore, mapsLink } from "./useVehicles";
import { NAVY, GRAY, GREEN, cardStyle } from "./ui";

// Trip list for one delivery car, laid out like the Bouncie app: status on top, then each day with total miles and every trip.
const t = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const dayName = (iso) => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }).toUpperCase();

// Fuel, battery, engine light and odometer as reported by the Bouncie tracker.
function health(st) {
  if (!st) return [["⛽", "Fuel", "--"], ["🔋", "Battery", "--"], ["🔧", "Engine", "--"], ["🛣️", "Odometer", "--"]];
  const fuel = st.fuelLevel != null ? Math.round(st.fuelLevel) : null;
  const bat = st.battery?.status;
  return [
    ["⛽", "Fuel", fuel == null ? "--" : `${fuel}%`, fuel != null && fuel < 25 ? (fuel < 15 ? "bad" : "warn") : ""],
    ["🔋", "Battery", bat ? bat[0].toUpperCase() + bat.slice(1) : "--", bat && bat !== "normal" ? "bad" : ""],
    ["🔧", "Engine", st.mil ? (st.mil.milOn ? "Check" : "OK") : "--", st.mil?.milOn ? "bad" : ""],
    ["🛣️", "Odometer", st.odometer != null ? Math.round(st.odometer).toLocaleString("en-US") : "--"],
  ];
}

export default function VehicleScreen({ car, onClose }) {
  const [trips, setTrips] = useState(null);
  useEffect(() => {
    let live = true;
    const load = () => supabase.rpc("vehicle_trips", { p_days: 7 }).then(({ data }) => { if (live) setTrips((data || []).filter((x) => x.imei === car.imei)); });
    load();
    const timer = setInterval(load, 30000);
    return () => { live = false; clearInterval(timer); };
  }, [car.imei]);

  const moving = isMoving(car);
  const status = moving ? `Driving · ${Math.round(car.last_speed)} mph` : atStore(car) ? "Parked at NAPA" : "Parked";
  const days = [];
  (trips || []).forEach((x) => {
    const k = new Date(x.started_at || x.ended_at).toDateString();
    let g = days.find((d) => d.k === k);
    if (!g) { g = { k, iso: x.started_at || x.ended_at, rows: [], miles: 0 }; days.push(g); }
    g.rows.push(x); g.miles += Number(x.miles || 0);
  });

  return (
    <div style={{ position: "fixed", inset: 0, background: "#f2f4fa", zIndex: 60, overflowY: "auto" }}>
      <div style={{ position: "sticky", top: 0, background: NAVY, color: "#fff", padding: "calc(env(safe-area-inset-top) + 14px) 14px 14px", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 800 }}>🚗 {car.nickname}</div>
        <button onClick={onClose} style={{ background: "#fff", color: NAVY, border: 0, borderRadius: 10, padding: "8px 14px", fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" }}>Close</button>
      </div>
      <div style={{ padding: "12px 14px 40px" }}>
        <div style={{ ...cardStyle, margin: 0, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: moving ? GREEN : GRAY, flex: "none" }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, color: NAVY }}>{status}</div>
            <div style={{ fontSize: 13, color: GRAY }}>Updated {seenText(car.last_seen)}</div>
          </div>
          <a href={mapsLink(car)} target="_blank" rel="noreferrer" style={{ fontWeight: 800, color: NAVY, fontSize: 14 }}>Map</a>
        </div>
        <div style={{ ...cardStyle, margin: "8px 0 0", padding: "12px 6px", display: "flex", textAlign: "center" }}>
          {health(car.stats).map(([icon, label, val, tone]) => <div key={label} style={{ flex: 1 }}>
            <div style={{ fontSize: 22 }}>{icon}</div>
            <div style={{ fontWeight: 800, fontSize: 15, color: tone === "bad" ? "#c0392b" : tone === "warn" ? "#b9770e" : NAVY }}>{val}</div>
            <div style={{ fontSize: 12, color: GRAY, fontWeight: 700 }}>{label}</div>
          </div>)}
        </div>
        {car.stats?.mil?.milOn && <div style={{ ...cardStyle, margin: "8px 0 0", background: "#fdecea", color: "#c0392b", fontWeight: 700 }}>Check engine light is ON{(car.stats.mil.qualifiedDtcList || []).length ? ` · codes: ${car.stats.mil.qualifiedDtcList.map((c) => c.code || c).join(", ")}` : ""}</div>}
        {trips === null && <div style={{ ...cardStyle, color: GRAY }}>Loading trips…</div>}
        {trips && trips.length === 0 && <div style={{ ...cardStyle, color: GRAY }}>No trips in the last 7 days.</div>}
        {days.map((g) => <div key={g.k}>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: 13, color: GRAY, margin: "18px 2px 6px" }}><span>{dayName(g.iso)}</span><span>{g.miles.toFixed(1)} total mi</span></div>
          {g.rows.map((x) => {
            const going = x.started_at && !x.ended_at;
            return <div key={x.transaction_id} style={{ ...cardStyle, margin: "6px 0 0", padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: going ? "#e8eefc" : undefined }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, color: NAVY }}>{going ? `Started at ${t(x.started_at)}` : `${x.started_at ? t(x.started_at) : "?"} - ${t(x.ended_at)}`}</div>
                {x.customer_name && <div style={{ fontSize: 13, color: GREEN, fontWeight: 700 }}>Stopped at {x.customer_name}</div>}
                {!going && <div style={{ fontSize: 12, color: GRAY }}>{x.trip_min || 0} min{x.idle_min ? ` · ${x.idle_min} idling` : ""}{x.max_mph ? ` · top ${Math.round(x.max_mph)} mph` : ""}{x.hard_brakes ? ` · ${x.hard_brakes} hard brake${x.hard_brakes > 1 ? "s" : ""}` : ""}</div>}
              </div>
              <div style={{ textAlign: "right", flex: "none" }}>{going ? <div style={{ fontWeight: 800, color: NAVY }}>--</div> : <div style={{ fontSize: 22, fontWeight: 800, color: NAVY, lineHeight: 1 }}>{x.miles ?? "--"}</div>}<div style={{ fontSize: 12, color: GRAY }}>miles</div></div>
            </div>;
          })}
        </div>)}
      </div>
    </div>
  );
}
