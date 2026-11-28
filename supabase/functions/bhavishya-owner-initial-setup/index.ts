import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const OWNER_EMAIL = "bhavishyanamdeo23@gmail.com";
const INTERNAL_EMAIL = "bhavishya@auth.bhavishyacodz.invalid";
const ALLOWED_ORIGINS = new Set([
  "https://bringmyweb-unified-platform-preview.onrender.com",
]);

function response(origin: string, status: number, body: Record<string, unknown>) {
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
  if (!ALLOWED_ORIGINS.has(origin)) {
    return response("", 403, { error: "Origin not allowed." });
  }
  if (req.method === "OPTIONS") return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "600",
      "Vary": "Origin",
    },
  });
  if (req.method !== "POST") return response(origin, 405, { error: "Method not allowed." });

  const authorization = req.headers.get("authorization") ?? "";
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return response(origin, 401, { error: "A signed-in owner session is required." });

  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 4096) return response(origin, 413, { error: "Request too large." });
    body = JSON.parse(raw);
  } catch {
    return response(origin, 400, { error: "Invalid request." });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return response(origin, 400, { error: "Invalid request." });
  }
  const password = (body as Record<string, unknown>).password;
  if (Object.keys(body as object).some((key) => key !== "password")
      || typeof password !== "string" || password.length < 12 || password.length > 128) {
    return response(origin, 400, { error: "Choose a password with at least 12 characters." });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return response(origin, 503, { error: "Secure setup is unavailable." });

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await admin.auth.getUser(tokenMatch[1]);
  const user = authData?.user;
  if (authError || !user) return response(origin, 401, { error: "Your owner session is no longer valid." });
  if (user.email?.trim().toLowerCase() !== OWNER_EMAIL
      || !user.identities?.some((identity) => identity.provider === "google")) {
    return response(origin, 403, { error: "This session is not eligible for first-time owner setup." });
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("platform_role")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || profile?.platform_role !== "owner") {
    return response(origin, 403, { error: "Owner authorization could not be verified." });
  }

  const { data: existing, error: existingError } = await admin.auth.admin.getUserById(user.id);
  if (existingError || !existing.user || existing.user.email?.toLowerCase() !== OWNER_EMAIL) {
    return response(origin, 409, { error: "Owner setup has already been completed or needs administrator review." });
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(user.id, {
    email: INTERNAL_EMAIL,
    email_confirm: true,
    password,
  });
  if (updateError) {
    console.error("bhavishya_owner_initial_setup_failed");
    return response(origin, 503, { error: "The initial password could not be saved. No ownership records were changed." });
  }

  return response(origin, 200, { ok: true, signInUsername: "bhavishya" });
});
