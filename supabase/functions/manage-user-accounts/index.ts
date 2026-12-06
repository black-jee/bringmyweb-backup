import { createR2DeletionGate } from "../_shared/r2-deletion-gate.mjs";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { completeAccountDeletion, resumeAccountDeletion } from "../_shared/account-deletion.ts";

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
const allowedOrigins = ["https://company-001.vercel.app"];

function response(origin: string, status: number, body: Record<string, unknown>) {
  const allowed = !origin || allowedOrigins.includes(origin);
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": allowed ? (origin || allowedOrigins[0]) : allowedOrigins[0],
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}
function fail(message: string): never { throw new Error(message); }
async function must<T>(promise: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const result = await promise;
  if (result.error) fail(result.error.message);
  return result.data;
}

function hasRecentAuthentication(token: string): boolean {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return false;
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
    if (!Number.isSafeInteger(payload.auth_time)) return false;
    const now = Math.floor(Date.now() / 1000);
    return payload.auth_time <= now + 60 && now - payload.auth_time <= 10 * 60;
  } catch {
    return false;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return response(origin, 200, { ok: true });
  if (req.method !== "POST") return response(origin, 405, { error: "Use POST for account management." });
  if (origin && !allowedOrigins.includes(origin)) {
    return response(origin, 403, { error: "This website origin is not allowed." });
  }

  const token = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return response(origin, 401, { error: "Sign in with King Login to manage accounts." });

  try {
    const { data: authResult, error: authError } = await admin.auth.getUser(token);
    if (authError || !authResult.user) return response(origin, 401, { error: "Your session is invalid or expired. Sign in again." });
    const actor = authResult.user;
    const { data: actorActive, error: actorStatusError } = await admin.rpc(
      "is_account_active_for_user",
      { p_user_id: actor.id },
    );
    if (actorStatusError) fail("Could not verify account access.");
    if (actorActive !== true) {
      return response(origin, 403, { error: "This account is suspended or unavailable." });
    }
    const actorProfile = await must(admin.from("profiles").select("platform_role").eq("id", actor.id).maybeSingle());
    if (actorProfile?.platform_role !== "owner") {
      return response(origin, 403, { error: "Only the verified platform owner can manage user accounts." });
    }

    const bodyBytes = await readBodyLimited(req, 4_096);
    if (!bodyBytes) return response(origin, 413, { error: "Request is too large." });
    let body: { action?: unknown; userId?: unknown; email?: unknown; confirmation?: unknown };
    try {
      const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
      body = parsed;
    } catch {
      return response(origin, 400, { error: "Invalid request." });
    }
    const action = body.action;

    if (action === "pending-deletions") {
      if (!hasRecentAuthentication(token)) {
        return response(origin, 401, { error: "Sign in again before reviewing pending deletion recovery." });
      }
      const { data, error } = await admin.rpc(
        "list_pending_account_deletion_recovery_jobs",
        { p_limit: 100 },
      );
      if (error) fail("Could not load pending account-deletion recovery jobs.");
      return response(origin, 200, { jobs: data ?? [] });
    }

    if (action === "resume-deletion") {
      if (!hasRecentAuthentication(token)) {
        return response(origin, 401, { error: "Sign in again before resuming account-deletion recovery." });
      }
      if (typeof body.userId !== "string" || !UUID.test(body.userId) || body.confirmation !== "RESUME") {
        return response(origin, 400, { error: "Choose a valid pending deletion and type RESUME to confirm recovery." });
      }
      if (body.userId === actor.id) {
        return response(origin, 400, { error: "The platform owner account cannot be resumed through deletion recovery." });
      }
      await resumeAccountDeletion(admin, body.userId, cleanupR2);
      return response(origin, 200, {
        ok: true,
        resumed: true,
        userId: body.userId,
        message: "Stored Storage manifests were cleaned and the completed deletion barrier was cleared.",
      });
    }

    if (action === "list") {
      const users: any[] = [];
      for (let page = 1; page <= 10; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
        if (error) fail(error.message);
        users.push(...data.users);
        if (data.users.length < 100) break;
      }
      const ids = users.map((item) => item.id);
      const profiles = ids.length
        ? await must(admin.from("profiles").select("id,display_name,platform_role").in("id", ids))
        : [];
      const organizers = ids.length
        ? await must(admin.from("organizers").select("id,owner_user_id,display_name,status").in("owner_user_id", ids))
        : [];
      const profileById = new Map((profiles ?? []).map((p: { id: string }) => [p.id, p]));
      const organizersByOwner = new Map<string, { display_name: string; status: string }[]>();
      for (const item of (organizers ?? []) as { owner_user_id: string; display_name: string; status: string }[]) {
        const list = organizersByOwner.get(item.owner_user_id) ?? [];
        list.push({ display_name: item.display_name, status: item.status });
        organizersByOwner.set(item.owner_user_id, list);
      }
      const now = Date.now();
      return response(origin, 200, {
        users: users.map((item: any) => {
          const profile = profileById.get(item.id) as { display_name?: string; platform_role?: string } | undefined;
          const bannedUntil = item.banned_until ?? null;
          const suspended = Boolean(item.app_metadata?.account_suspended) ||
            Boolean(bannedUntil && new Date(bannedUntil).getTime() > now);
          return {
            id: item.id,
            email: item.email ?? "",
            displayName: profile?.display_name || item.user_metadata?.display_name || item.email?.split("@")[0] || "User",
            role: profile?.platform_role || "user",
            createdAt: item.created_at,
            lastSignInAt: item.last_sign_in_at ?? null,
            suspended,
            bannedUntil,
            workspaces: organizersByOwner.get(item.id) ?? [],
          };
        }).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))),
      });
    }

    if (!["suspend", "restore", "delete"].includes(String(action)) ||
      typeof body.userId !== "string" || !body.userId) {
      return response(origin, 400, { error: "Choose a valid account and action." });
    }
    const targetId = body.userId;
    if (targetId === actor.id) return response(origin, 400, { error: "You cannot suspend or delete your own King Login account." });
    const targetProfile = await must(admin.from("profiles").select("platform_role").eq("id", targetId).maybeSingle());
    if (targetProfile?.platform_role === "owner") {
      return response(origin, 403, { error: "Owner accounts are protected and cannot be suspended or deleted here." });
    }
    const { data: targetResult, error: targetError } = await admin.auth.admin.getUserById(targetId);
    if (targetError || !targetResult.user) return response(origin, 404, { error: "That account no longer exists. Refresh the list." });
    const target = targetResult.user;
    if (typeof body.email !== "string" ||
      body.email.trim().toLowerCase() !== (target.email ?? "").trim().toLowerCase()) {
      return response(origin, 400, { error: "Enter the account's exact email address to confirm this action." });
    }

    if (action === "suspend") {
      const metadata = { ...(target.app_metadata ?? {}), account_suspended: true };
      const { error } = await admin.auth.admin.updateUserById(targetId, {
        ban_duration: "876000h",
        app_metadata: metadata,
      });
      if (error) fail(error.message);
      return response(origin, 200, { ok: true, message: "Account suspended. Sign-in is blocked until you restore it." });
    }

    if (action === "restore") {
      const metadata = { ...(target.app_metadata ?? {}) };
      delete metadata.account_suspended;
      const { error } = await admin.auth.admin.updateUserById(targetId, {
        ban_duration: "none",
        app_metadata: metadata,
      });
      if (error) fail(error.message);
      return response(origin, 200, { ok: true, message: "Account restored. The user can sign in again." });
    }

    if (body.confirmation !== "DELETE") {
      return response(origin, 400, { error: "Type DELETE to confirm permanent account removal." });
    }

    await completeAccountDeletion(admin, targetId, cleanupR2);
    return response(origin, 200, { ok: true, deleted: true, message: "Account and linked organiser data permanently deleted." });
  } catch (error) {
    if (error instanceof Error && error.message === "site_publishing_payment_pending") {
      return response(origin, 409, { error: "This account has an unresolved Site Studio payment. Reconcile the existing payment before attempting deletion. No account cleanup was started.", code: "site_publishing_payment_pending" });
    }
    console.error("manage-user-accounts failed", error);
    return response(origin, 500, { error: "Account management failed. Refresh the account list and check the result before retrying." });
  }
});
