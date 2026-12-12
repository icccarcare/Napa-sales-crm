import { supabase } from "./supabase";
import { isoDate, minutesBetween } from "./ui";
import { currentPersonName } from "./team";

const check = ({ data, error }) => { if (error) throw error; return data; };

// Open today's unfinished visit for a customer, or start a new one
export async function openVisit(customer) {
  const open = check(await supabase.from("visits").select("*").eq("customer_id", customer.id)
    .eq("visit_date", isoDate()).neq("status", "completed").order("started_at", { ascending: false }).limit(1));
  if (open.length) return open[0];
  return check(await supabase.from("visits")
    .insert({ customer_id: customer.id, visit_date: isoDate(), rep_name: currentPersonName() || customer.repName || null })
    .select().single());
}

export const loadVisitItems = async (visitId) =>
  check(await supabase.from("visit_items").select("*").eq("visit_id", visitId));

export const saveVisitItem = async (row) =>
  check(await supabase.from("visit_items").upsert(row, { onConflict: "visit_id,item_id" }));

export const updateVisit = async (id, patch) =>
  check(await supabase.from("visits").update(patch).eq("id", id).select().single());

export const deleteVisit = async (id) => check(await supabase.from("visits").delete().eq("id", id));

export const listVisits = async () =>
  check(await supabase.from("visits").select("*, visit_items(on_hand, need, picked)")
    .order("visit_date", { ascending: false }).order("started_at", { ascending: false }).limit(300));

export function totals(items) {
  const need = items.filter((i) => i.need > 0);
  return {
    counted: items.filter((i) => i.on_hand != null || i.need > 0).length,
    lines: need.length,
    units: need.reduce((a, i) => a + i.need, 0),
    pulled: need.filter((i) => i.picked).length,
  };
}

// Writes only the named customer columns, so a visit never overwrites spend history or other fields
export const patchCustomer = async (id, columns) =>
  check(await supabase.from("customers").update(columns).eq("id", id));

// Marks the visit complete and copies the results onto the customer record
export async function finishVisit({ visit, customer, notes, items }) {
  const completedAt = visit.completed_at || new Date().toISOString();
  const saved = await updateVisit(visit.id, {
    status: "completed", notes, completed_at: completedAt,
    duration_minutes: minutesBetween(visit.started_at, completedAt),
  });

  const t = totals(items);
  const entryId = `visit-${visit.id}`;
  const summary = [notes, t.counted ? `${t.counted} items counted, ${t.units} units needed, ${t.pulled} pulled` : ""].filter(Boolean).join(" — ");
  const changes = {
    callLog: [...(customer.callLog || []).filter((l) => l.id !== entryId),
      { id: entryId, date: visit.visit_date, note: `✅ VISIT: ${summary || "Visit completed"}`, rep: customer.repName || "" }],
  };
  const columns = { call_log: changes.callLog };

  if (!customer.lastVisit || visit.visit_date >= customer.lastVisit) {
    const next = new Date(visit.visit_date + "T12:00:00");
    next.setDate(next.getDate() + 14);
    changes.lastVisit = columns.last_visit = visit.visit_date;
    // Editing an already finished visit keeps any follow-up date you changed since
    if (!visit.completed_at) changes.nextFollowUp = columns.next_follow_up = isoDate(next);
  }

  // Only a first finish (or an edit the same day) updates On Hand, so old visits can't overwrite newer counts
  if (!visit.completed_at || visit.visit_date === isoDate()) {
    const counted = new Map(items.filter((i) => i.on_hand != null).map((i) => [i.item_id, i.on_hand]));
    if (counted.size) {
      changes.inventory = columns.inventory = (customer.inventory || []).map((p) =>
        counted.has(p.id) ? { ...p, currentStock: counted.get(p.id) } : p);
    }
  }
  await patchCustomer(customer.id, columns);
  return { visit: saved, customer: { ...customer, ...changes } };
}
