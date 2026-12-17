import { useState, useEffect, useCallback } from "react";
import useTeam from "./team";
import useVehicles from "./useVehicles";
import useDeliveries, { timeText } from "./useDeliveries";
import useCalls, { callDay } from "./useCalls";
import { listTasks } from "./tasksDb";
import { isoDate, fmtDate } from "./ui";

const KEY = "napa.notifRead"; // ids this phone has already seen
const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { return new Set(); } };

// Everything that needs attention, worked out from what the app already knows.
// "Read" is remembered on each phone, so Mark all read only quiets this phone.
export default function useNotifications({ overdue = 0, neglected = 0 } = {}) {
  const { me } = useTeam();
  const cars = useVehicles();
  const drops = useDeliveries(null, 12);
  const calls = useCalls(null, 200);
  const [tasks, setTasks] = useState([]);
  const [read, setRead] = useState(readSet);
  useEffect(() => {
    const load = () => listTasks().then(setTasks).catch(() => {});
    load();
    window.addEventListener("tasks-changed", load);
    return () => window.removeEventListener("tasks-changed", load);
  }, []);
  useEffect(() => {
    const sync = () => setRead(readSet());
    window.addEventListener("notif-read", sync);
    return () => window.removeEventListener("notif-read", sync);
  }, []);

  const today = isoDate();
  const items = [];

  tasks.filter((t) => !t.done && t.due_date && t.due_date <= today && (!me || t.assigned_to === me.id)).forEach((t) => {
    const late = t.due_date < today;
    items.push({ id: `task:${t.id}:${t.due_date}`, group: "Tasks", kind: "task", title: `${t.title} is ${late ? "overdue" : "due today"}`, sub: late ? `Was due ${fmtDate(t.due_date).replace(/, \d{4}$/, "")}` : "Due today", rank: late ? 1 : 2, go: "tasks" });
  });
  if (overdue > 0) items.push({ id: `followups:${today}:${overdue}`, group: "Customers", kind: "call", title: `${overdue} overdue follow-up${overdue === 1 ? "" : "s"}`, sub: "Open the call list", rank: 3, go: "callList" });

  if (calls.length) {
    const day = new Date(calls[0].called_at).toDateString();
    const ins = calls.filter((c) => c.direction === "in" && new Date(c.called_at).toDateString() === day);
    const unknown = ins.filter((c) => !c.customers?.name).length;
    if (unknown > 0) items.push({ id: `unknown:${day}:${unknown}`, group: "Customers", kind: "call", title: `${unknown} caller${unknown === 1 ? " isn't" : "s aren't"} in the CRM`, sub: `${callDay(calls[0].called_at)} · tap to add them`, rank: 4, go: "calls" });
  }
  if (neglected > 0) items.push({ id: `quiet:${today}:${neglected}`, group: "Customers", kind: "warn", title: `${neglected} customers quiet for 60+ days`, sub: "No contact logged", rank: 6, go: "accounts" });

  cars.forEach((c) => {
    const fuel = c.stats?.fuelLevel;
    if (fuel != null && fuel < 25) items.push({ id: `fuel:${c.imei}:${today}`, group: "Cars", kind: "fuel", title: `${c.nickname} fuel is at ${Math.round(fuel)}%`, sub: "Fill up before the next run", rank: 2, go: "cars" });
    if (c.stats?.mil?.milOn) items.push({ id: `mil:${c.imei}:${today}`, group: "Cars", kind: "engine", title: `${c.nickname} check engine light is on`, sub: "Have it looked at", rank: 1, go: "cars" });
  });
  drops.filter((d) => new Date(d.arrived_at).toDateString() === new Date().toDateString()).forEach((d) => {
    items.push({ id: `drop:${d.id}`, group: "Cars", kind: "drop", title: `${d.car_name || "Car"} stopped at ${d.customers?.name || "a customer"}`, sub: "Delivery logged", time: timeText(d.arrived_at), at: new Date(d.arrived_at).getTime(), rank: 5, go: "cars" });
  });

  items.sort((a, b) => (b.at || 0) - (a.at || 0) || a.rank - b.rank);
  const list = items.map((i) => ({ ...i, unread: !read.has(i.id) }));
  const unread = list.filter((i) => i.unread).length;

  const save = (ids) => {
    const next = new Set([...readSet(), ...ids]);
    try { localStorage.setItem(KEY, JSON.stringify([...next].slice(-300))); } catch {}
    window.dispatchEvent(new Event("notif-read"));
  };
  const markRead = useCallback((id) => save([id]), []);
  const markAll = () => save(list.map((i) => i.id));
  return { items: list, unread, markRead, markAll };
}
