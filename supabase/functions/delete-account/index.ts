import { createR2DeletionGate } from "../_shared/r2-deletion-gate.mjs";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { completeAccountDeletion } from "../_shared/account-deletion.ts";
import { hasRecentInteractiveSignIn } from "../_shared/recent-sign-in.ts";
import {
  getSitePublishingCorsHeaders,
  isAllowedSitePublishingOrigin,
} from "../_shared/site-publishing-cors.js";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const cleanupR2 = createR2DeletionGate({
  supabaseUrl,
  endpoint: Deno.env.get("R2_CLEANUP_ENDPOINT"),
  token: Deno.env.get("R2_CLEANUP_TOKEN"),
});
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function response(origin: string, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...getSitePublishingCorsHeaders(origin),
    },
  });
}

function fail(message: string): never {
  throw new Error(message);
}

async function must<T>(promise: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const result = await promise;
  if (result.error) fail(result.error.message);
  return result.data;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return response(origin, 200, { ok: true });
  if (req.method !== "POST") return response(origin, 405, { error: "Use POST for account deletion." });
  if (origin && !isAllowedSitePublishingOrigin(origin)) {
    return response(origin, 403, { error: "This website origin is not allowed." });
  }

  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return response(origin, 401, { error: "Please sign in again before deleting your account." });

  try {
    const { data: userResult, error: userError } = await admin.auth.getUser(token);
    if (userError || !userResult.user) return response(origin, 401, { error: "Your session is invalid or expired. Please sign in again." });
    const user = userResult.user;
    // The exact token has already been authenticated by Auth getUser(token).
    if (!hasRecentInteractiveSignIn(token, user.id)) {
      return response(origin, 401, { error: "For security, sign in again before deleting your account.", code: "fresh_sign_in_required" });
    }

    const bodyBytes = await readBodyLimited(req, 4_096);
    if (!bodyBytes) return response(origin, 413, { error: "Request is too large." });
    let body: { confirmation?: unknown; email?: unknown };
    try {
      const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
      body = parsed;
    } catch {
      return response(origin, 400, { error: "Invalid request." });
    }
    if (body.confirmation !== "DELETE" || !user.email || typeof body.email !== "string" ||
      body.email.trim().toLowerCase() !== (user.email ?? "").trim().toLowerCase()) {
      return response(origin, 400, { error: "Confirm the deletion and enter the email address for this account." });
    }

    const profile = await must(admin.from("profiles").select("platform_role").eq("id", user.id).maybeSingle());
    if (profile?.platform_role === "owner") {
      return response(origin, 403, { error: "The platform owner account cannot be deleted from self-service settings. Use the protected owner account-management process." });
    }

    await completeAccountDeletion(admin, user.id, cleanupR2);
    return response(origin, 200, { deleted: true, message: "Your account and linked organiser data have been deleted." });
  } catch (error) {
    if (error instanceof Error && error.message === "site_publishing_payment_pending") {
      return response(origin, 409, {
        error: "A Site Studio payment needs resolution before account deletion. Open Billing to check the existing payment or contact support. No account cleanup was started. Do not make another payment just to delete your account.",
        code: "site_publishing_payment_pending",
      });
    }
    console.error("delete-account failed", error);
    return response(origin, 500, { error: "We could not complete account deletion. Your account may still exist; refresh and retry. If the problem persists, contact support." });
  }
});
