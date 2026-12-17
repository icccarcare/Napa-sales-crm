import { useState, useEffect, useRef } from "react";
import Challenge from "./Challenge";
import { supabase } from "./supabase";
import useTeam from "./team";
import useWeather from "./useWeather";
import { listTasks } from "./tasksDb";
import useVehicles, { isMoving, atStore } from "./useVehicles";
import useCalls, { callDay } from "./useCalls";
import CallLog from "./CallLog";
import VehicleScreen from "./VehicleScreen";
import { useReport, money, goalForDate } from "./Sales";
import { useChallengeSales, leftNow } from "./challengeDb";
import { NAVY, RED, YELLOW, GREEN, GRAY, isoDate, ErrorBox, column } from "./ui";

const label = { fontSize: 11, fontWeight: 800, color: GRAY, textTransform: "uppercase", letterSpacing: ".05em" };
const Chevron = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={GRAY} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
const SHADOW = "0 1px 3px rgba(10,0,148,.14)";
const whiteCard = { background: "#fff", borderRadius: 16, border: 0, boxShadow: SHADOW, padding: 16, boxSizing: "border-box" };
const TILE = { red: ["#fde8e8", RED], amber: ["#fff4d1", "#9a6a00"], navy: ["#e8ecf8", NAVY] };
const ROW_ICON = {
  task: <path d="M5 12l4 4 10-10" />,
  call: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />,
  route: <><path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z" /><path d="M9 4v14M15 6v14" /></>,
  warn: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
};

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

// One row in "Do this now"
function NowRow({ tone, icon, text, count, onClick, first }) {
  const [bg, c] = TILE[tone] || TILE.navy;
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 56, padding: "8px 14px", background: "#fff", border: 0, borderTop: first ? 0 : "1px solid #eef2f9", fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
      <span style={{ width: 38, height: 38, borderRadius: 10, background: bg, color: c, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ROW_ICON[icon]}</svg>
      </span>
      <span style={{ flex: 1, fontSize: 16, fontWeight: 800, color: NAVY }}>{text}</span>
      <span style={{ fontSize: 16, fontWeight: 800, color: c }}>{count}</span>
      <Chevron />
    </button>
  );
}

