import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "./supabase";
import useTeam from "./team";
import useWeather from "./useWeather";
import { listTasks, setDone } from "./tasksDb";
import { TaskRow } from "./Tasks";
import Challenge from "./Challenge";
import useVehicles, { seenText, isMoving, atStore } from "./useVehicles";
import useDeliveries, { timeText } from "./useDeliveries";
import usePlanned from "./deliveriesDb";
import { statusOf } from "./ticketsDb";
import { GoButton } from "./DeliveriesScreen";
import useCalls, { callDay } from "./useCalls";
import CallLog from "./CallLog";
import VehicleScreen from "./VehicleScreen";
import { useChallengeSales, leftNow } from "./challengeDb";
import { NAVY, RED, YELLOW, GREEN, GRAY, GOLD_LIGHT, isoDate, fmtDate, ErrorBox, column, Icon } from "./ui";
import { SunsetArt, WeatherArt, VanArt, PhoneArt, CalendarArt } from "./HomeArt";

const money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
const pct = (n) => `${Number(n).toFixed(1)}%`;
const SHADOW = "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)";
const GOLD_BTN = "linear-gradient(#ffd75e,#f5b800)";
const HEAD = "linear-gradient(180deg,#0e00b8 0%,#0A0094 55%,#060066 100%)";
const label = { fontSize: 12, fontWeight: 800, color: GRAY, textTransform: "uppercase", letterSpacing: ".06em" };
const card = { background: "#fff", borderRadius: 16, boxShadow: SHADOW, padding: 16, boxSizing: "border-box" };
const big = { fontSize: 32, fontWeight: 800, color: NAVY, lineHeight: 1.1, marginTop: 6 };
const roundBtn = { width: 42, height: 42, borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none", cursor: "pointer", padding: 0, textDecoration: "none" };
const sub = { fontSize: 13, color: GRAY, marginTop: 6, lineHeight: 1.35 };

// Section heading: small caps title on the left, optional link on the right
function Section({ title, right, onRight, children }) {
  return (
    <section style={{ marginTop: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "0 0 8px" }}>
        <h2 style={{ ...label, margin: 0 }}>{title}</h2>
        {right && (onRight
          ? <button onClick={onRight} style={{ background: "none", border: 0, padding: 0, color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>{right}</button>
          : <span style={{ color: NAVY, fontWeight: 800, fontSize: 13 }}>{right}</span>)}
      </div>
      {children}
    </section>
  );
}

function Bar({ value, goal, mark, color }) {
  const w = (n) => `${Math.min(100, Math.max(0, (n / goal) * 100))}%`;
  return (
    <div style={{ position: "relative", height: 10, background: "#dfe6f5", borderRadius: 5, marginTop: 12, boxShadow: "inset 0 1px 2px rgba(0,0,0,.12)" }}>
      <div style={{ width: w(value), height: "100%", background: color || "linear-gradient(#2a1fd6,#0A0094)", borderRadius: 5 }} />
      {mark != null && <div title="Plan to date" style={{ position: "absolute", left: w(mark), top: -3, width: 3, height: 16, background: "#101640" }} />}
    </div>
  );
}

function goalFor(month, date) {
  const day = new Date(date + "T12:00:00").getDay();
  if (day === 0 || (month.closed || []).includes(date)) return null;
  return day === 6 ? month.saturdayGoal : month.weekdayGoal;
}

// Route stops, overdue follow-ups for today
function useStops(today) {
  const [stops, setStops] = useState(null);
  useEffect(() => {
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
    Promise.all([
      supabase.from("route_customers").select("customer_id, visit_days"),
      supabase.from("route_changes").select("customer_id, included").eq("route_date", today),
      supabase.from("visits").select("customer_id, status").eq("visit_date", today),
    ]).then(([s, c, v]) => {
      if (s.error || c.error || v.error) return;
      const ids = new Set(s.data.filter((r) => r.visit_days?.includes(day)).map((r) => r.customer_id));
      c.data.forEach((r) => (r.included ? ids.add(r.customer_id) : ids.delete(r.customer_id)));
      const done = new Set(v.data.filter((r) => r.status === "completed").map((r) => r.customer_id));
      setStops({ total: ids.size, done: [...ids].filter((id) => done.has(id)).length });
    });
  }, [today]);
  return stops;
}

export default function Home({ overdue, neglected, neglectedList, onOpenCustomer, onRoute, onCalls, onTasks, onTeam, onSearch, onDeliveries }) {
  useEffect(() => { window.scrollTo(0, 0); }, []); // always start at the top
  const { members, me, pick } = useTeam();
  const weather = useWeather();
  const cars = useVehicles();
  const drops = useDeliveries(null, 12);
  const planned = usePlanned().rows;
  const nextStop = planned.find((r) => !r.done_at);
  const stopsLeft = planned.filter((r) => !r.done_at).length;
  const calls = useCalls(null, 200);
  const [carOpen, setCarOpen] = useState(null);
  const [showLog, setShowLog] = useState(false);
  const [tasks, setTasks] = useState([]);
  const chalRef = useRef(null);
  useEffect(() => {
    const load = () => listTasks().then(setTasks).catch(() => {});
    load();
    window.addEventListener("tasks-changed", load);
    return () => window.removeEventListener("tasks-changed", load);
  }, []);
  const [report, setReport] = useState(undefined);
  const [error, setError] = useState(null);
  const today = isoDate();
  const stops = useStops(today);

  const load = useCallback(async () => {
    setError(null);
    const { data, error } = await supabase.from("sales_reports").select("report_date, data").order("report_date", { ascending: false }).limit(1);
    if (error) { setError(error); return setReport(null); }
    setReport(data[0] || null);
  }, []);
  useEffect(() => { load(); }, [load]);

  const d = report?.data;
  const current = d && d.month.key === today.slice(0, 7);
  const todayGoal = current ? goalFor(d.month, today) : null;
  const reported = report?.report_date === today;
  const next = current && d.month.checkpoints.find((c) => c.date >= today);
  const pace = d && (d.mtd.sales / d.mtd.plan) * 100;
  const ahead = pace >= 100;
  const challengeSales = useChallengeSales(d?.challenge?.ends);
  const challengeLeft = d?.challenge ? d.challenge.items.reduce((n, i) => n + leftNow(i, challengeSales, report.report_date), 0) : null;

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const t0 = isoDate();
  const mine = me ? tasks.filter((t) => !t.done && t.assigned_to === me.id && t.due_date && t.due_date <= t0).sort((a, b) => a.due_date.localeCompare(b.due_date)) : null;

  // Deliveries: count the open tickets and say what state they are in
  const openDeliveries = planned.filter((r) => !r.done_at);
  const byStatus = { new: 0, picking: 0, ready: 0, out: 0 };
  openDeliveries.forEach((r) => { byStatus[statusOf(r)]++; });
  const needsPerson = byStatus.new + byStatus.ready > 0;
  const deliverySub = openDeliveries.length
    ? ["new", "picking", "ready", "out"].filter((k) => byStatus[k]).map((k) => `${byStatus[k]} ${k}`).join(" · ")
    : "all caught up";
  // Banner: orders are ready and no driver has left yet. After 5 minutes it turns red.
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const readyOrders = openDeliveries.filter((r) => statusOf(r) === "ready" && new Date(r.ready_at) >= dayStart);
  const waitMins = readyOrders.length ? Math.max(0, Math.floor((Date.now() - Math.min(...readyOrders.map((r) => new Date(r.ready_at).getTime()))) / 60000)) : 0;
  const lateBanner = waitMins >= 5;
  const readyNames = [...new Set(readyOrders.map((r) => r.customers?.name).filter(Boolean))];
  const challengeRunning = d?.challenge && d.challenge.ends >= today && challengeLeft != null;
  const tileIcons = ["truck", "clipboard", "people", "phone", "tag"];
  const tiles = [
    ["Route stops today", stops ? `${stops.done}/${stops.total}` : "—", "done", onRoute, NAVY],
    ["Deliveries", openDeliveries.length, deliverySub, onDeliveries, openDeliveries.length === 0 ? GREEN : needsPerson ? "#7a4a00" : NAVY],
    ["Not contacted 60+ days", neglected, "to reach out to", null, NAVY],
    ["Overdue follow-ups", overdue, "tap for call list", onCalls, overdue > 0 ? RED : NAVY],
    ...(challengeRunning ? [["Challenge items left", challengeLeft, "sell-out items", () => chalRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), NAVY]] : []),
  ];

  // Swipeable status cards under the greeting: hello, cars, calls, quiet customers
  const slideBox = { flex: "0 0 91%", scrollSnapAlign: "start", minWidth: 0 };
  const [slide, setSlide] = useState(0);
  const track = useRef(null);
  const onScroll = (e) => {
    const el = e.currentTarget;
    const w = el.firstChild ? el.firstChild.getBoundingClientRect().width + 12 : 1;
    setSlide(Math.min(Math.round(el.scrollLeft / w), el.children.length - 1));
  };
  const dayAgo = (c) => {
    const last = c.lastVisit && c.lastCall ? (c.lastVisit > c.lastCall ? c.lastVisit : c.lastCall) : (c.lastVisit || c.lastCall || "");
    return last ? `${Math.floor((new Date() - new Date(last + "T12:00:00")) / 86400000)} days` : "Never logged";
  };
  // Banner card: gradient banner with art, white panel below
  const Shell = ({ tone = "navy", icon, title, subtitle, art, artW = "34%", onClick, children }) => {
    const orange = tone === "orange";
    const Tag = onClick ? "button" : "div";
    return (
      <Tag onClick={onClick} style={{ ...slideBox, display: "flex", flexDirection: "column", padding: "0 5px 5px", border: 0, borderRadius: 22, overflow: "hidden", boxSizing: "border-box", textAlign: "left", fontFamily: "inherit", cursor: onClick ? "pointer" : "default", background: orange ? "linear-gradient(180deg,#e8540a,#c23f00)" : "linear-gradient(180deg,#0e1fb8,#0A0094 60%,#060066)", boxShadow: "0 0 0 3px #fff, 0 6px 16px rgba(10,0,148,.25)" }}>
        <div style={{ position: "relative", minHeight: 92, margin: "0 -5px", display: "flex", alignItems: "center", gap: 12, padding: "0 17px", color: "#fff", overflow: "hidden", background: orange ? "#d94a06" : "#0a0a8c" }}>
          {art && <span style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: artW, WebkitMaskImage: "linear-gradient(to left,#000 62%,transparent)", maskImage: "linear-gradient(to left,#000 62%,transparent)" }}>{art}</span>}
          <span style={{ display: "flex", flex: "none" }}><Icon name={icon} size={38} /></span>
          <span style={{ width: 3, alignSelf: "stretch", margin: "26px 0", borderRadius: 2, background: YELLOW, flex: "none" }} />
          <span style={{ position: "relative", minWidth: 0, maxWidth: "60%" }}>
            <span style={{ display: "block", fontSize: 18, fontWeight: 800, lineHeight: 1.15, whiteSpace: "pre-line", textShadow: "0 2px 4px rgba(0,0,0,.35)" }}>{title}</span>
            {subtitle && <span style={{ display: "block", fontSize: 14, fontWeight: 600, opacity: 0.92, marginTop: 2, lineHeight: 1.2 }}>{subtitle}</span>}
          </span>
        </div>
        <div style={{ flex: 1, background: orange ? "#fff7ee" : "#fff", borderRadius: 17, overflow: "hidden", color: "#101640", display: "flex", flexDirection: "column", width: "100%" }}>{children}</div>
      </Tag>
    );
  };
  const outBtn = { display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 14px", borderRadius: 12, border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 15, fontFamily: "inherit", cursor: "pointer" };
  const slides = [
    <div key="hello" style={{ ...slideBox, position: "relative", overflow: "hidden", borderRadius: 22, color: "#fff", boxSizing: "border-box", padding: 16, display: "flex", flexDirection: "column", justifyContent: "center", boxShadow: "0 0 0 3px #fff, 0 6px 16px rgba(10,0,148,.3)" }}>
      <SunsetArt />
      <div style={{ position: "relative" }}>
        <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", textShadow: "0 1px 3px rgba(0,0,0,.5)" }}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</div>
        <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.1, marginTop: 2, textShadow: "0 2px 6px rgba(0,0,0,.5)" }}>{greet}{me ? `, ${me.name}` : ""}</div>
        {weather && <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 12, background: "rgba(10,10,120,.55)", border: "1px solid rgba(255,255,255,.35)", backdropFilter: "blur(4px)", borderRadius: 14, padding: "9px 12px" }}>
          <WeatherArt words={weather.words} />
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{weather.temp}° and {String(weather.words).toLowerCase()} in Pilot Point</div>
            {weather.tip && <div style={{ fontSize: 14, marginTop: 1, opacity: 0.92 }}>{weather.tip}</div>}
          </div>
        </div>}
        <div style={{ height: 3, margin: "12px 0 10px", borderRadius: 2, background: "linear-gradient(90deg,#FFC836,rgba(255,200,54,0))" }} />
        {members.length > 0 && <>
          <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 8, textShadow: "0 1px 3px rgba(0,0,0,.5)" }}>Who's using it?</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {members.map((m) => {
              const on = me?.id === m.id;
              return <button key={m.id} onClick={() => pick(on ? null : m)} aria-pressed={on} style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 46, padding: "4px 20px 4px 4px", borderRadius: 999, border: on ? 0 : "1px solid rgba(255,255,255,.35)", background: on ? GOLD_BTN : "rgba(20,20,140,.55)", color: on ? "#1a1a1a" : "#fff", fontWeight: 800, fontSize: 17, fontFamily: "inherit", cursor: "pointer", boxShadow: on ? "0 3px 0 #c9a200" : "none" }}>
                <span style={{ width: 38, height: 38, borderRadius: "50%", background: m.color, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 800, boxShadow: "0 0 0 2px rgba(255,255,255,.85)" }}>{m.name[0]}</span>{m.name}
              </button>;
            })}
          </div>
        </>}
      </div>
    </div>,
    cars.length > 0 && <Shell key="cars" icon="truck" title={"DELIVERY\nCARS"} art={<VanArt />}>
      {cars.map((c, i) => {
        const drop = drops.find((x) => x.imei === c.imei && new Date(x.arrived_at).toDateString() === new Date().toDateString());
        const fuel = c.stats?.fuelLevel;
        const engineOn = c.stats?.mil?.milOn;
        const hasMil = !!c.stats?.mil;
        const where = isMoving(c) ? `Moving – ${Math.round(c.last_speed)} mph` : atStore(c) ? "At NAPA" : "Parked";
        const low = fuel != null && fuel < 25;
        return <div key={c.imei} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 10px", borderTop: i ? "1px solid #e3e8f5" : 0 }}>
          <span style={{ width: 42, height: 42, borderRadius: 12, background: "linear-gradient(#1aa14f,#0b6b32)", color: "#fff", fontWeight: 800, fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center", flex: "none", boxShadow: "0 2px 0 #08521f" }}>{String(c.nickname || "?").charAt(0)}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 21, fontWeight: 800, color: NAVY, lineHeight: 1.1 }}>{c.nickname}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "#555f82", marginTop: 3, lineHeight: 1.25 }}><Icon name={isMoving(c) ? "route" : "pin"} size={15} />{where} · {seenText(c.last_seen)}</span>
            {drop && <span style={{ display: "block", fontSize: 13, color: "#0b6b32", fontWeight: 800, marginTop: 3 }}>Last delivery: {drop.customers?.name || "customer"} · {timeText(drop.arrived_at)}</span>}
            {(fuel != null || hasMil) && <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginTop: 5, flexWrap: "wrap", rowGap: 3 }}>
              {fuel != null && <span style={{ display: "flex", alignItems: "center", gap: 5, color: low ? RED : "#555f82", fontWeight: 700 }}><Icon name="fuel" size={17} />{Math.round(fuel)}% fuel</span>}
              {hasMil && <span style={{ display: "flex", alignItems: "center", gap: 5, color: engineOn ? RED : "#0b6b32", fontWeight: 800 }}><Icon name="engine" size={16} />{engineOn ? "Check engine" : "Engine OK"}{!engineOn && <Icon name="check" size={16} />}</span>}
            </span>}
          </span>
          <button onClick={() => setCarOpen(c)} style={{ ...outBtn, flex: "none", minHeight: 42, padding: "0 10px", fontSize: 14 }}>Trips ›</button>
        </div>;
      })}
      {nextStop && <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 10px", borderTop: "1px solid #e3e8f5" }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 12, fontWeight: 800, letterSpacing: ".06em", color: "#555f82" }}>NEXT STOP{nextStop.car !== "Either" ? ` · ${nextStop.car.toUpperCase()}` : ""} · {stopsLeft} LEFT</span>
          <span style={{ display: "block", fontSize: 17, fontWeight: 800, color: NAVY, lineHeight: 1.2, marginTop: 2 }}>{nextStop.customers?.name || "Customer"}</span>
          <span style={{ display: "block", fontSize: 13, color: "#555f82", marginTop: 1 }}>{[nextStop.customers?.town, nextStop.note].filter(Boolean).join(" · ")}</span>
        </span>
        <GoButton r={nextStop} size={44} />
      </div>}
    </Shell>,
    calls.length > 0 && (() => {
      const day = new Date(calls[0].called_at).toDateString();
      const todays = calls.filter((c) => new Date(c.called_at).toDateString() === day);
      const ins = todays.filter((c) => c.direction === "in");
      const known = ins.filter((c) => c.customers?.name);
      const unknown = ins.length - known.length;
      const top = {};
      known.forEach((c) => { top[c.customers.name] = (top[c.customers.name] || 0) + 1; });
      const topList = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 3);
      const stats = [[ins.length, "In", "callin", "#e3f4ea", "#0b6b32", NAVY], [todays.length - ins.length, "Out", "callout", "#e1ecfb", "#1d4ed8", NAVY], [known.length, "Customers", "people", "#e1ecfb", "#1d4ed8", NAVY], [unknown, "Not in CRM", "personplus", "#fdecea", "#c62828", unknown ? "#c62828" : NAVY]];
      return <Shell key="calls" icon="phone" title="PHONE CALLS" subtitle={callDay(calls[0].called_at)} art={<PhoneArt />} onClick={() => setShowLog(true)}>
        <div style={{ display: "flex", padding: "14px 6px 12px" }}>
          {stats.map(([n, t, ic, bg, fg, nc], k) => <div key={t} style={{ flex: 1, textAlign: "center", borderLeft: k ? "1px solid #e3e8f5" : 0 }}>
            <div style={{ fontSize: 34, fontWeight: 800, color: nc, lineHeight: 1.05 }}>{n}</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#101640" }}>{t}</div>
            <span style={{ display: "inline-flex", marginTop: 6, width: 46, height: 36, borderRadius: 12, background: bg, color: fg, alignItems: "center", justifyContent: "center" }}><Icon name={ic} size={22} /></span>
          </div>)}
        </div>
        {topList.length > 0 && <div style={{ display: "flex", gap: 10, padding: "10px 14px", borderTop: "1px solid #e3e8f5" }}>
          <span style={{ color: NAVY, display: "flex", marginTop: 1 }}><Icon name="bars" size={26} /></span>
          <div><div style={{ fontSize: 16, fontWeight: 800, color: NAVY }}>Most Calls:</div><div style={{ fontSize: 14, color: "#555f82", lineHeight: 1.35 }}>{topList.map(([k, n]) => `${k} (${n})`).join(" • ")}</div></div>
        </div>}
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px 12px", borderTop: "1px solid #e3e8f5", marginTop: "auto" }}>
          <span style={{ color: NAVY, display: "flex" }}><Icon name="personplus" size={26} /></span>
          <span style={{ flex: 1, fontSize: 15, fontWeight: 800, color: NAVY, lineHeight: 1.2 }}>{unknown > 0 ? `Add ${unknown} unknown caller${unknown === 1 ? "" : "s"} ›` : "See every call ›"}</span>
          <span style={{ ...outBtn, minHeight: 42, padding: "0 12px" }}>Call Log ›</span>
        </div>
      </Shell>;
    })(),
    neglectedList.length > 0 && <Shell key="quiet" tone="orange" icon="people" title={`${neglectedList.length} NOT\nCONTACTED`} subtitle="customers · 60+ days" art={<CalendarArt />} artW="40%">
      {neglectedList.slice(0, 3).map((c, i) => (
        <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 10px", borderTop: i ? "1px solid #f6dcc4" : 0 }}>
          <span style={{ color: NAVY, display: "flex", flex: "none" }}><Icon name="store" size={26} /></span>
          <button onClick={() => onOpenCustomer(c)} style={{ flex: 1, minWidth: 0, background: "none", border: 0, padding: 0, textAlign: "left", fontFamily: "inherit", cursor: "pointer" }}>
            <span style={{ display: "block", fontSize: 16, fontWeight: 800, color: NAVY, lineHeight: 1.15 }}>{c.name}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3, flexWrap: "wrap" }}><span style={{ fontSize: 13, color: "#555f82" }}>{c.town}</span><span style={{ fontSize: 12, fontWeight: 800, color: "#b3261e", background: "#fde1d6", borderRadius: 8, padding: "2px 8px" }}>{dayAgo(c)}</span></span>
          </button>
          {c.phone ? <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} style={{ ...roundBtn }}><Icon name="phone" size={20} /></a> : <span style={{ ...roundBtn, opacity: 0.35 }}><Icon name="phone" size={20} /></span>}
          <button onClick={() => onOpenCustomer(c)} aria-label={`Open ${c.name}`} style={roundBtn}><Icon name="user" size={20} /></button>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px", borderTop: "1px solid #f6dcc4", marginTop: "auto" }}>
        <button onClick={onSearch} style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, background: "none", border: 0, padding: 0, color: NAVY, fontWeight: 800, fontSize: 16, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}><Icon name="people" size={24} />See all {neglectedList.length} ›</button>
        <button onClick={onCalls} style={{ ...outBtn, background: "linear-gradient(#1a0ccf,#0A0094)", color: "#fff", border: 0, boxShadow: "0 3px 0 #04004a" }}><Icon name="phone" size={18} />Calling list</button>
      </div>
    </Shell>,
  ].filter(Boolean);

  return (
    <div style={{ ...column, padding: "14px 16px 24px" }}>
      <button onClick={onSearch} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", height: 48, padding: "0 14px", borderRadius: 14, border: 0, boxShadow: SHADOW, background: "#fff", color: GRAY, fontSize: 16, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        Search customers, phones, parts
      </button>

      <div ref={track} onScroll={onScroll} style={{ display: "flex", alignItems: "stretch", gap: 12, overflowX: "auto", scrollSnapType: "x mandatory", scrollPaddingLeft: 16, margin: "10px -16px 0", padding: "6px 16px 8px", boxSizing: "border-box", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
        {slides}
      </div>
      {slides.length > 1 && <div style={{ display: "flex", justifyContent: "center", gap: 6, paddingTop: 10 }}>
        {slides.map((x, i) => <span key={x.key} style={{ width: i === slide ? 18 : 7, height: 7, borderRadius: 4, background: i === slide ? NAVY : "#c8d3e8", transition: "width .15s" }} />)}
      </div>}

      {readyOrders.length > 0 && (
        <div style={{ margin: "12px 0 0" }}>
          <button onClick={onDeliveries} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", boxSizing: "border-box", textAlign: "left", border: 0, borderRadius: 16, borderLeft: `6px solid ${lateBanner ? "#cc0000" : "#d98a00"}`, background: lateBanner ? "#ffe9e6" : "#fff8e0", boxShadow: "0 1px 3px rgba(10,0,148,.18), 0 4px 10px rgba(10,0,148,.06)", padding: "12px 12px 12px 14px", fontFamily: "inherit", cursor: "pointer", color: lateBanner ? "#8a1010" : "#7a4a00" }}>
            <span style={{ flex: "none", width: 12, height: 12, borderRadius: 6, background: lateBanner ? "#cc0000" : "#d98a00" }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 16, fontWeight: 800 }}>{lateBanner ? `${readyOrders.length} ${readyOrders.length === 1 ? "delivery" : "deliveries"} waiting ${waitMins} min` : `${readyOrders.length} ${readyOrders.length === 1 ? "delivery" : "deliveries"} ready`}</span>
              <span style={{ display: "block", fontSize: 12, fontWeight: 700, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lateBanner ? "No driver yet · " : ""}{readyNames.join(" · ")}{lateBanner ? "" : ` · ready ${waitMins} min`}</span>
            </span>
            <span style={{ flex: "none", minHeight: 44, padding: "0 16px", borderRadius: 12, background: "linear-gradient(#ffd75e,#f5b800)", boxShadow: "0 2px 0 #c9a200", color: NAVY, fontSize: 14, fontWeight: 800, display: "inline-flex", alignItems: "center" }}>{lateBanner ? "Take them" : "Open"}</span>
          </button>
        </div>
      )}
      <Section title={me ? `Hi ${me.name}, here's what needs you` : "Here's what needs you"}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
          {tiles.map(([t, v, s, go, c], k) => (
            <button key={t} onClick={go || undefined} style={{ ...card, padding: "14px 12px 14px 14px", textAlign: "left", border: 0, position: "relative", overflow: "hidden", fontFamily: "inherit", cursor: go ? "pointer" : "default", display: "flex", gap: 10, alignItems: "flex-start", ...(t === "Deliveries" && needsPerson ? { background: "#fff8e0" } : null), ...(k === 4 ? { gridColumn: "1 / -1" } : null) }}>
              <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: t === "Deliveries" && needsPerson ? "linear-gradient(#f0a53a,#d98a00)" : "linear-gradient(#ffd75e,#f5b800)" }} />
              {t === "Deliveries" && needsPerson && <span aria-label="Needs attention" style={{ position: "absolute", top: 10, right: 10, width: 14, height: 14, borderRadius: 7, background: "#cc0000", border: "2px solid #fff" }} />}
              <span style={{ color: NAVY, display: "flex", marginTop: 2, marginLeft: 4, flex: "none" }}><Icon name={tileIcons[k]} size={30} /></span>
              <span style={{ minWidth: 0 }}>
                <span style={{ ...label, display: "block", color: "#101640", lineHeight: 1.2 }}>{t}</span>
                <span style={{ display: "block", fontSize: 34, fontWeight: 800, color: c, lineHeight: 1.1, marginTop: 4 }}>{v}</span>
                <span style={{ display: "block", fontSize: 13, color: "#555f82", marginTop: 3 }}>{s}</span>
              </span>
            </button>
          ))}
        </div>
      </Section>

      {me && <Section title="My tasks" right="See all tasks" onRight={onTasks}>
        <div style={{ ...card, padding: 0, overflow: "hidden" }}>
          {mine.length === 0 ? <div style={{ padding: 14, color: GRAY, fontSize: 14 }}>Nothing due today. Nice.</div>
            : mine.slice(0, 4).map((t, i) => <div key={t.id} style={i === 0 ? { marginTop: -1 } : null}><TaskRow t={t} members={members} today={t0} onOpen={onTasks} onToggle={(x) => setDone(x.id, true).catch(() => {})} /></div>)}
          {mine.length > 4 && <div style={{ padding: "8px 14px", borderTop: "1px solid #eef2f9", fontSize: 13, color: GRAY }}>+ {mine.length - 4} more</div>}
        </div>
      </Section>}

      <ErrorBox error={error} onRetry={load} />
      <Section title={report ? `Sales · numbers as of ${fmtDate(report.report_date).replace(/, \d{4}$/, "")}` : "Sales"}>
        {report === undefined && <div style={{ ...card, color: GRAY }}>Loading sales numbers…</div>}
        {report === null && !error && <div style={{ ...card, color: GRAY }}>No sales report has been loaded yet.</div>}
        {d && <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {!current && <div style={{ ...card, background: GOLD_LIGHT }}>This month's goals have not been loaded yet. Showing the last report.</div>}
          <div style={{ display: "grid", gridTemplateColumns: current ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 12 }}>
            {current && <div style={{ ...card, borderTop: `5px solid ${YELLOW}` }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}><span style={{ color: NAVY, display: "flex", marginTop: 2 }}><Icon name="target" size={28} /></span><div style={{ ...label, color: "#101640" }}>Today's goal</div></div>
              <div style={{ ...big, fontSize: 30 }}>{todayGoal == null ? "Closed" : money(todayGoal)}</div>
              <div style={sub}>{todayGoal == null ? "No goal today" : reported ? `Sold ${money(d.today.sales)} (${Math.round((d.today.sales / todayGoal) * 100)}% of goal)` : "Today's sales are not in yet"}</div>
            </div>}
            <div style={{ ...card, borderTop: `5px solid ${NAVY}` }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}><span style={{ color: NAVY, display: "flex", marginTop: 2 }}><Icon name="calendar" size={28} /></span><div style={{ ...label, color: "#101640" }}>{reported ? "Today's report" : "Last report"} · {new Date(report.report_date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" })}</div></div>
              <div style={{ ...big, fontSize: 30 }}>{money(d.today.sales)}</div>
              <div style={sub}>GP {pct(d.today.gp)} · target {pct(d.month.gpGoal)}</div>
            </div>
          </div>
          {next && <div style={card}>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              <span style={{ color: NAVY, display: "flex", marginTop: 2 }}><Icon name="flag" size={28} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ ...label, color: "#101640" }}>Checkpoint · {fmtDate(next.date).replace(/, \d{4}$/, "")}</div>
                <div style={{ ...big, fontSize: 32 }}>{d.mtd.sales >= next.total ? "Reached ✓" : `${money(next.total - d.mtd.sales)} to go`}</div>
                <div style={{ ...sub, color: "#101640", fontWeight: 700 }}>{money(d.mtd.sales)} of {money(next.total)}</div>
              </div>
              <div style={{ flex: "none", textAlign: "center", background: "#e3e9fb", borderRadius: 14, padding: "8px 12px", color: NAVY }}><div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>{pct((d.mtd.sales / next.total) * 100)}</div><div style={{ fontSize: 12, fontWeight: 700 }}>of goal</div></div>
            </div>
            <Bar value={d.mtd.sales} goal={next.total} />
          </div>}
          <div style={card}>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              <span style={{ color: NAVY, display: "flex", marginTop: 2 }}><Icon name="calendar" size={28} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ ...label, color: "#101640" }}>Month to date</div>
                <div style={{ ...big, fontSize: 36 }}>{money(d.mtd.sales)}</div>
                <div style={{ ...sub, color: ahead ? GREEN : RED, fontWeight: 800, fontSize: 14 }}>{ahead ? "Ahead of" : "Behind"} pace: {pct(pace)} of {money(d.mtd.plan)} plan</div>
              </div>
              <div style={{ flex: "none", textAlign: "center", background: ahead ? "#e3f4ea" : "#e3e9fb", borderRadius: 14, padding: "8px 12px", color: ahead ? "#0b6b32" : NAVY }}><div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>{pct(pace)}</div><div style={{ fontSize: 12, fontWeight: 700 }}>of plan</div></div>
            </div>
            <Bar value={d.mtd.sales} goal={d.month.goal} mark={d.mtd.plan} color={ahead ? "linear-gradient(#22b25b,#0b6b32)" : "linear-gradient(#e11d1d,#a80000)"} />
            <div style={sub}>Goal {money(d.month.goal)} · likely finish about {money(d.mtd.likelyFinish)} · need {money(d.neededPerWeekday)} per weekday</div>
            <div style={{ ...sub, color: d.mtd.gp >= d.month.gpGoal ? GREEN : RED, fontWeight: 800 }}>Month GP {pct(d.mtd.gp)} · target {pct(d.month.gpGoal)}</div>
          </div>
        </div>}
      </Section>

      {d && <Section title="Scoreboard · who rang the sale" right="Team board ›" onRight={onTeam}>
        <div style={{ ...card, padding: "4px 14px" }}>
          {d.team.map((p, i) => <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: i < d.team.length - 1 ? "1px solid #e3e8f5" : 0 }}>
            <span style={{ width: 40, height: 40, borderRadius: "50%", background: ["#1d4ed8", "#c62828", "#1f9d4c", "#e8940a"][i % 4], color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 18, flex: "none", boxShadow: "0 2px 0 rgba(0,0,0,.2)" }}>{p.name[0]}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: NAVY }}>{p.name}</div>
              <div style={{ fontSize: 13, color: "#555f82" }}>{reported ? "Today" : "Report day"} {money(p.today)} at {pct(p.todayGp)}</div>
            </div>
            <div style={{ textAlign: "right", flex: "none" }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: NAVY }}>{money(p.mtd)}</div>
              <div style={{ fontSize: 12, color: "#555f82" }}>Month GP {pct(p.mtdGp)} · {p.share}%</div>
            </div>
          </div>)}
        </div>
      </Section>}

      {d?.challenge && <div ref={chalRef} style={{ scrollMarginTop: 80 }}><Section title="Sell-out challenge">
        <Challenge challenge={d.challenge} reportDate={report.report_date} sales={challengeSales} />
      </Section></div>}


      {showLog && <CallLog onClose={() => setShowLog(false)} />}
      {carOpen && <VehicleScreen car={carOpen} onClose={() => setCarOpen(null)} />}
    </div>
  );
}
