import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "./supabase";
import { patchCustomer } from "./visitsDb";
import useVehicles, { seenText, isMoving, atStore } from "./useVehicles";
import { NAVY, RED, YELLOW, GRAY, LINE, DAYS, WEEK, isoDate, fmtDate, Header, BigButton, Chip, STATUS, StatusBadge, visitStatus, ErrorBox, searchStyle, cardStyle, column, Icon } from "./ui";

const SHADOW = "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)";
const GOLD_BTN = "linear-gradient(#ffd75e,#f5b800)";

// A customer saved at the old store point (noPin) has no real map pin yet
const hasPin = (c, noPin) => !!(c.lat && c.lng) && !(Math.abs(c.lat - noPin.lat) < 0.00001 && Math.abs(c.lng - noPin.lng) < 0.00001);
const destination = (c) => c.fullAddress || (c.address ? [c.address, c.town, "TX"].filter(Boolean).join(", ") : [c.name, c.town, "TX"].filter(Boolean).join(", "));
const addressFor = (c) => (c.address && c.town ? `${c.address}, ${c.town}, TX` : c.fullAddress || "");
// Which maps app the phone uses: remembered on this phone
const getMapApp = () => { try { return localStorage.getItem("napa.mapApp") === "apple" ? "apple" : "google"; } catch { return "google"; } };
const MAP_NAME = { google: "Google Maps", apple: "Apple Maps" };
export { navLink, getMapApp, MAP_NAME, bestOrder };
const navLink = (c, app = "google") => app === "apple"
  ? `https://maps.apple.com/?dirflg=d&daddr=${encodeURIComponent(destination(c))}`
  : `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destination(c))}`;
