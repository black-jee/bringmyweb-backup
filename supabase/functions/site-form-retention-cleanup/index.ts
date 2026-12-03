import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const BATCH_LIMIT = 500;

function constantTimeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index++) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed." });
  }

  // This worker is server-to-server only; never expose it to browser origins.
  if (req.headers.has("origin")) {
    return json(403, { error: "Browser-origin requests are not allowed." });
  }

  const expectedToken = Deno.env.get("SITE_FORM_RETENTION_CLEANUP_TOKEN") ?? "";
  const suppliedToken = req.headers.get("x-site-form-retention-cleanup-token") ?? "";
  if (expectedToken.length < 32) {
    console.error("site_form_retention_cleanup_secret_missing_or_weak");
    return json(503, { error: "Worker configuration is incomplete." });
  }
  if (!constantTimeEqual(suppliedToken, expectedToken)) {
    return json(401, { error: "Unauthorized." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("site_form_retention_cleanup_supabase_configuration_missing");
    return json(503, { error: "Worker configuration is incomplete." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data, error } = await admin.rpc("purge_expired_site_form_submissions", {
      p_now: null,
      p_limit: BATCH_LIMIT,
    });
    if (error || !Number.isInteger(data) || data < 0 || data > BATCH_LIMIT) {
      console.error("site_form_retention_cleanup_rpc_failed");
      return json(503, { error: "Retention cleanup could not be confirmed." });
    }

    return json(200, {
      ok: true,
      deleted_count: data,
      batch_limit: BATCH_LIMIT,
    });
  } catch {
    console.error("site_form_retention_cleanup_worker_failed");
    return json(500, { error: "Retention cleanup failed." });
  }
});
