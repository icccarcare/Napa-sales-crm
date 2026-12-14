import { createClient } from "jsr:@supabase/supabase-js@2";

// Backup check: asks Bouncie directly where each car is. Runs every 5 minutes from a database schedule (see supabase/10_bouncie_refresh_schedule.sql).
const sb = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const CLIENT_ID = "pilot-point-crm";

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

async function validToken(): Promise<string | null> {
  const { data: t } = await sb.from("bouncie_tokens").select("*").eq("id", 1).maybeSingle();
  if (!t?.access_token) return null;
  const fresh = t.expires_at && new Date(t.expires_at).getTime() - Date.now() > 60_000;
  if (fresh) return t.access_token;

  const secret = Deno.env.get("BOUNCIE_CLIENT_SECRET");
  if (!secret || !t.refresh_token) return null;
  const r = await fetch("https://auth.bouncie.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: CLIENT_ID, client_secret: secret, grant_type: "refresh_token", refresh_token: t.refresh_token }),
  });
  if (!r.ok) return null;
  const n = await r.json();
  await sb.from("bouncie_tokens").upsert({
    id: 1,
    access_token: n.access_token,
    refresh_token: n.refresh_token ?? t.refresh_token,
    expires_at: new Date(Date.now() + (Number(n.expires_in) || 3600) * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  });
  return n.access_token;
}

Deno.serve(async (req) => {
  const { data: s } = await sb.from("bouncie_settings").select("value").eq("key", "webhook_key").maybeSingle();
  const got = req.headers.get("authorization");
  if (!s || !got || got !== s.value) return json({ error: "unauthorized" }, 401);

  const token = await validToken();
  if (!token) return json({ error: "no valid Bouncie login; open the approval link again" }, 500);

  const vr = await fetch("https://api.bouncie.dev/v1/vehicles", { headers: { Authorization: token, "Content-Type": "application/json" } });
  if (!vr.ok) return json({ error: `Bouncie answered ${vr.status}` }, 502);
  const list = await vr.json();

  let updated = 0;
  for (const v of Array.isArray(list) ? list : []) {
    if (!v?.imei) continue;
    const loc = v?.stats?.location;
    const { data: cur } = await sb.from("bouncie_vehicles").select("last_seen").eq("imei", String(v.imei)).maybeSingle();
    const seen: string | null = v?.stats?.lastUpdated ?? null;
    // Only move forward in time.
    if (cur?.last_seen && seen && new Date(seen) < new Date(cur.last_seen)) continue;
    await sb.from("bouncie_vehicles").upsert({
      imei: String(v.imei),
      nickname: v.nickName ?? null,
      make: v?.model?.make ?? null,
      model: v?.model?.name ?? null,
      last_lat: loc?.lat ?? null,
      last_lng: loc?.lon ?? loc?.lng ?? null,
      last_speed: typeof v?.stats?.speed === "number" ? v.stats.speed : null,
      last_seen: seen ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    updated++;
  }
  return json({ ok: true, vehicles: Array.isArray(list) ? list.length : 0, updated });
});