function routeLink(list, app = "google") {
  const stops = list.slice(0, 10); // 10 stops at a time: 9 on the way + the last one
  if (app === "apple") return `https://maps.apple.com/?dirflg=d&daddr=${stops.map((c) => encodeURIComponent(destination(c))).join("+to:")}`;
  const way = stops.slice(0, -1).map(destination).join("|");
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destination(stops[stops.length - 1]))}${way ? `&waypoints=${encodeURIComponent(way)}` : ""}`;
}
// The date a weekday chip means: today, or the next time that day comes around
function dateForDay(day) {
  const d = new Date();
  d.setDate(d.getDate() + ((DAYS.indexOf(day) - d.getDay() + 7) % 7));
  return isoDate(d);
}
// Best order: shortest loop from the store through every stop that has a map pin (straight-line miles, then a 2-opt tidy-up)
const miles = (a, b) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(x));
};
function bestOrder(list, home, noPin) {
  const pinned = list.filter((c) => hasPin(c, noPin)), loose = list.filter((c) => !hasPin(c, noPin));
  if (pinned.length < 2) return { order: list, miles: 0 };
  const pts = [home, ...pinned]; // index 0 = the store
  const d = (i, j) => miles(pts[i], pts[j]);
  let tour = [0], left = pinned.map((_, i) => i + 1);
  while (left.length) { // nearest neighbour
    const here = tour[tour.length - 1];
    left.sort((a, b) => d(here, a) - d(here, b));
    tour.push(left.shift());
  }
  tour.push(0); // back to the store
  let better = true;
  while (better) { // 2-opt: untangle crossing legs
    better = false;
    for (let i = 1; i < tour.length - 2; i++) for (let k = i + 1; k < tour.length - 1; k++) {
      if (d(tour[i - 1], tour[k]) + d(tour[i], tour[k + 1]) < d(tour[i - 1], tour[i]) + d(tour[k], tour[k + 1]) - 1e-9) {
        tour = [...tour.slice(0, i), ...tour.slice(i, k + 1).reverse(), ...tour.slice(k + 1)];
        better = true;
      }
    }
  }
  const total = tour.slice(1).reduce((n, j, i) => n + d(tour[i], j), 0);
  return { order: [...tour.slice(1, -1).map((j) => pinned[j - 1]), ...loose], miles: total };
}
const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function MapView({ pins, home, line, onPin, cars }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const fitted = useRef("");
  const tap = useRef(onPin);
  tap.current = onPin;
  useEffect(() => {
    map.current = L.map(el.current, { zoomAnimation: false }).setView([home.lat, home.lng], 10);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => map.current.remove();
  }, [home]);
  useEffect(() => {
    layer.current.clearLayers();
    const icon = (bg, color, label, size) => L.divIcon({ className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2],
      html: `<div style="width:${size}px;height:${size}px;box-sizing:border-box;border-radius:50%;background:${bg};color:${color};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font:800 14px sans-serif">${label}</div>` });
    L.marker([home.lat, home.lng], { icon: icon(RED, "#fff", "★", 28) }).bindTooltip("NAPA Pilot Point").addTo(layer.current);
    pins.forEach((p) => L.marker([p.lat, p.lng], { icon: icon(p.bg, p.color, p.label, p.label ? 32 : 18) })
      .bindTooltip(escHtml(p.title)).on("click", () => tap.current(p.id)).addTo(layer.current));
    // Delivery cars (GPS trackers): green squares with the car's first letter
    (cars || []).forEach((c) => L.marker([c.last_lat, c.last_lng], { zIndexOffset: 1000, icon: L.divIcon({ className: "", iconSize: [34, 34], iconAnchor: [17, 17],
      html: `<div style="width:34px;height:34px;box-sizing:border-box;border-radius:8px;background:#0F7B3E;color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;font:800 15px sans-serif">${escHtml(String(c.nickname || "?").charAt(0))}</div>` }) })
      .bindTooltip(`${escHtml(c.nickname)} · ${isMoving(c) ? "moving" : atStore(c) ? "at NAPA" : "parked"} · ${seenText(c.last_seen)}`).addTo(layer.current));
    const points = pins.map((p) => [p.lat, p.lng]);
    if (line && points.length > 1) L.polyline(points, { color: NAVY, weight: 3, opacity: 0.6, dashArray: "6 8" }).addTo(layer.current);
    // Only re-zoom when the set of pins changes, so a status change doesn't move the map
    const key = points.join("|");
    if (key !== fitted.current) {
      fitted.current = key;
      map.current.fitBounds([[home.lat, home.lng], ...points], { padding: [30, 30], maxZoom: 14, animate: false });
    }
  }, [pins, home, line, cars]);
  return <div ref={el} style={{ height: "40vh", minHeight: 240, margin: "10px 12px 0", borderRadius: 12, overflow: "hidden", border: `2px solid ${NAVY}`, position: "relative", zIndex: 0, isolation: "isolate" }} />;
}

// Finds map locations for customers that have an address but no real pin (free OpenStreetMap lookup, 1 per second)
function useGeocoder(customers, schedule, home, noPin, onCustomerChange, saveSchedule) {
  const [left, setLeft] = useState(0);
  const latest = useRef({});
  latest.current = { customers, schedule };
  const ready = !!schedule;
  useEffect(() => {
    if (!ready) return;
    let stop = false;
    (async () => {
      const todo = latest.current.customers.filter((c) => !hasPin(c, noPin) && /\d/.test(c.address || "") && addressFor(c) && latest.current.schedule[c.id]?.geo_source !== `miss:${addressFor(c)}`);
      for (let i = 0; i < todo.length && !stop; i++) {
        setLeft(todo.length - i);
        const address = addressFor(todo[i]);
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(address)}`);
          if (!r.ok) break;
          const [hit] = await r.json();
          const lat = hit && +hit.lat, lng = hit && +hit.lon;
          if (stop) break;
          // ignore matches far outside the territory
          if (hit && Math.abs(lat - home.lat) < 1.2 && Math.abs(lng - home.lng) < 1.4) {
            await patchCustomer(todo[i].id, { lat, lng });
            const current = latest.current.customers.find((c) => c.id === todo[i].id);
            if (current) onCustomerChange({ ...current, lat, lng });
          } else await saveSchedule(todo[i].id, { geo_source: `miss:${address}` });
        } catch { break; } // offline: try again next time
        await new Promise((res) => setTimeout(res, 1100));
      }
      if (!stop) setLeft(0);
    })();
    return () => { stop = true; };
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return left;
}

