import { useState, useEffect } from "react";
import { supabase } from "./supabase";

// Phone calls loaded from the nightly phone-system export. Pass a customer id for one customer, or nothing for the most recent calls.
export default function useCalls(customerId, limit = 10) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    let q = supabase.from("phone_calls").select("id, called_at, direction, other_number, caller_name, extension, duration_sec, customer_id, customers(name)").order("called_at", { ascending: false }).limit(limit);
    if (customerId != null) q = q.eq("customer_id", customerId);
    q.then(({ data, error }) => { if (live && !error && data) setRows(data); });
    return () => { live = false; };
  }, [customerId, limit]);
  return rows;
}

export const callTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const callDay = (iso) => new Date(iso).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
export function talkText(sec) {
  if (!sec) return "no talk time";
  if (sec < 60) return `${sec} sec`;
  const m = Math.floor(sec / 60), s = sec % 60;
  return s ? `${m} min ${s} sec` : `${m} min`;
}
export const prettyNumber = (n) => (n && n.length === 10 ? `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}` : n);
