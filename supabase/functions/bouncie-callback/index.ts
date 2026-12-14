import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const CLIENT_ID = "pilot-point-crm";
const REDIRECT_URI =
  "https://qqzhuftybcofnrhkehgb.supabase.co/functions/v1/bouncie-callback";

function page(msg: string, status = 200) {
  return new Response(
    `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="font-family:system-ui;padding:32px;max-width:520px;margin:auto"><h2>${msg}</h2></body>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (!code) return page("Nothing to do here. Start from the Bouncie approval link.", 400);

  // The client secret is stored in Supabase Edge Function secrets, never in code.
  const secret = Deno.env.get("BOUNCIE_CLIENT_SECRET");
  if (!secret) return page("The Bouncie secret has not been added to Supabase yet.", 500);

  const tokenRes = await fetch("https://auth.bouncie.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: CLIENT_ID,
      client_secret: secret,
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
    }),
  });
  if (!tokenRes.ok) {
    return page(`Bouncie did not accept the approval (status ${tokenRes.status}). Please start again.`, 502);
  }
  const tok = await tokenRes.json();
  const expiresAt = new Date(Date.now() + (Number(tok.expires_in) || 3600) * 1000).toISOString();

  const { error } = await sb.from("bouncie_tokens").upsert({
    id: 1,
    access_token: tok.access_token,
    refresh_token: tok.refresh_token,
    expires_at: expiresAt,
    updated_at: new Date().toISOString(),
  });
  if (error) return page("Connected to Bouncie, but saving failed. Please tell Claude.", 500);

  // Best effort: list the cars so they show up with their names.
  let count = 0;
  try {
    const vr = await fetch("https://api.bouncie.dev/v1/vehicles", {
      headers: { Authorization: tok.access_token },
    });
    if (vr.ok) {
      const list = await vr.json();
      const rows = (Array.isArray(list) ? list : []).filter((v) => v?.imei).map((v) => {
        const loc = v?.stats?.location;
        return {
          imei: String(v.imei),
          nickname: v.nickName ?? null,
          make: v?.model?.make ?? null,
          model: v?.model?.name ?? null,
          last_lat: loc?.lat ?? null,
          last_lng: loc?.lon ?? loc?.lng ?? null,
          last_seen: v?.stats?.lastUpdated ?? null,
          updated_at: new Date().toISOString(),
        };
      });
      if (rows.length) {
        await sb.from("bouncie_vehicles").upsert(rows);
        count = rows.length;
      }
    }
  } catch (_) { /* ignore */ }

  return page(`Connected. Bouncie is now linked to the CRM${count ? ` (${count} vehicle${count > 1 ? "s" : ""} found)` : ""}. You can close this page.`);
});
