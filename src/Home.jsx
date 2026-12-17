import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "./supabase";
import useTeam from "./team";
import useWeather from "./useWeather";
import { listTasks, setDone } from "./tasksDb";
import { TaskRow } from "./Tasks";
import Challenge from "./Challenge";
import useVehicles, { seenText, isMoving, atStore } from "./useVehicles";
import useDeliveries, { timeText } from "./useDeliveries";
import useCalls, { callDay } from "./useCalls";
import CallLog from "./CallLog";
import VehicleScreen from "./VehicleScreen";
import { useChallengeSales, leftNow } from "./challengeDb";
import { NAVY, RED, YELLOW, GREEN, GRAY, GOLD_LIGHT, isoDate, fmtDate, ErrorBox, column } from "./ui";

const money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
const pct = (n) => `${Number(n).toFixed(1)}%`;
const SHADOW = "0 1px 3px rgba(10,0,148,.14)";
const label = { fontSize: 12, fontWeight: 800, color: GRAY, textTransform: "uppercase", letterSpacing: ".06em" };
const card = { background: "#fff", borderRadius: 16, boxShadow: SHADOW, padding: 16, boxSizing: "border-box" };
const big = { fontSize: 32, fontWeight: 800, color: NAVY, lineHeight: 1.1, marginTop: 6 };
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

