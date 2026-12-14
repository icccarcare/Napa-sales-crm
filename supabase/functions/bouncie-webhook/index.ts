import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const RADIUS_M = 100; // a stop within this distance of a customer's pin counts as a delivery there
const MAX_POSITION_AGE_MS = 15 * 60 * 1000; // ignore a last position older than this when a trip ends

// Newest GPS point inside a trip payload (by timestamp).
function findPoint(o: any, depth = 0): { lat: number; lng: number; speed?: number; ts?: string } | null {
  if (!o || typeof o !== "object" || depth > 5) return null;
  if (Array.isArray(o)) {
    let best: any = null;
    for (const item of o) {
      const p = findPoint(item, depth + 1);
      if (p && (!best || (p.ts && (!best.ts || p.ts > best.ts)))) best = p;
    }
    return best;
  }
  const g = o.gps && typeof o.gps === "object" ? o.gps : o;
  const lat = g.lat ?? g.latitude;
  const lng = g.lon ?? g.lng ?? g.longitude;
  if (typeof lat === "number" && typeof lng === "number") {
    return { lat, lng, speed: typeof o.speed === "number" ? o.speed : undefined, ts: o.timestamp };
  }
  for (const k of Object.keys(o)) {
    const p = findPoint(o[k], depth + 1);
    if (p) return p;
  }
  return null;
}

async function tripEnded(e: any, imei: string) {
  const endedAt: string = e?.end?.timestamp ?? new Date().toISOString();
  const { data: car } = await sb.from("bouncie_vehicles").select("nickname,last_lat,last_lng,last_seen").eq("imei", imei).maybeSingle();
  if (!car || car.last_lat == null || car.last_lng == null) return;
  // The car's last GPS point must be recent enough to mean "where it parked"
  const age = Math.abs(new Date(endedAt).getTime() - new Date(car.last_seen ?? 0).getTime());
  if (!(age <= MAX_POSITION_AGE_MS)) return;
  const { data: hit } = await sb.rpc("nearest_customer", { p_lat: car.last_lat, p_lng: car.last_lng, p_radius: RADIUS_M });
  const match = Array.isArray(hit) ? hit[0] : null;
  if (!match) return;
  await sb.from("bouncie_deliveries").upsert({
    transaction_id: e?.transactionId ?? `${imei}-${endedAt}`,
    imei,
    car_name: car.nickname,
    customer_id: match.id,
    arrived_at: endedAt,
    lat: car.last_lat,
    lng: car.last_lng,
    distance_m: Math.round(Number(match.distance_m)),
  }, { onConflict: "transaction_id", ignoreDuplicates: true });
}

async function tripStarted(e: any, imei: string) {
  const startedAt: string = e?.start?.timestamp ?? new Date().toISOString();
  await sb.from("bouncie_deliveries").update({ departed_at: startedAt })
    .eq("imei", imei).is("departed_at", null).lt("arrived_at", startedAt);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");

  const { data: s } = await sb.from("bouncie_settings").select("value").eq("key", "webhook_key").maybeSingle();
  const got = req.headers.get("authorization") ?? req.headers.get("x-bouncie-authorization");
  if (!s || !got || got !== s.value) return new Response("unauthorized", { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return new Response("bad json", { status: 400 });
  }

  const events = Array.isArray(body) ? body : [body];
  for (const e of events) {
    const type: string = String(e?.eventType ?? e?.event ?? e?.type ?? "unknown");
    const imei: string | null = e?.imei ? String(e.imei) : null;
    const isTripData = /tripdata/i.test(type);

    // Latest position for the live map (never let an older point replace a newer one).
    if (imei && /trip|geo/i.test(type)) {
      const p = findPoint(e);
      if (p) {
        const when = p.ts ?? new Date().toISOString();
        const { data: cur } = await sb.from("bouncie_vehicles").select("last_seen").eq("imei", imei).maybeSingle();
        if (!cur?.last_seen || new Date(when) >= new Date(cur.last_seen)) {
          await sb.from("bouncie_vehicles").upsert({
            imei,
            last_lat: p.lat,
            last_lng: p.lng,
            last_speed: p.speed ?? null,
            last_seen: when,
            updated_at: new Date().toISOString(),
          });
        }
      }
    }

    // Delivery log: a trip that ends within 100 m of a customer's pin; the next trip start records the departure.
    try {
      if (imei && /tripend/i.test(type)) await tripEnded(e, imei);
      if (imei && /tripstart/i.test(type)) await tripStarted(e, imei);
    } catch (_) { /* never fail the webhook over the delivery log */ }

    // Keep the history small: skip the high-volume GPS stream.
    if (!isTripData) {
      await sb.from("bouncie_events").insert({ imei, event_type: type, payload: e });
    }
  }
  return new Response("ok");
});
