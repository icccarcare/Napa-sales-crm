import { useState, useEffect } from "react";
import { supabase } from "./supabase";

// Delivery cars from the GPS trackers. Refreshes every 30 seconds while the screen is open.
export default function useVehicles() {
  const [cars, setCars] = useState([]);
  useEffect(() => {
    let live = true;
    const load = () => supabase.from("bouncie_vehicles").select("imei, nickname, make, model, last_lat, last_lng, last_speed, last_seen, stats")
      .then(({ data, error }) => { if (live && !error && data) setCars(data.filter((c) => c.last_lat != null && c.last_lng != null).sort((a, b) => String(a.nickname).localeCompare(String(b.nickname)))); });
    load();
    const t = setInterval(load, 30000);
    return () => { live = false; clearInterval(t); };
  }, []);
  return cars;
}

const MIN = 60000;
// "just now", "12 min ago", "3 hr ago", or the day
export function seenText(iso, now = Date.now()) {
  if (!iso) return "no recent report";
  const ms = now - new Date(iso).getTime();
  if (ms < 2 * MIN) return "just now";
  if (ms < 60 * MIN) return `${Math.round(ms / MIN)} min ago`;
  if (ms < 24 * 60 * MIN) return `${Math.round(ms / (60 * MIN))} hr ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// Moving right now = a recent report with speed above 3 mph
export const isMoving = (c, now = Date.now()) => c.last_seen && now - new Date(c.last_seen).getTime() < 5 * MIN && Number(c.last_speed) > 3;
export const mapsLink = (c) => `https://www.google.com/maps/search/?api=1&query=${c.last_lat},${c.last_lng}`;

// Our parking lot is shared with Big Brand Pilot Point, so a car there is simply "at NAPA"
const LOT = { lat: 33.4090, lng: -96.9415 };
export function atStore(c) {
  const dy = (c.last_lat - LOT.lat) * 111320, dx = (c.last_lng - LOT.lng) * 111320 * Math.cos(LOT.lat * Math.PI / 180);
  return Math.hypot(dx, dy) <= 150;
}
