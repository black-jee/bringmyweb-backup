import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";

const PREVIEW_ORIGIN = "https://dimw-stack-preview-20261123-p0rm.onrender.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function makeReply(origin: string, status: number, body: Record<string, unknown>) {
  const allowed = !origin || origin === PREVIEW_ORIGIN;
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": allowed && origin ? origin : PREVIEW_ORIGIN,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (origin && origin !== PREVIEW_ORIGIN) {
    return makeReply(origin, 403, { error: "origin_not_allowed" });
  }
  if (req.method === "OPTIONS") return new Response("ok", {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": origin || PREVIEW_ORIGIN,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
  if (req.method !== "POST") return makeReply(origin, 405, { error: "method_not_allowed" });

  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!token) return makeReply(origin, 401, { error: "authentication_required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return makeReply(origin, 503, { error: "billing_preflight_unavailable" });
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await authClient.auth.getUser(token);
  const user = userData?.user;
  if (authError || !user) return makeReply(origin, 401, { error: "invalid_or_expired_session" });

  let bodyBytes: Uint8Array | null;
  try {
    bodyBytes = await readBodyLimited(req, 2_048);
  } catch {
    return makeReply(origin, 400, { error: "invalid_request_body" });
  }
  if (!bodyBytes) return makeReply(origin, 413, { error: "request_too_large" });
  let projectId = "";
  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid");
    projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
  } catch {
    return makeReply(origin, 400, { error: "invalid_request" });
  }
  if (!UUID.test(projectId)) return makeReply(origin, 400, { error: "valid_project_id_required" });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: active, error: activeError } = await admin.rpc("is_account_active_for_user", {
    p_user_id: user.id,
  });
  if (activeError) return makeReply(origin, 503, { error: "account_status_unavailable" });
  if (active !== true) return makeReply(origin, 403, { error: "account_unavailable" });

  const { data: project, error: projectError } = await admin
    .from("site_projects")
    .select("id, owner_user_id")
    .eq("id", projectId)
    .maybeSingle();
  if (projectError) return makeReply(origin, 503, { error: "site_ownership_unavailable" });
  if (!project || project.owner_user_id !== user.id) {
    return makeReply(origin, 404, { error: "site_not_found" });
  }

  const { data: billing, error: billingError } = await admin
    .from("site_billing_accounts")
    .select("billing_status, tax_treatment, razorpay_subscription_id, trial_ends_at")
    .eq("project_id", projectId)
    .eq("owner_user_id", user.id)
    .maybeSingle();
  if (billingError) return makeReply(origin, 503, { error: "billing_status_unavailable" });
  if (!billing) return makeReply(origin, 409, { error: "billing_record_not_ready" });

  const blockers: string[] = [];
  if (billing.billing_status === "legacy_review") blockers.push("legacy_site_review_required");
  else if (billing.billing_status === "active") blockers.push("subscription_already_active");
  else if (!["trialing", "authorization_required", "authorized"].includes(billing.billing_status)) {
    blockers.push("billing_status_not_eligible");
  }
  if (billing.razorpay_subscription_id) blockers.push("subscription_already_linked");
  if (!["inclusive", "exclusive"].includes(billing.tax_treatment)) blockers.push("tax_treatment_unconfirmed");

  const termsApproved = Deno.env.get("DIMW_BILLING_TERMS_APPROVED") === "true";
  const termsVersion = Deno.env.get("DIMW_BILLING_TERMS_VERSION") ?? "";
  const termsSha256 = Deno.env.get("DIMW_BILLING_TERMS_SHA256") ?? "";
  if (
    !termsApproved ||
    !termsVersion.trim() ||
    !/^[0-9a-f]{64}$/i.test(termsSha256)
  ) blockers.push("customer_terms_not_approved");

  // Environment flags and a supplied hash are configuration signals only.
  // They do not establish legal review, tax approval, or representative authority.
  blockers.push("customer_terms_document_review_not_verified");
  blockers.push("tax_approval_not_verified");
  blockers.push("adult_authorized_representative_verification_not_implemented");

  if (Deno.env.get("DIMW_BILLING_CHECKOUT_ENABLED") !== "true") blockers.push("checkout_disabled");
  if (
    Deno.env.get("RAZORPAY_MODE") !== "test" ||
    !Deno.env.get("RAZORPAY_KEY_ID") ||
    !Deno.env.get("RAZORPAY_KEY_SECRET") ||
    !Deno.env.get("RAZORPAY_PLAN_ID_TEST")
  ) blockers.push("test_gateway_not_configured");

  // This is a read-only gate check. It deliberately does not create a Razorpay
  // customer/subscription, store agreement acceptance, or initiate a payment.
  blockers.push("customer_agreement_recording_not_implemented");

  return makeReply(origin, 200, {
    ready: blockers.length === 0,
    canStartCheckout: false,
    billingStatus: billing.billing_status,
    trialEndsAt: billing.trial_ends_at,
    blockers,
    nextStep: "Complete the reviewed customer agreement and billing activation workflow before checkout is enabled.",
  });
});
