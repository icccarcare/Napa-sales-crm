import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";
import useTeam from "./team";
import useWeather from "./useWeather";
import { listTasks, setDone } from "./tasksDb";
import { TaskRow } from "./Tasks";
import Challenge from "./Challenge";
import useVehicles, { seenText, isMoving, mapsLink, atStore } from "./useVehicles";
import useDeliveries, { timeText } from "./useDeliveries";
import useCalls, { callDay, prettyNumber } from "./useCalls";
import CallLog from "./CallLog";
import VehicleScreen from "./VehicleScreen";
import { useChallengeSales, leftNow } from "./challengeDb";
import { NAVY, RED, YELLOW, GREEN, GRAY, GOLD_LIGHT, isoDate, fmtDate, ErrorBox, cardStyle, column } from "./ui";

const money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
const pct = (n) => `${Number(n).toFixed(1)}%`;
const label = { fontSize: 11, fontWeight: 800, color: GRAY, textTransform: "uppercase", letterSpacing: ".05em" };
const big = { fontSize: 34, fontWeight: 800, color: NAVY, lineHeight: 1.15, marginTop: 4 };
const sub = { fontSize: 13, color: GRAY, marginTop: 4 };

function Bar({ value, goal, mark }) {
  const w = (n) => `${Math.min(100, Math.max(0, (n / goal) * 100))}%`;
  return (
    <div style={{ position: "relative", height: 14, background: "#dfe6f5", borderRadius: 8, marginTop: 10 }}>
      <div style={{ width: w(value), height: "100%", background: NAVY, borderRadius: 8 }} />
      {mark != null && <div title="Plan to date" style={{ position: "absolute", left: w(mark), top: -3, width: 3, height: 20, background: RED }} />}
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

export default function Home({ overdue, neglected, onRoute, onCalls, onTasks, onTeam, children }) {
  const { members, me, pick } = useTeam();
  const weather = useWeather();
  const cars = useVehicles();
  const drops = useDeliveries(null, 12);
  const calls = useCalls(null, 200);
  const [carOpen, setCarOpen] = useState(null);
  const [showLog, setShowLog] = useState(false);
  const [tasks, setTasks] = useState([]);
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

  return (
    <div style={{ ...column, paddingBottom: 12 }}>
      {members.length > 0 && <div style={{ padding: "12px 12px 0" }}>
        <div style={{ ...label, marginBottom: 6 }}>Who's using it?</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {members.map((m) => {
            const on = me?.id === m.id;
            return <button key={m.id} onClick={() => pick(on ? null : m)} aria-pressed={on} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px 4px 4px", borderRadius: 999, border: on ? `2px solid ${m.color}` : "1.5px solid #dde5f4", background: "#fff", fontFamily: "inherit", fontSize: 14, fontWeight: on ? 800 : 600, color: NAVY, cursor: "pointer", minHeight: 36 }}>
              <span style={{ width: 28, height: 28, borderRadius: "50%", background: m.color, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}>{m.name[0]}</span>{m.name}
            </button>;
          })}
        </div>
      </div>}
      {weather && <div style={{ margin: "12px 12px 0", background: NAVY, color: "#fff", borderRadius: 12, padding: "10px 14px", display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ fontSize: 28, fontWeight: 800 }}>{weather.temp}°</div>
        <div><div style={{ fontWeight: 800, fontSize: 14 }}>{weather.words} in Pilot Point</div><div style={{ fontSize: 13 }}>{weather.tip}</div></div>
      </div>}
      <div style={{ padding: "14px 14px 0", fontWeight: 800, color: NAVY, fontSize: 17 }}>{me ? `Hi ${me.name}. Here's what needs you` : "Needs you"}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, padding: "0 12px" }}>
        {[["Route stops today", stops ? `${stops.done}/${stops.total}` : "—", "done", onRoute],
          ["Overdue follow-ups", overdue, "tap for call list", onCalls],
          ["Not contacted 60+ days", neglected, "to reach out to", null],
          ["Challenge items left", challengeLeft == null ? "—" : challengeLeft, challengeLeft == null ? "no challenge running" : "sell-out items", null]].map(([t, v, s, go]) => (
          <button key={t} onClick={go || undefined} style={{ ...cardStyle, margin: "10px 0 0", textAlign: "left", cursor: go ? "pointer" : "default", fontFamily: "inherit", borderLeft: `5px solid ${YELLOW}` }}>
            <div style={label}>{t}</div><div style={big}>{v}</div><div style={sub}>{s}</div>
          </button>
        ))}
      </div>
      {me && (() => {
        const t0 = isoDate();
        const mine = tasks.filter((t) => !t.done && t.assigned_to === me.id && t.due_date && t.due_date <= t0).sort((a, b) => a.due_date.localeCompare(b.due_date));
        return <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "14px 14px 0" }}>
            <span style={{ fontWeight: 800, color: NAVY, fontSize: 17 }}>My tasks</span>
            <button onClick={onTasks} style={{ background: "none", border: 0, color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>See all tasks</button>
          </div>
          <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
            {mine.length === 0 ? <div style={{ padding: 14, color: GRAY, fontSize: 14 }}>Nothing due today. Nice.</div>
              : mine.slice(0, 4).map((t, i) => <div key={t.id} style={i === 0 ? { marginTop: -1 } : null}><TaskRow t={t} members={members} today={t0} onOpen={onTasks} onToggle={(x) => setDone(x.id, true).catch(() => {})} /></div>)}
            {mine.length > 4 && <div style={{ padding: "8px 12px", borderTop: "1px solid #dde5f4", fontSize: 13, color: GRAY }}>+ {mine.length - 4} more</div>}
          </div>
        </>;
      })()}
      {cars.length > 0 && <div style={{ padding: "12px 14px 0" }}>
        <div style={label}>Delivery cars</div>
        <div style={{ ...cardStyle, margin: "6px 0 0", padding: 0, overflow: "hidden" }}>
          {cars.map((c, i) => <div key={c.imei} onClick={() => setCarOpen(c)} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", textDecoration: "none", color: NAVY, borderTop: i ? "1px solid #dde5f4" : 0 }}>
            <span style={{ width: 30, height: 30, borderRadius: 8, background: "#0F7B3E", color: "#fff", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{String(c.nickname || "?").charAt(0)}</span>
            <span style={{ flex: 1 }}><span style={{ fontWeight: 800 }}>{c.nickname}</span><br /><span style={{ fontSize: 13, color: GRAY }}>{isMoving(c) ? `Moving · ${Math.round(c.last_speed)} mph` : atStore(c) ? "At NAPA" : "Parked"} · {seenText(c.last_seen)}</span>{(() => { const d = drops.find((x) => x.imei === c.imei && new Date(x.arrived_at).toDateString() === new Date().toDateString()); return d ? <><br /><span style={{ fontSize: 13, color: "#0F7B3E", fontWeight: 700 }}>Last delivery: {d.customers?.name || "customer"} · {timeText(d.arrived_at)}</span></> : null; })()}</span>
            <span style={{ fontSize: 13, fontWeight: 800 }}>Trips ›</span>
          </div>)}
        </div>
      </div>}
      {showLog && <CallLog onClose={() => setShowLog(false)} />}
      {carOpen && <VehicleScreen car={carOpen} onClose={() => setCarOpen(null)} />}
      {calls.length > 0 && (() => {
        const day = new Date(calls[0].called_at).toDateString();
        const todays = calls.filter((c) => new Date(c.called_at).toDateString() === day);
        const ins = todays.filter((c) => c.direction === "in");
        const known = ins.filter((c) => c.customers?.name);
        const unknown = ins.length - known.length;
        const top = {};
        known.forEach((c) => { top[c.customers.name] = (top[c.customers.name] || 0) + 1; });
        const topList = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 3);
        return <div style={{ padding: "12px 14px 0" }}>
          <div style={label}>Phone calls · {callDay(calls[0].called_at)}</div>
          <button onClick={() => setShowLog(true)} style={{ ...cardStyle, margin: "6px 0 0", padding: "12px", width: "100%", textAlign: "left", border: 0, fontFamily: "inherit", cursor: "pointer", display: "block" }}>
            <div style={{ display: "flex", justifyContent: "space-between", textAlign: "center" }}>
              {[[ins.length, "in"], [todays.length - ins.length, "out"], [known.length, "customers"], [unknown, "not in CRM"]].map(([n, t]) => <div key={t} style={{ flex: 1 }}><div style={{ fontSize: 24, fontWeight: 800, color: t === "not in CRM" && n ? RED : NAVY }}>{n}</div><div style={{ fontSize: 12, color: GRAY, fontWeight: 700 }}>{t}</div></div>)}
            </div>
            {topList.length > 0 && <div style={{ fontSize: 13, color: GRAY, marginTop: 8 }}>Most calls: {topList.map(([k, n]) => n > 1 ? `${k} (${n})` : k).join(" · ")}</div>}
            <div style={{ fontSize: 14, fontWeight: 800, color: NAVY, marginTop: 8 }}>See every call ›</div>
          </button>
        </div>;
      })()}
      <div style={{ marginTop: 12 }}>{children}</div>
      <div style={{ padding: "14px 14px 0" }}>
        <div style={{ fontSize: 20, fontWeight: 800, color: NAVY }}>{fmtDate(today)}</div>
        {report && <div style={{ display: "inline-block", marginTop: 6, background: GOLD_LIGHT, borderRadius: 8, padding: "5px 10px", fontSize: 13, fontWeight: 800, color: NAVY }}>Sales numbers as of {fmtDate(report.report_date)}</div>}
      </div>
      <ErrorBox error={error} onRetry={load} />
      {report === undefined && <div style={{ ...cardStyle, color: GRAY }}>Loading sales numbers…</div>}
      {report === null && !error && <div style={{ ...cardStyle, color: GRAY }}>No sales report has been loaded yet.</div>}

      {d && <>
        {!current && <div style={{ ...cardStyle, background: GOLD_LIGHT }}>This month's goals have not been loaded yet. Showing the last report.</div>}
        {current && <div style={{ ...cardStyle, borderTop: `5px solid ${YELLOW}` }}>
          <div style={label}>Today's goal</div>
          <div style={big}>{todayGoal == null ? "Closed" : money(todayGoal)}</div>
          <div style={sub}>{todayGoal == null ? "No goal today" : reported ? `Sold ${money(d.today.sales)} (${Math.round((d.today.sales / todayGoal) * 100)}% of goal)` : "Today's sales are not in yet"}</div>
        </div>}
        <div style={{ ...cardStyle, borderTop: `5px solid ${NAVY}` }}>
          <div style={label}>{reported ? "Today's report" : "Last report"} · {fmtDate(report.report_date)}</div>
          <div style={big}>{money(d.today.sales)}</div>
          <div style={sub}>GP {pct(d.today.gp)} · target {pct(d.month.gpGoal)}</div>
        </div>
        {next && <div style={cardStyle}>
          <div style={label}>Checkpoint · {fmtDate(next.date)}</div>
          <div style={big}>{d.mtd.sales >= next.total ? "Reached ✓" : `${money(next.total - d.mtd.sales)} to go`}</div>
          <div style={sub}>{money(d.mtd.sales)} of {money(next.total)}</div>
          <Bar value={d.mtd.sales} goal={next.total} />
        </div>}
        <div style={cardStyle}>
          <div style={label}>Month to date</div>
          <div style={big}>{money(d.mtd.sales)}</div>
          <div style={{ ...sub, color: ahead ? GREEN : RED, fontWeight: 800 }}>{ahead ? "Ahead of" : "Behind"} pace: {pct(pace)} of {money(d.mtd.plan)} plan</div>
          <Bar value={d.mtd.sales} goal={d.month.goal} mark={d.mtd.plan} />
          <div style={sub}>Goal {money(d.month.goal)} · likely finish about {money(d.mtd.likelyFinish)} · need {money(d.neededPerWeekday)} per weekday</div>
          <div style={{ ...sub, color: d.mtd.gp >= d.month.gpGoal ? GREEN : RED, fontWeight: 800 }}>Month GP {pct(d.mtd.gp)} · target {pct(d.month.gpGoal)}</div>
        </div>
        <div style={cardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><div style={label}>Scoreboard · who rang the sale</div><button onClick={onTeam} style={{ background: "none", border: 0, color: NAVY, fontWeight: 800, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>Team board</button></div>
          {d.team.map((p) => <div key={p.name} style={{ padding: "10px 0", borderBottom: "1px solid #eef2f9" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: 800, color: NAVY }}><span>{p.name}</span><span>{money(p.mtd)}</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, color: GRAY, marginTop: 2 }}><span>{reported ? "Today" : "Report day"} {money(p.today)} at {pct(p.todayGp)}</span><span>Month GP {pct(p.mtdGp)} · {p.share}%</span></div>
          </div>)}
        </div>
        {d.challenge && <Challenge challenge={d.challenge} reportDate={report.report_date} sales={challengeSales} />}
      </>}

    </div>
  );
}