export default function RouteTab({ customers, home, noPin, tiers, tierOf, onStartVisit, onOpenVisit, onOpenCustomer, onCustomerChange, busy }) {
  const cars = useVehicles();
  const [view, setView] = useState("route");
  const [day, setDay] = useState(() => (new Date().getDay() === 0 ? "Mon" : DAYS[new Date().getDay()])); // Sunday shows Monday
  const [schedule, setSchedule] = useState(null); // customer_id -> row
  const [changes, setChanges] = useState({}); // customer_id -> included, for planDate
  const [todays, setTodays] = useState({});
  const [error, setError] = useState(null);
  const [reorder, setReorder] = useState(false);
  const [editing, setEditing] = useState(false);
  const [flash, setFlash] = useState(null);
  const [mapApp, setMapAppState] = useState(getMapApp);
  const setMapApp = (a) => { setMapAppState(a); try { localStorage.setItem("napa.mapApp", a); } catch { /* private mode */ } };
  const planDate = dateForDay(day);
  const isToday = planDate === isoDate();
  const scheduleRef = useRef({});

  const load = useCallback(async () => {
    setError(null);
    const [s, v] = await Promise.all([
      supabase.from("route_customers").select("*"),
      supabase.from("visits").select("*").eq("visit_date", isoDate()).order("started_at", { ascending: false }),
    ]);
    if (s.error || v.error) return setError(s.error || v.error);
    scheduleRef.current = Object.fromEntries(s.data.map((r) => [r.customer_id, r]));
    setSchedule(scheduleRef.current);
    const map = {};
    for (const r of v.data) if (!map[r.customer_id] || (map[r.customer_id].status === "completed" && r.status !== "completed")) map[r.customer_id] = r;
    setTodays(map);
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("schedule-changed", load); // days changed on a customer's detail screen
    return () => window.removeEventListener("schedule-changed", load);
  }, [load]);

  useEffect(() => {
    let live = true;
    setChanges({});
    supabase.from("route_changes").select("customer_id, included").eq("route_date", planDate).then(({ data, error }) => {
      if (!live) return;
      if (error) return setError(error);
      setChanges(Object.fromEntries(data.map((r) => [r.customer_id, r.included])));
    });
    return () => { live = false; };
  }, [planDate]);

  const saveSchedule = useCallback(async (id, patch) => {
    const row = { customer_id: id, visit_days: [], day_order: {}, geo_source: null, ...scheduleRef.current[id], ...patch };
    scheduleRef.current = { ...scheduleRef.current, [id]: row };
    setSchedule(scheduleRef.current);
    const { error } = await supabase.from("route_customers").upsert(row, { onConflict: "customer_id" });
    if (error) setError(error);
  }, []);

  const geoLeft = useGeocoder(customers, schedule, home, noPin, onCustomerChange, saveSchedule);

  const weekly = (c) => !!schedule?.[c.id]?.visit_days?.includes(day);
  const isOn = (c) => (c.id in changes ? changes[c.id] : weekly(c));
  const order = (c) => schedule?.[c.id]?.day_order?.[day] ?? 9999;
  const stops = useMemo(() => customers.filter(isOn).sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name)),
    [customers, schedule, changes, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const skipped = customers.filter((c) => weekly(c) && !isOn(c));
  const statusOf = (c) => (isToday ? visitStatus(todays[c.id]) : "none");
  const remaining = stops.filter((c) => statusOf(c) !== "done");

  const setForDate = async (c, included) => {
    setChanges((x) => ({ ...x, [c.id]: included }));
    const { error } = await supabase.from("route_changes").upsert({ route_date: planDate, customer_id: c.id, included }, { onConflict: "route_date,customer_id" });
    if (error) setError(error);
  };
  const clearForDate = async (c) => {
    setChanges(({ [c.id]: _, ...rest }) => rest);
    const { error } = await supabase.from("route_changes").delete().eq("route_date", planDate).eq("customer_id", c.id);
    if (error) setError(error);
  };
  const toggleWeekly = async (c) => {
    const days = schedule[c.id]?.visit_days || [];
    await clearForDate(c);
    await saveSchedule(c.id, { visit_days: days.includes(day) ? days.filter((d) => d !== day) : [...days, day] });
  };
  const [undo, setUndo] = useState(null); // { day, prev: [{id, n}], miles, skipped }
  const optimize = () => {
    const done = stops.filter((c) => statusOf(c) === "done"), todo = stops.filter((c) => statusOf(c) !== "done");
    const { order: best, miles: mi } = bestOrder(todo, home, noPin);
    const list = [...done, ...best];
    const prev = stops.map((c, n) => ({ id: c.id, n: scheduleRef.current[c.id]?.day_order?.[day] }));
    list.forEach((c, n) => saveSchedule(c.id, { day_order: { ...scheduleRef.current[c.id]?.day_order, [day]: n + 1 } }));
    setUndo({ day, prev, miles: mi, loose: todo.filter((c) => !hasPin(c, noPin)).length });
  };
  const undoOptimize = () => {
    undo.prev.forEach(({ id, n }) => {
      const o = { ...scheduleRef.current[id]?.day_order };
      if (n == null) delete o[undo.day]; else o[undo.day] = n;
      saveSchedule(id, { day_order: o });
    });
    setUndo(null);
  };
  const move = (i, dir) => {
    const list = [...stops];
    [list[i], list[i + dir]] = [list[i + dir], list[i]];
    list.forEach((c, n) => saveSchedule(c.id, { day_order: { ...scheduleRef.current[c.id]?.day_order, [day]: n + 1 } }));
  };

  const pins = useMemo(() => {
    if (view === "route") return stops.map((c, i) => ({ c, i })).filter(({ c }) => hasPin(c, noPin)).map(({ c, i }) => {
      const s = STATUS[statusOf(c)];
      return { id: c.id, lat: c.lat, lng: c.lng, bg: s.pin, color: s.pinText, label: i + 1, title: c.name };
    });
    return customers.filter((c) => hasPin(c, noPin)).map((c) => ({ id: c.id, lat: c.lat, lng: c.lng, bg: tierOf(c.monthlySpend).dot, color: "#fff", label: "", title: `${c.name} · ${tierOf(c.monthlySpend).label}` }));
  }, [view, stops, customers, todays, day]); // eslint-disable-line react-hooks/exhaustive-deps

  const onPin = (id) => {
    if (view === "all") return onOpenCustomer(customers.find((c) => c.id === id));
    document.getElementById(`stop-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(id); setTimeout(() => setFlash(null), 1500);
  };
  const noPinCount = (view === "route" ? stops : customers).filter((c) => !hasPin(c, noPin)).length;

  const seg = (on) => ({ flex: 1, minHeight: 44, borderRadius: 12, border: 0, fontFamily: "inherit", fontWeight: 800, fontSize: 15, cursor: "pointer", background: on ? "linear-gradient(#1a0ccf,#0A0094)" : "transparent", color: on ? "#fff" : NAVY, boxShadow: on ? "0 2px 0 #04004a" : "none" });
  const pill = (on) => ({ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 40, padding: "0 14px", borderRadius: 999, border: on ? 0 : `2px solid ${NAVY}`, background: on ? GOLD_BTN : "#fff", color: on ? "#1a1a1a" : NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", boxShadow: on ? "0 2px 0 #c9a200" : "none" });
  const other = mapApp === "google" ? "apple" : "google";

  return (
    <div style={column}>
      <Header title={view === "all" ? "Customer Map" : isToday ? "Today's Route" : `${day} Route`} subtitle={view === "all" ? "Pins colored by monthly spend" : fmtDate(planDate)} />
      <div style={{ display: "flex", gap: 4, margin: "12px 12px 0", padding: 4, background: "#fff", borderRadius: 16, boxShadow: SHADOW }}>
        <button onClick={() => setView("route")} aria-pressed={view === "route"} style={seg(view === "route")}>Route Planner</button>
        <button onClick={() => setView("all")} aria-pressed={view === "all"} style={seg(view === "all")}>All Customers Map</button>
      </div>
      {view === "route" && <div style={{ display: "flex", gap: 6, padding: "10px 12px 0" }}>
        {WEEK.map((d) => {
          const on = day === d, isTodayChip = d === DAYS[new Date().getDay()];
          const count = schedule ? Object.values(schedule).filter((r) => r.visit_days?.includes(d)).length : "–";
          return <button key={d} onClick={() => { setDay(d); setReorder(false); }} aria-pressed={on} style={{ flex: 1, minWidth: 0, padding: "8px 0 7px", borderRadius: 14, fontFamily: "inherit", cursor: "pointer", textAlign: "center", border: 0, background: on ? "linear-gradient(#1a0ccf,#0A0094)" : "#fff", color: on ? "#fff" : NAVY, boxShadow: on ? "0 3px 0 #04004a" : SHADOW }}>
            <div style={{ fontSize: 12, fontWeight: 800 }}>{d}</div>
            <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15 }}>{count}</div>
            <div style={{ fontSize: 10, fontWeight: 800, color: on ? YELLOW : GRAY }}>{isTodayChip ? "TODAY" : "stops"}</div>
          </button>;
        })}
      </div>}
      <ErrorBox error={error} onRetry={load} />
      <MapView pins={pins} home={home} line={view === "route"} onPin={onPin} cars={cars} />
      <div style={{ padding: "6px 14px 0", fontSize: 12, color: GRAY }}>
        {geoLeft > 0 ? `Looking up map locations… ${geoLeft} left` : noPinCount > 0 ? `${noPinCount} without a map location (add a street address and town)` : ""}
      </div>
      {view === "all" && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "8px 12px" }}>
        {tiers.map((t) => <span key={t.label} style={{ background: t.bg, color: t.color, borderRadius: 20, padding: "3px 9px", fontSize: 11, fontWeight: 800 }}>● {t.label}</span>)}
      </div>}

      {view === "route" && <>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 12px 0" }}>
          <div style={{ flex: 1, fontWeight: 800, fontSize: 17, color: NAVY }}>{stops.length} stop{stops.length === 1 ? "" : "s"}{isToday && stops.length > 0 && <span style={{ color: GRAY, fontSize: 14, fontWeight: 700 }}> · {stops.length - remaining.length} done</span>}</div>
          {schedule && <button onClick={() => setEditing(true)} style={pill(true)}>＋ Add stops</button>}
          {stops.length > 1 && <button onClick={() => setReorder((r) => !r)} style={pill(reorder)}>{reorder ? "Done" : "Reorder"}</button>}
        </div>
        {stops.length > 2 && !reorder && <div style={{ padding: "10px 12px 0" }}>
          <button onClick={optimize} style={{ width: "100%", minHeight: 48, borderRadius: 14, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: SHADOW }}><Icon name="route" size={20} />Best order · shortest drive from the store</button>
        </div>}
        {undo && undo.day === day && <div style={{ margin: "10px 12px 0", padding: "10px 12px", borderRadius: 14, background: "#e3f4ea", color: "#0b6b32", display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 700 }}>
          <span style={{ flex: 1, lineHeight: 1.3 }}>Stops put in the shortest order: about {Math.round(undo.miles)} mi round trip from the store (straight-line estimate).{undo.loose > 0 ? ` ${undo.loose} stop${undo.loose === 1 ? "" : "s"} with no map location went last.` : ""}</span>
          <button onClick={undoOptimize} style={{ border: 0, background: "#fff", color: NAVY, fontWeight: 800, borderRadius: 10, padding: "8px 12px", fontFamily: "inherit", cursor: "pointer" }}>Undo</button>
        </div>}
        {schedule && stops.length === 0 && <div style={{ padding: 28, textAlign: "center", color: GRAY }}>No stops for {day} yet. Tap ＋ Add stops.</div>}

        {stops.map((c, i) => {
          const st = statusOf(c);
          const v = isToday ? todays[c.id] : null;
          const dot = st === "none" ? "linear-gradient(#1a0ccf,#0A0094)" : st === "active" ? "linear-gradient(#ffd75e,#f5b800)" : "linear-gradient(#1aa14f,#0b6b32)";
          return (
            <div key={c.id} id={`stop-${c.id}`} style={{ margin: "10px 12px 0", padding: 12, background: "#fff", borderRadius: 16, boxShadow: SHADOW, display: "flex", gap: 10, outline: flash === c.id ? `3px solid ${YELLOW}` : "none" }}>
              <div style={{ width: 38, height: 38, borderRadius: "50%", background: dot, color: st === "active" ? NAVY : "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 17, flexShrink: 0, boxShadow: "0 0 0 3px #fff, 0 2px 6px rgba(10,0,148,.3)" }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div onClick={() => onOpenCustomer(c)} style={{ fontWeight: 800, fontSize: 17, lineHeight: 1.2, color: NAVY, cursor: "pointer" }}>{c.name}</div>
                  {isToday && <StatusBadge status={st} />}
                </div>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 5, fontSize: 13, color: GRAY, marginTop: 3 }}><span style={{ display: "flex", marginTop: 1, flex: "none" }}><Icon name="pin" size={15} /></span>{destination(c)}</div>
                <div style={{ fontSize: 12, color: GRAY, marginTop: 3 }}>{c.isStocking ? `${(c.inventory || []).length} shelf items` : "Non-stocking"}{c.lastVisit ? ` · Last visit ${fmtDate(c.lastVisit)}` : ""}</div>
                {!reorder && <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                  <a href={navLink(c, mapApp)} target="_blank" rel="noreferrer" style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 44, borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 14, textDecoration: "none" }}><Icon name="navigate" size={18} />Navigate</a>
                  {st === "none" && <button onClick={() => setForDate(c, false)} style={{ width: 62, minHeight: 44, borderRadius: 12, border: `1.5px solid ${LINE}`, background: "#fff", color: GRAY, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Skip</button>}
                  {isToday && <button disabled={busy} onClick={() => (v ? onOpenVisit(v, c) : onStartVisit(c))} style={{ flex: 1, minHeight: 44, borderRadius: 12, border: 0, background: "linear-gradient(#e51d1d,#b30000)", color: "#fff", fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 3px 0 #7a0000" }}>{st === "none" ? "Start visit" : st === "active" ? "Continue" : "View visit"}</button>}
                </div>}
              </div>
              {reorder && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {[[-1, "▲"], [1, "▼"]].map(([dir, label]) => <button key={dir} aria-label={dir < 0 ? "Move up" : "Move down"} disabled={(dir < 0 && i === 0) || (dir > 0 && i === stops.length - 1)} onClick={() => move(i, dir)} style={{ width: 44, height: 38, borderRadius: 10, border: `1.5px solid ${LINE}`, background: "#fff", cursor: "pointer" }}>{label}</button>)}
              </div>}
            </div>
          );
        })}

        {skipped.length > 0 && <>
          <div style={{ padding: "16px 14px 0", fontWeight: 800, fontSize: 13, color: GRAY }}>SKIPPED ({skipped.length})</div>
          {skipped.map((c) => <div key={c.id} style={{ margin: "8px 12px 0", padding: "10px 12px", background: "#fff", borderRadius: 16, boxShadow: SHADOW, display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ flex: 1, textDecoration: "line-through", color: GRAY, fontWeight: 700 }}>{c.name}</div>
            <button onClick={() => clearForDate(c)} style={pill(true)}>Add back</button>
          </div>)}
        </>}

        {!reorder && remaining.length > 0 && <div style={{ position: "sticky", bottom: "calc(env(safe-area-inset-bottom) + 64px)", zIndex: 15, padding: "14px 12px 8px", marginTop: 6, background: "linear-gradient(rgba(243,246,251,0),#f3f6fb 30%)" }}>
          <div style={{ display: "flex", gap: 8 }}>
            <a href={routeLink(remaining, mapApp)} target="_blank" rel="noreferrer" style={{ flex: 1, minWidth: 0, textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 12, minHeight: 60, borderRadius: 16, background: GOLD_BTN, color: NAVY, boxShadow: "0 3px 0 #c9a200, 0 6px 14px rgba(10,0,148,.25)" }}>
              <Icon name="navigate" size={26} />
              <span style={{ textAlign: "left", lineHeight: 1.15 }}>
                <span style={{ display: "block", fontSize: 18, fontWeight: 800 }}>Start route</span>
                <span style={{ display: "block", fontSize: 12, fontWeight: 700, opacity: 0.8 }}>{Math.min(remaining.length, 10)} stop{Math.min(remaining.length, 10) === 1 ? "" : "s"} · opens {MAP_NAME[mapApp]}</span>
              </span>
            </a>
            <button onClick={() => setMapApp(other)} aria-label={`Switch to ${MAP_NAME[other]}`} style={{ width: 92, flex: "none", minHeight: 60, borderRadius: 16, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontFamily: "inherit", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, boxShadow: SHADOW }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: GRAY }}>Switch to</span>
              <span style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.1, textAlign: "center" }}>{MAP_NAME[other]}</span>
            </button>
          </div>
          {remaining.length > 10 && <div style={{ fontSize: 12, color: GRAY, marginTop: 6 }}>Maps takes 10 stops at a time. After you finish, tap Start route again for the next 10.</div>}
        </div>}
      </>}
      {editing && <AddStops customers={customers} day={day} planDate={planDate} weekly={weekly} isOn={isOn} onWeekly={toggleWeekly} onDate={(c) => (isOn(c) ? setForDate(c, false) : setForDate(c, true))} onClose={() => setEditing(false)} />}
    </div>
  );
}

function AddStops({ customers, day, planDate, weekly, isOn, onWeekly, onDate, onClose }) {
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const list = customers.filter((c) => !term || [c.name, c.town, c.acctNum, c.address].join(" ").toLowerCase().includes(term))
    .sort((a, b) => Number(weekly(b)) - Number(weekly(a)) || a.name.localeCompare(b.name));
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", zIndex: 90, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#f3f6fb", width: "100%", maxWidth: 640, height: "92%", borderRadius: "18px 18px 0 0", borderTop: `5px solid ${YELLOW}`, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "14px 12px 0" }}>
          <div style={{ fontWeight: 800, fontSize: 19, color: NAVY }}>Stops for {day}</div>
          <div style={{ fontSize: 13, color: GRAY, margin: "3px 0 10px" }}><b>Every {day}</b> saves to the weekly schedule. <b>Just once</b> changes {fmtDate(planDate)} only.</div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer, town, acct #…" style={searchStyle} />
        </div>
        <div style={{ flex: 1, overflowY: "auto", paddingBottom: 10 }}>
          {list.map((c) => <div key={c.id} style={{ ...cardStyle, borderColor: isOn(c) ? RED : LINE }}>
            <div style={{ fontWeight: 800, color: NAVY }}>{isOn(c) ? "✅ " : ""}{c.name}</div>
            <div style={{ fontSize: 12, color: GRAY, margin: "2px 0 8px" }}>{c.town} {c.address ? `· ${c.address}` : ""}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <Chip active={weekly(c)} onClick={() => onWeekly(c)}>{weekly(c) ? `✓ Every ${day}` : `Every ${day}`}</Chip>
              <Chip onClick={() => onDate(c)}>{isOn(c) ? "Remove just once" : "Add just once"}</Chip>
            </div>
          </div>)}
        </div>
        <div style={{ padding: 12, background: "#fff" }}><BigButton color={NAVY} onClick={onClose}>Done</BigButton></div>
      </div>
    </div>
  );
}