export default function Home({ overdue, neglected, onRoute, onCalls, onTasks, onSales, onCars, onSearch, children }) {
  const { members, me, pick } = useTeam();
  const weather = useWeather();
  const cars = useVehicles();
  const calls = useCalls(null, 200);
  const { report, error, load } = useReport();
  const [carOpen, setCarOpen] = useState(null);
  const [showLog, setShowLog] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [slide, setSlide] = useState(0);
  const track = useRef(null);
  const chalRef = useRef(null);
  useEffect(() => {
    const loadT = () => listTasks().then(setTasks).catch(() => {});
    loadT();
    window.addEventListener("tasks-changed", loadT);
    return () => window.removeEventListener("tasks-changed", loadT);
  }, []);
  const today = isoDate();
  const stops = useStops(today);

  const d = report?.data;
  const current = d && d.month.key === today.slice(0, 7);
  const todayGoal = current ? goalForDate(d.month, today) : null;
  const reported = report?.report_date === today;
  const pace = d && (d.mtd.sales / d.mtd.plan) * 100;
  const challengeSales = useChallengeSales(d?.challenge?.ends);
  const challengeLeft = d?.challenge ? d.challenge.items.reduce((n, i) => n + leftNow(i, challengeSales, report.report_date), 0) : null;

  // Tasks due today or earlier: yours if we know who you are, otherwise everyone's
  const dueTasks = tasks.filter((t) => !t.done && t.due_date && t.due_date <= today && (!me || t.assigned_to === me.id));

  // The most recent day of calls
  const day = calls.length ? new Date(calls[0].called_at).toDateString() : null;
  const todays = day ? calls.filter((c) => new Date(c.called_at).toDateString() === day) : [];
  const ins = todays.filter((c) => c.direction === "in");
  const known = ins.filter((c) => c.customers?.name);
  const unknown = ins.length - known.length;

  const rows = [
    dueTasks.length > 0 && { tone: "red", icon: "task", text: dueTasks.length === 1 ? "1 task due" : `${dueTasks.length} tasks due`, count: dueTasks.length, go: onTasks },
    overdue > 0 && { tone: "red", icon: "clock", text: "Overdue follow-ups", count: overdue, go: onCalls },
    unknown > 0 && { tone: "amber", icon: "call", text: `Unknown callers (${callDay(calls[0].called_at)})`, count: unknown, go: () => setShowLog(true) },
    stops && stops.total > 0 && { tone: "navy", icon: "route", text: "Route stops today", count: `${stops.done} of ${stops.total}`, go: onRoute },
    neglected > 0 && { tone: "amber", icon: "warn", text: "Not contacted in 60+ days", count: neglected, go: onSearch },
  ].filter(Boolean);

  const onScroll = (e) => {
    const el = e.currentTarget;
    const w = el.firstChild ? el.firstChild.getBoundingClientRect().width + 10 : 1;
    setSlide(Math.round(el.scrollLeft / w));
  };

  const slideBox = { flex: "0 0 86%", scrollSnapAlign: "start", minHeight: 170 };
  const hello = me ? `${me.name}` : "";
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const slides = [
    // 1. Snapshot
    <div key="snap" style={{ ...slideBox, background: NAVY, color: "#fff", borderRadius: 14, padding: 14, boxSizing: "border-box" }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: YELLOW, letterSpacing: ".05em", textTransform: "uppercase" }}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</div>
      <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>{greet}{hello ? `, ${hello}` : ""}</div>
      {weather && <div style={{ marginTop: 10, background: "rgba(255,255,255,.14)", borderRadius: 10, padding: "8px 10px", fontSize: 14, fontWeight: 700 }}>{weather.temp}° and {String(weather.words).toLowerCase()} in Pilot Point</div>}
      <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.4 }}>
        {[dueTasks.length > 0 && `${dueTasks.length} task${dueTasks.length === 1 ? "" : "s"} due`, unknown > 0 && `${unknown} unknown caller${unknown === 1 ? "" : "s"}`, cars.length > 0 && cars.filter((c) => atStore(c) && !isMoving(c)).map((c) => `${c.nickname} parked`).join(" · ")].filter(Boolean).join(" · ") || "Nothing urgent right now."}
      </div>
    </div>,
    // 2. Sales
    <button key="sales" onClick={onSales} style={{ ...slideBox, ...whiteCard, textAlign: "left", fontFamily: "inherit", cursor: "pointer" }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}><span style={label}>{reported ? "Today's sales" : "Last report"}</span>{todayGoal != null && reported && <span style={{ fontSize: 12, fontWeight: 800, color: GRAY }}>goal {money(todayGoal)}</span>}</div>
      {d ? <>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 4 }}><span style={{ fontSize: 32, fontWeight: 800, color: NAVY }}>{money(d.today.sales)}</span>{todayGoal != null && reported && <span style={{ fontSize: 14, fontWeight: 800, color: GRAY }}>{Math.round((d.today.sales / todayGoal) * 100)}%</span>}</div>
        <div style={{ height: 8, background: "#dfe6f5", borderRadius: 4, marginTop: 6 }}><div style={{ width: `${Math.min(100, todayGoal && reported ? (d.today.sales / todayGoal) * 100 : (d.mtd.sales / d.month.goal) * 100)}%`, height: "100%", background: NAVY, borderRadius: 4 }} /></div>
        <div style={{ fontSize: 14, fontWeight: 800, color: pace >= 100 ? GREEN : RED, marginTop: 10 }}>Month: {pace.toFixed(0)}% of plan</div>
        <div style={{ fontSize: 13, color: GRAY, marginTop: 2 }}>{money(d.mtd.sales)} of {money(d.mtd.plan)} to date · see goals ›</div>
      </> : <div style={{ color: GRAY, marginTop: 8 }}>{report === null ? "No sales report loaded yet." : "Loading…"}</div>}
    </button>,
    // 3. Cars
    <div key="cars" style={{ ...slideBox, ...whiteCard }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}><span style={label}>Delivery cars</span><button onClick={onCars} style={{ background: "none", border: 0, padding: 0, color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>All cars ›</button></div>
      {cars.length === 0 && <div style={{ color: GRAY, marginTop: 8 }}>No car reports yet.</div>}
      {cars.map((c) => {
        const fuel = c.stats?.fuelLevel;
        return <button key={c.imei} onClick={() => setCarOpen(c)} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: 0, padding: "8px 0 0", fontFamily: "inherit", cursor: "pointer" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: NAVY }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: isMoving(c) ? GREEN : GRAY }} />{c.nickname}
            <span style={{ fontSize: 13, color: GRAY, fontWeight: 700 }}>{isMoving(c) ? `Driving · ${Math.round(c.last_speed)} mph` : atStore(c) ? "At NAPA" : "Parked"}</span>
            {fuel != null && <span style={{ marginLeft: "auto", fontSize: 13, color: fuel < 25 ? RED : GREEN }}>{Math.round(fuel)}% fuel</span>}
          </div>
        </button>;
      })}
    </div>,
    // 4. Calls
    <button key="calls" onClick={() => setShowLog(true)} style={{ ...slideBox, ...whiteCard, textAlign: "left", fontFamily: "inherit", cursor: "pointer" }}>
      <div style={label}>Phone calls{calls.length ? ` · ${callDay(calls[0].called_at)}` : ""}</div>
      {calls.length ? <>
        <div style={{ display: "flex", justifyContent: "space-around", textAlign: "center", marginTop: 10 }}>
          {[[ins.length, "in", NAVY], [known.length, "customers", NAVY], [unknown, "not in CRM", unknown ? RED : NAVY]].map(([n, t, c]) => <div key={t}><div style={{ fontSize: 28, fontWeight: 800, color: c }}>{n}</div><div style={{ fontSize: 12, color: GRAY }}>{t}</div></div>)}
        </div>
        <div style={{ fontSize: 14, fontWeight: 800, color: NAVY, marginTop: 12 }}>{unknown > 0 ? `Add the ${unknown} unknown caller${unknown === 1 ? "" : "s"} ›` : "See every call ›"}</div>
      </> : <div style={{ color: GRAY, marginTop: 8 }}>No calls loaded yet.</div>}
    </button>,
    // 5. Challenge
    d?.challenge && <button key="chal" onClick={() => chalRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })} style={{ ...slideBox, ...whiteCard, textAlign: "left", fontFamily: "inherit", cursor: "pointer" }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}><span style={label}>Sell-out challenge</span></div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 4 }}><span style={{ fontSize: 34, fontWeight: 800, color: NAVY }}>{challengeLeft ?? "—"}</span><span style={{ fontSize: 14, color: GRAY }}>items left</span></div>
      <div style={{ fontSize: 13, color: GRAY, marginTop: 6 }}>Tap for the full list and spiffs ↓</div>
    </button>,
  ].filter(Boolean);

  return (
    <div style={{ ...column, paddingBottom: 12 }}>
      <div style={{ padding: "12px 12px 0" }}>
        <button onClick={onSearch} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 48, padding: "0 14px", borderRadius: 14, border: 0, boxShadow: SHADOW, background: "#fff", color: GRAY, fontSize: 16, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          Search customers, phones, parts
        </button>
      </div>

      <div ref={track} onScroll={onScroll} style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: "x mandatory", padding: "12px 12px 4px", WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}>{slides}</div>
      <div style={{ display: "flex", justifyContent: "center", gap: 6, padding: "6px 0 4px" }}>
        {slides.map((s, i) => <span key={s.key} style={{ width: i === slide ? 18 : 7, height: 7, borderRadius: 4, background: i === slide ? NAVY : "#c8d3e8", transition: "width .15s" }} />)}
      </div>

      <div style={{ padding: "14px 14px 6px", ...label }}>Do this now</div>
      <div style={{ margin: "0 12px", background: "#fff", borderRadius: 16, boxShadow: SHADOW, overflow: "hidden" }}>
        {rows.length === 0 ? <div style={{ padding: 14, color: GRAY, fontSize: 15 }}>All clear. Nothing needs you right now.</div>
          : rows.map((r, i) => <NowRow key={r.text} first={i === 0} tone={r.tone} icon={r.icon} text={r.text} count={r.count} onClick={r.go} />)}
      </div>

      <ErrorBox error={error} onRetry={load} />
      {d?.challenge && <div ref={chalRef} style={{ scrollMarginTop: 70 }}><Challenge challenge={d.challenge} reportDate={report.report_date} sales={challengeSales} /></div>}
      <div style={{ marginTop: 8 }}>{children}</div>

      {members.length > 0 && <div style={{ padding: "12px 12px 0" }}>
        <div style={{ ...label, marginBottom: 6 }}>Who's using it?</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {members.map((m) => {
            const on = me?.id === m.id;
            return <button key={m.id} onClick={() => pick(on ? null : m)} aria-pressed={on} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px 4px 4px", borderRadius: 999, border: on ? `2px solid ${m.color}` : "1.5px solid #dde5f4", background: on ? "#fff" : "#f3f6fb", color: NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>
              <span style={{ width: 28, height: 28, borderRadius: "50%", background: m.color, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}>{m.name[0]}</span>{m.name}
            </button>;
          })}
        </div>
      </div>}

      {showLog && <CallLog onClose={() => setShowLog(false)} />}
      {carOpen && <VehicleScreen car={carOpen} onClose={() => setCarOpen(null)} />}
    </div>
  );
}
