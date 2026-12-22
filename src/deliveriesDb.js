import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";

// Planned deliveries: customers a car is meant to drop parts at today.
// A stop turns Done by itself when a car tracker logs a stop at that customer after it was added.
const SEL = "id, customer_id, delivery_date, car, note, sort_order, done_at, created_at, invoice_no, invoice_at, pick_started_at, pick_started_by, ready_at, ready_by, out_at, out_by, delivered_by, delivered_how, trip_id, customers(name, town, address, full_address, acct_num, phone, lat, lng)";
const todayISO = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in the phone's own time zone
// An invoice time saved as the store clock wrote it (no zone): show it as written
export function invoiceText(s) {
  if (!s) return "";
  const d = new Date(String(s).replace(" ", "T") + "Z");
  const t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  const day = d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return day === today ? `Invoiced ${t}` : `Invoiced ${day}, ${t}`;
}
export const CHANGED = "planned-deliveries-changed";
const ping = () => window.dispatchEvent(new Event(CHANGED));

// The shape the maps links in RouteTab already understand
export const asPlace = (r) => ({ name: r.customers?.name, town: r.customers?.town, address: r.customers?.address, fullAddress: r.customers?.full_address, lat: r.customers?.lat, lng: r.customers?.lng });

export default function usePlanned() {
  const [rows, setRows] = useState([]);
  const [ready, setReady] = useState(false);
  const load = useCallback(async () => {
    const today = todayISO();
    const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
    const [p, t] = await Promise.all([
      supabase.from("planned_deliveries").select(SEL).lte("delivery_date", today).or(`done_at.is.null,done_at.gte.${dayStart.toISOString()}`).order("sort_order").order("created_at"),
      supabase.from("bouncie_deliveries").select("customer_id, arrived_at, car_name").gte("arrived_at", dayStart.toISOString()),
    ]);
    if (p.error || !p.data) { setReady(true); return; }
    const stops = t.data || [];
    const ids = p.data.map((r) => r.id);
    const [inv, ln] = ids.length ? await Promise.all([
      supabase.from("delivery_invoices").select("delivery_id, items").in("delivery_id", ids),
      supabase.from("delivery_lines").select("delivery_id, status").in("delivery_id", ids),
    ]) : [{ data: [] }, { data: [] }];
    const itemsOf = {}; (inv.data || []).forEach((x) => { itemsOf[x.delivery_id] = x.items || []; });
    const progress = {}; (ln.data || []).forEach((x) => { const g = (progress[x.delivery_id] ||= { total: 0, checked: 0 }); g.total++; if (x.status !== "todo") g.checked++; });
    const out = p.data.map((r) => {
      let doneAt = r.done_at, byCar = false, carSeen = null;
      const hit = !doneAt && stops.find((s) => s.customer_id === r.customer_id && new Date(s.arrived_at) >= new Date(r.out_at || r.created_at));
      if (hit) {
        // Tickets that use Go only get a "looks delivered, confirm?" hint. Older stops without Go still finish by themselves.
        if (r.out_at) carSeen = hit.arrived_at;
        else if (!r.pick_started_at && !r.ready_at) { doneAt = hit.arrived_at; byCar = true; supabase.from("planned_deliveries").update({ done_at: hit.arrived_at, delivered_how: "bouncie" }).eq("id", r.id).then(() => {}); }
      }
      return { ...r, done_at: doneAt, byCar, carSeen, items: itemsOf[r.id] || [], progress: progress[r.id] || { total: (itemsOf[r.id] || []).length, checked: 0 } };
    });
    setRows(out); setReady(true);
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    window.addEventListener(CHANGED, load);
    return () => { clearInterval(t); window.removeEventListener(CHANGED, load); };
  }, [load]);
  return { rows, ready, reload: load };
}

export async function addDelivery({ customerId, car, note }) {
  const { data: last } = await supabase.from("planned_deliveries").select("sort_order").order("sort_order", { ascending: false }).limit(1);
  const next = (last?.[0]?.sort_order ?? 0) + 1;
  const { error } = await supabase.from("planned_deliveries").insert({ customer_id: customerId, car: car || "Either", note: note || "", sort_order: next, delivery_date: todayISO() });
  ping();
  return error;
}
export async function setDone(id, done) { await supabase.from("planned_deliveries").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id); ping(); }
export async function removeDelivery(id) { await supabase.from("planned_deliveries").delete().eq("id", id); ping(); }
export async function clearDone() { await supabase.from("planned_deliveries").delete().not("done_at", "is", null); ping(); }
export async function saveOrder(ids) { await Promise.all(ids.map((id, i) => supabase.from("planned_deliveries").update({ sort_order: i + 1 }).eq("id", id))); ping(); }