function Bar({ value, goal, mark }) {
  const w = (n) => `${Math.min(100, Math.max(0, (n / goal) * 100))}%`;
  return (
    <div style={{ position: "relative", height: 8, background: "#dfe6f5", borderRadius: 4, marginTop: 12 }}>
      <div style={{ width: w(value), height: "100%", background: NAVY, borderRadius: 4 }} />
      {mark != null && <div title="Plan to date" style={{ position: "absolute", left: w(mark), top: -3, width: 3, height: 14, background: RED }} />}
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

export default function Home({ overdue, neglected, neglectedList, onOpenCustomer, onRoute, onCalls, onTasks, onTeam, onSearch }) {
  useEffect(() => { window.scrollTo(0, 0); }, []); // always start at the top
  const { members, me, pick } = useTeam();
  const weather = useWeather();
  const cars = useVehicles();
  const drops = useDeliveries(null, 12);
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

  const tiles = [
    ["Route stops today", stops ? `${stops.done}/${stops.total}` : "—", "done", onRoute, NAVY],
    ["Overdue follow-ups", overdue, "tap for call list", onCalls, overdue > 0 ? RED : NAVY],
    ["Not contacted 60+ days", neglected, "to reach out to", null, NAVY],
    ["Challenge items left", challengeLeft == null ? "—" : challengeLeft, challengeLeft == null ? "no challenge running" : "sell-out items", challengeLeft == null ? null : () => chalRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), NAVY],
  ];

  // Swipeable status cards under the greeting: hello, cars, calls, quiet customers
  const slideBox = { flex: "0 0 88%", scrollSnapAlign: "start", minWidth: 0 };
  const slideCard = { ...slideBox, ...card, display: "flex", flexDirection: "column", padding: 0, overflow: "hidden" };
  const slideHead = (t, right) => <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "14px 16px 6px" }}><span style={label}>{t}</span>{right}</div>;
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
  const slides = [
    <div key="hello" style={{ ...slideBox, background: NAVY, color: "#fff", borderRadius: 16, padding: 16, boxSizing: "border-box" }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: "#f6d860" }}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</div>
        <div style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>{greet}{me ? `, ${me.name}` : ""}</div>
        {weather && <div style={{ marginTop: 10, background: "rgba(255,255,255,.14)", borderRadius: 10, padding: "9px 12px" }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>{weather.temp}° and {String(weather.words).toLowerCase()} in Pilot Point</div>
          {weather.tip && <div style={{ fontSize: 13, marginTop: 2, opacity: .9 }}>{weather.tip}</div>}
        </div>}
        {members.length > 0 && <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", opacity: .75, marginBottom: 8 }}>Who's using it?</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {members.map((m) => {
            const on = me?.id === m.id;
            return <button key={m.id} onClick={() => pick(on ? null : m)} aria-pressed={on} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, padding: "3px 12px 3px 3px", borderRadius: 999, border: 0, background: on ? "#fff" : "rgba(255,255,255,.14)", color: on ? NAVY : "#fff", fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>
              <span style={{ width: 28, height: 28, borderRadius: "50%", background: m.color, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800 }}>{m.name[0]}</span>{m.name}
            </button>;
          })}
          </div>
        </div>}
      </div>,
    cars.length > 0 && <div key="cars" style={slideCard}>
      {slideHead("Delivery cars")}
      {cars.map((c, i) => {
        const drop = drops.find((x) => x.imei === c.imei && new Date(x.arrived_at).toDateString() === new Date().toDateString());
        const fuel = c.stats?.fuelLevel;
        const engine = c.stats?.mil?.milOn ? "Check engine light is on" : c.stats?.mil ? "Engine OK" : null;
        const extra = [fuel != null ? `${Math.round(fuel)}% fuel` : null, engine].filter(Boolean).join(" · ");
        return <button key={c.imei} onClick={() => setCarOpen(c)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "12px 16px", background: "#fff", border: 0, borderTop: i ? "1px solid #eef2f9" : 0, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
          <span style={{ width: 36, height: 36, borderRadius: 10, background: "#0F7B3E", color: "#fff", fontWeight: 800, fontSize: 17, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{String(c.nickname || "?").charAt(0)}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 16, fontWeight: 800, color: NAVY }}>{c.nickname}</span>
            <span style={{ display: "block", fontSize: 13, color: GRAY }}>{isMoving(c) ? `Moving · ${Math.round(c.last_speed)} mph` : atStore(c) ? "At NAPA" : "Parked"} · {seenText(c.last_seen)}</span>
            {drop && <span style={{ display: "block", fontSize: 13, color: "#0F7B3E", fontWeight: 700, marginTop: 3 }}>Last delivery: {drop.customers?.name || "customer"} · {timeText(drop.arrived_at)}</span>}
            {extra && <span style={{ display: "block", fontSize: 12, color: c.stats?.mil?.milOn || (fuel != null && fuel < 25) ? RED : GRAY, marginTop: 3 }}>{extra}</span>}
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, color: NAVY }}>Trips ›</span>
        </button>;
      })}
    </div>,
    calls.length > 0 && (() => {
      const day = new Date(calls[0].called_at).toDateString();
      const todays = calls.filter((c) => new Date(c.called_at).toDateString() === day);
      const ins = todays.filter((c) => c.direction === "in");
      const known = ins.filter((c) => c.customers?.name);
      const unknown = ins.length - known.length;
      const top = {};
      known.forEach((c) => { top[c.customers.name] = (top[c.customers.name] || 0) + 1; });
      const topList = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 3);
      return <button key="calls" onClick={() => setShowLog(true)} style={{ ...slideCard, border: 0, textAlign: "left", fontFamily: "inherit", cursor: "pointer", padding: 0 }}>
        {slideHead(`Phone calls · ${callDay(calls[0].called_at)}`)}
        <div style={{ padding: "6px 16px 16px" }}>
          <div style={{ display: "flex", textAlign: "center" }}>
            {[[ins.length, "in"], [todays.length - ins.length, "out"], [known.length, "customers"], [unknown, "not in CRM"]].map(([n, t]) => <div key={t} style={{ flex: 1 }}><div style={{ fontSize: 26, fontWeight: 800, color: t === "not in CRM" && n ? RED : NAVY }}>{n}</div><div style={{ fontSize: 12, color: GRAY }}>{t}</div></div>)}
          </div>
          {topList.length > 0 && <div style={sub}>Most calls: {topList.map(([k, n]) => n > 1 ? `${k} (${n})` : k).join(" · ")}</div>}
          <div style={{ fontSize: 14, fontWeight: 800, color: NAVY, marginTop: 10 }}>{unknown > 0 ? `Add the ${unknown} unknown caller${unknown === 1 ? "" : "s"} ›` : "See every call ›"}</div>
        </div>
      </button>;
    })(),
    neglectedList.length > 0 && <div key="quiet" style={{ ...slideCard, background: "#fff7ed", border: "1.5px solid #f97316" }}>
      <div style={{ background: "#ea580c", color: "#fff", fontSize: 15, fontWeight: 800, padding: "12px 16px" }}>{neglectedList.length} customer{neglectedList.length === 1 ? "" : "s"} not contacted in 60+ days</div>
      {neglectedList.slice(0, 3).map((c, i) => (
        <button key={c.id} onClick={() => onOpenCustomer(c)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "11px 16px", background: "transparent", border: 0, borderTop: i ? "1px solid #fed7aa" : 0, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
          <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 15, fontWeight: 800, color: NAVY }}>{c.name}</span><span style={{ display: "block", fontSize: 12, color: GRAY }}>{c.town}</span></span>
          <span style={{ fontSize: 12, fontWeight: 800, color: "#c2410c" }}>{dayAgo(c)}</span>
        </button>
      ))}
      <button onClick={onSearch} style={{ marginTop: "auto", padding: "12px 16px", background: "transparent", border: 0, borderTop: "1px solid #fed7aa", color: NAVY, fontWeight: 800, fontSize: 14, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>See all accounts ›</button>
    </div>,
  ].filter(Boolean);

  return (
    <div style={{ ...column, padding: "14px 16px 24px" }}>
      <button onClick={onSearch} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", height: 48, padding: "0 14px", borderRadius: 14, border: 0, boxShadow: SHADOW, background: "#fff", color: GRAY, fontSize: 16, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        Search customers, phones, parts
      </button>

      <div ref={track} onScroll={onScroll} style={{ display: "flex", gap: 12, overflowX: "auto", scrollSnapType: "x mandatory", scrollPaddingLeft: 16, margin: "14px -16px 0", padding: "0 16px 2px", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
        {slides}
      </div>
      {slides.length > 1 && <div style={{ display: "flex", justifyContent: "center", gap: 6, paddingTop: 10 }}>
        {slides.map((x, i) => <span key={x.key} style={{ width: i === slide ? 18 : 7, height: 7, borderRadius: 4, background: i === slide ? NAVY : "#c8d3e8", transition: "width .15s" }} />)}
      </div>}

      <Section title={me ? `Hi ${me.name}, here's what needs you` : "Here's what needs you"}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
          {tiles.map(([t, v, s, go, c]) => (
            <button key={t} onClick={go || undefined} style={{ ...card, padding: 14, textAlign: "left", border: 0, borderLeft: `5px solid ${YELLOW}`, fontFamily: "inherit", cursor: go ? "pointer" : "default" }}>
              <div style={label}>{t}</div><div style={{ fontSize: 30, fontWeight: 800, color: c, lineHeight: 1.1, marginTop: 4 }}>{v}</div><div style={{ fontSize: 12, color: GRAY, marginTop: 4 }}>{s}</div>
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
              <div style={label}>Today's goal</div>
              <div style={{ ...big, fontSize: 28 }}>{todayGoal == null ? "Closed" : money(todayGoal)}</div>
              <div style={sub}>{todayGoal == null ? "No goal today" : reported ? `Sold ${money(d.today.sales)} (${Math.round((d.today.sales / todayGoal) * 100)}% of goal)` : "Today's sales are not in yet"}</div>
            </div>}
            <div style={{ ...card, borderTop: `5px solid ${NAVY}` }}>
              <div style={label}>{reported ? "Today's report" : "Last report"} · {new Date(report.report_date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" })}</div>
              <div style={{ ...big, fontSize: 28 }}>{money(d.today.sales)}</div>
              <div style={sub}>GP {pct(d.today.gp)} · target {pct(d.month.gpGoal)}</div>
            </div>
          </div>
          {next && <div style={card}>
            <div style={label}>Checkpoint · {fmtDate(next.date).replace(/, \d{4}$/, "")}</div>
            <div style={{ ...big, fontSize: 28 }}>{d.mtd.sales >= next.total ? "Reached ✓" : `${money(next.total - d.mtd.sales)} to go`}</div>
            <div style={sub}>{money(d.mtd.sales)} of {money(next.total)}</div>
            <Bar value={d.mtd.sales} goal={next.total} />
          </div>}
          <div style={card}>
            <div style={label}>Month to date</div>
            <div style={big}>{money(d.mtd.sales)}</div>
            <div style={{ ...sub, color: ahead ? GREEN : RED, fontWeight: 800 }}>{ahead ? "Ahead of" : "Behind"} pace: {pct(pace)} of {money(d.mtd.plan)} plan</div>
            <Bar value={d.mtd.sales} goal={d.month.goal} mark={d.mtd.plan} />
            <div style={sub}>Goal {money(d.month.goal)} · likely finish about {money(d.mtd.likelyFinish)} · need {money(d.neededPerWeekday)} per weekday</div>
            <div style={{ ...sub, color: d.mtd.gp >= d.month.gpGoal ? GREEN : RED, fontWeight: 800 }}>Month GP {pct(d.mtd.gp)} · target {pct(d.month.gpGoal)}</div>
          </div>
        </div>}
      </Section>

      {d && <Section title="Scoreboard · who rang the sale" right="Team board ›" onRight={onTeam}>
        <div style={{ ...card, padding: "4px 14px" }}>
          {d.team.map((p, i) => <div key={p.name} style={{ padding: "11px 0", borderBottom: i < d.team.length - 1 ? "1px solid #eef2f9" : 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 16, fontWeight: 800, color: NAVY }}><span>{p.name}</span><span>{money(p.mtd)}</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, color: GRAY, marginTop: 3 }}><span>{reported ? "Today" : "Report day"} {money(p.today)} at {pct(p.todayGp)}</span><span>Month GP {pct(p.mtdGp)} · {p.share}%</span></div>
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
