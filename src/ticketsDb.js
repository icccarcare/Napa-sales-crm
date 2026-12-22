import { supabase } from "./supabase";
import { CHANGED } from "./deliveriesDb";

// A delivery ticket moves New → Picking → Ready → Out → Delivered. Each step stamps a time and who tapped it.
export const statusOf = (r) => (r.done_at ? "delivered" : r.out_at ? "out" : r.ready_at ? "ready" : r.pick_started_at ? "picking" : "new");
export const STATUS = {
  new: { label: "NEW", bg: "#dde7ff", fg: "#1f3fa8" },
  picking: { label: "PICKING", bg: "#ffeccc", fg: "#8a4b00" },
  ready: { label: "READY", bg: "#d7f2e1", fg: "#0b5a30" },
  out: { label: "OUT", bg: "#dcdcf7", fg: "#0A0094" },
  delivered: { label: "DELIVERED", bg: "#e6ebe8", fg: "#2f5240" },
};
export const initials = (n) => (n ? n.trim().split(/\s+/).map((w) => w[0]).join(".").toUpperCase() + "." : "");
const ping = () => window.dispatchEvent(new Event(CHANGED));
const nowISO = () => new Date().toISOString();

// An invoice time is saved as the store clock wrote it (Central time, no zone). This turns it into a real moment so we can measure minutes.
export function storeInstant(s) {
  if (!s) return null;
  const m = String(s).replace("T", " ").match(/(\d+)-(\d+)-(\d+) (\d+):(\d+)/);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const asChicago = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(guess - (asChicago - guess));
}
export const minsBetween = (a, b) => (a && b ? Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000)) : null);

const TICKET_SEL = "id, customer_id, delivery_date, car, note, done_at, created_at, invoice_no, invoice_at, pick_started_at, pick_started_by, ready_at, ready_by, out_at, out_by, delivered_by, delivered_how, delivery_note, customers(name, town, address, full_address, acct_num, phone, lat, lng)";

// One ticket with its lines. The first time a ticket is opened its lines are copied from the emailed invoice.
export async function loadTicket(id) {
  const { data: r, error } = await supabase.from("planned_deliveries").select(TICKET_SEL).eq("id", id).maybeSingle();
  if (error || !r) return { error: error || new Error("missing") };
  const [inv, ln] = await Promise.all([
    supabase.from("delivery_invoices").select("items, total, notes").eq("delivery_id", id).maybeSingle(),
    supabase.from("delivery_lines").select("*").eq("delivery_id", id).order("sort_order").order("id"),
  ]);
  let lines = ln.data || [];
  const invoice = inv.data || null;
  if (!lines.length && invoice?.items?.length) {
    const rows = invoice.items.map((it, i) => ({ delivery_id: id, sort_order: i + 1, part: it.part || "", descr: it.desc || "", qty: it.qty || 1 }));
    const ins = await supabase.from("delivery_lines").insert(rows).select();
    if (ins.data) lines = ins.data.sort((a, b) => a.sort_order - b.sort_order);
  }
  return { row: r, lines, invoice };
}

const upd = async (id, patch) => { const { error } = await supabase.from("planned_deliveries").update(patch).eq("id", id); ping(); return error; };
export const startPicking = (id, who) => upd(id, { pick_started_at: nowISO(), pick_started_by: who || null });
export const markReady = (id, who) => upd(id, { ready_at: nowISO(), ready_by: who || null });
export const undoReady = (id) => upd(id, { ready_at: null, ready_by: null, out_at: null, out_by: null });
export const goOut = (id, who, car) => upd(id, { out_at: nowISO(), out_by: who || null, ...(car ? { car } : {}) });
export const markDelivered = (id, who, how = "tapped", at) => upd(id, { done_at: at || nowISO(), delivered_by: who || null, delivered_how: how });
export const undoDelivered = (id) => upd(id, { done_at: null, delivered_by: null, delivered_how: null });
export const setCar = (id, car) => upd(id, { car });
export const setDeliveryNote = (id, text) => upd(id, { delivery_note: text || null });

export async function setLine(lineId, status, who, note) {
  const patch = { status, checked_at: status === "todo" ? null : nowISO(), checked_by: status === "todo" ? null : who || null, short_note: status === "short" ? note || "" : null };
  const { error } = await supabase.from("delivery_lines").update(patch).eq("id", lineId);
  return error;
}
export async function saveShortNote(lineId, note) { await supabase.from("delivery_lines").update({ short_note: note }).eq("id", lineId); }
export async function checkAll(deliveryId, who) {
  await supabase.from("delivery_lines").update({ status: "done", checked_at: nowISO(), checked_by: who || null }).eq("delivery_id", deliveryId).eq("status", "todo");
}

// Trips: orders that ride in the same car share a trip_id. Each order keeps its own invoice, lines and times.
const inIds = async (ids, patch) => { const { error } = await supabase.from("planned_deliveries").update(patch).in("id", ids); ping(); return error; };
export async function combineTrip(ids) { const trip = crypto.randomUUID(); const e = await inIds(ids, { trip_id: trip }); return e ? null : trip; }
export const addToTrip = (tripId, ids) => inIds(ids, { trip_id: tripId });
export const takeOffTrip = (ids) => inIds(ids, { trip_id: null });
export async function splitTrip(tripId) { const { error } = await supabase.from("planned_deliveries").update({ trip_id: null }).eq("trip_id", tripId); ping(); return error; }
export const setTripCar = (ids, car) => inIds(ids, { car });
export const tripGo = (ids, who, car) => inIds(ids, { out_at: nowISO(), out_by: who || null, ...(car ? { car } : {}) });
export const tripDelivered = (ids, who, how = "tapped") => inIds(ids, { done_at: nowISO(), delivered_by: who || null, delivered_how: how });
