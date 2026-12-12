import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";

const changed = () => window.dispatchEvent(new Event("challenge-changed"));

// All "sold" taps for one challenge (identified by its end date)
export function useChallengeSales(ends) {
  const [sales, setSales] = useState([]);
  const load = useCallback(async () => {
    if (!ends) return setSales([]);
    const { data, error } = await supabase.from("challenge_sales").select("*").eq("challenge_ends", ends).order("created_at");
    if (!error && data) setSales(data);
  }, [ends]);
  useEffect(() => { load(); window.addEventListener("challenge-changed", load); return () => window.removeEventListener("challenge-changed", load); }, [load]);
  return sales;
}

// The daily report already counts everything sold through its date, so only taps made after it reduce the count
export const leftNow = (item, sales, reportDate) =>
  Math.max(0, (item.left || 0) - sales.filter((s) => s.part === item.part && s.sold_on > reportDate).length);

export async function addSale(row) {
  const { data, error } = await supabase.from("challenge_sales").insert(row).select().single();
  if (error) throw error;
  changed();
  return data;
}
export async function undoSale(id) {
  const { error } = await supabase.from("challenge_sales").delete().eq("id", id);
  if (error) throw error;
  changed();
}
