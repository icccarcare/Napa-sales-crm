import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";

const KEY = "napa.person"; // remembered on each phone: { id, name }
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };

// Name of whoever is using this phone (saved on visits so the Visit Log shows who did them)
export const currentPersonName = () => read()?.name || null;

// Active team members (from the database) and who is using this phone
export default function useTeam() {
  const [members, setMembers] = useState([]);
  const [me, setMe] = useState(read);
  // Every screen using this hook hears when someone picks their name
  useEffect(() => {
    const sync = () => setMe(read());
    window.addEventListener("person-changed", sync);
    return () => window.removeEventListener("person-changed", sync);
  }, []);
  useEffect(() => {
    supabase.from("team_members").select("id, name, color, role, sort_order").eq("active", true).order("sort_order").order("name")
      .then(({ data, error }) => { if (!error && data) setMembers(data); });
  }, []);
  const pick = useCallback((m) => {
    const v = m ? { id: m.id, name: m.name } : null;
    try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {}
    setMe(v);
    window.dispatchEvent(new Event("person-changed"));
  }, []);
  return { members, me, pick };
}

// Names for the "Sales Rep" dropdowns: a blank choice, then everyone active on the team
export function useRepNames() {
  const { members } = useTeam();
  return ["", ...members.filter((m) => m.role !== "driver").map((m) => m.name)];
}
