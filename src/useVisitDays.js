import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";

// { customerId: ["Mon", ...] } for the day chips on customer cards
export default function useVisitDays() {
  const [days, setDays] = useState({});
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("route_customers").select("customer_id, visit_days");
    if (!error) setDays(Object.fromEntries(data.map((r) => [r.customer_id, r.visit_days || []])));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("schedule-changed", load);
    return () => window.removeEventListener("schedule-changed", load);
  }, [load]);
  return days;
}
