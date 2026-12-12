import { supabase } from "./supabase";

const check = ({ data, error }) => { if (error) throw error; return data; };
const changed = () => window.dispatchEvent(new Event("tasks-changed"));

// Open tasks, plus tasks finished in the last 7 days
export async function listTasks() {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  return check(await supabase.from("tasks").select("*, customer:customers(name)")
    .or(`done.eq.false,done_at.gte.${since}`).order("due_date", { ascending: true, nullsFirst: false }).order("created_at"));
}
export async function saveTask(task) {
  const { id, customer, ...row } = task;
  const r = id ? await supabase.from("tasks").update(row).eq("id", id) : await supabase.from("tasks").insert(row);
  check(r); changed();
}
export async function setDone(id, done) {
  check(await supabase.from("tasks").update({ done, done_at: done ? new Date().toISOString() : null }).eq("id", id)); changed();
}
export async function deleteTask(id) { check(await supabase.from("tasks").delete().eq("id", id)); changed(); }
