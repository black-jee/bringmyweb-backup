import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const OWNER_EMAIL = "bhavishyanamdeo23@gmail.com";
const ALLOWED_ORIGINS = new Set([
  "https://bringmyweb-backup.vercel.app",
  "https://bringmyweb-backup.onrender.com",
]);

function json(origin: string, status: number, body: Record<string, unknown>) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin",
  });
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, x-client-info, content-type");
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Max-Age", "600");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") {
    if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403 });
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Max-Age": "600",
        "Vary": "Origin",
      },
    });
  }
  if (!ALLOWED_ORIGINS.has(origin)) return json("", 403, { error: "Origin not allowed." });
  if (req.method !== "POST") return json(origin, 405, { error: "Method not allowed." });

  const match = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i);
  if (!match) return json(origin, 401, { error: "A verified owner session is required." });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json(origin, 503, { error: "Secure owner setup is unavailable." });

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // getUser(jwt) verifies the bearer token with Supabase Auth before any
  // claim is trusted. Decode the AAL claim only after that verification.
  const { data: userData, error: userError } = await admin.auth.getUser(match[1]);
  const user = userData?.user;
  let claims: Record<string, unknown> | null = null;
  try {
    const payload = match[1].split(".")[1];
    if (payload) {
      const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
      claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))) as Record<string, unknown>;
    }
  } catch {
    claims = null;
  }
  if (userError || !user || !claims || claims.sub !== user.id || claims.aal !== "aal2"
      || user.email?.trim().toLowerCase() !== OWNER_EMAIL
      || !user.email_confirmed_at) {
    return json(origin, 403, { error: "A confirmed, active primary owner identity is required." });
  }

  // The atomic database claim rechecks banned_until against auth.users while
  // holding the row lock, so the Auth SDK's narrower User type is not trusted
  // to provide ban state here.
  const { data: claimed, error: claimRpcError } = await admin.rpc("claim_initial_platform_owner", {
    p_user_id: user.id,
  });
  if (claimRpcError || claimed !== true) {
    console.error("production_owner_bootstrap_claim_failed");
    return json(origin, 409, { error: "Owner setup could not be completed. Contact support for a safe review." });
  }

  return json(origin, 200, { ok: true, message: "Production owner access is enabled. Keep authenticator verification enabled." });
});
