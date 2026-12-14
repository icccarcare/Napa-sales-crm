import { useState, useEffect } from "react";
import { supabase } from "./supabase";

// Delivery stops logged automatically when a car parks at a customer. Pass a customer id for one customer, or nothing for the latest stops.
export default function useDeliveries(customerId, limit = 10) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    const load = () => {
      let q = supabase.from("bouncie_deliveries").select("id, imei, car_name, customer_id, arrived_at, departed_at, customers(name)").order("arrived_at", { ascending: false }).limit(limit);
      if (customerId != null) q = q.eq("customer_id", customerId);
      q.then(({ data, error }) => { if (live && !error && data) setRows(data); });
    };
    load();
    const t = setInterval(load, 60000);
    return () => { live = false; clearInterval(t); };
  }, [customerId, limit]);
  return rows;
}

export const timeText = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const dayText = (iso) => new Date(iso).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
export function stayText(d) {
  if (!d.departed_at) return "still there or not left yet";
  const m = Math.max(1, Math.round((new Date(d.departed_at) - new Date(d.arrived_at)) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min on site` : `${m} min on site`;
}
