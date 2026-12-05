// PROPOSAL ONLY — not a deployed Edge Function. Database grants remain closed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { buildRazorpayOrderPayload, getPublishingPlan } from "../_shared/site-publishing-plans.js";
import { requestRazorpayApi } from "../_shared/razorpay-provider-core.js";
import { createClaimedBaseOrder } from "../_shared/claimed-base-order.ts";
import { getSitePublishingCorsHeaders, isAllowedSitePublishingOrigin } from "../_shared/site-publishing-cors.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function reply(origin: string, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...getSitePublishingCorsHeaders(origin),
    },
  });
}

function decodeJson(bytes: Uint8Array) {
  const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new TypeError("invalid_request");
  return parsed as Record<string, unknown>;
}

export async function handleRequest(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  if (!isAllowedSitePublishingOrigin(origin)) return reply(origin, 403, { error: "origin_not_allowed" });
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: {
        ...getSitePublishingCorsHeaders(origin),
      },
    });
  }
  if (req.method !== "POST") return reply(origin, 405, { error: "method_not_allowed" });

  // This endpoint is source-prepared but intentionally fail-closed. All five
  // server gates must be approved; flags alone do not prove adult merchant authority.
  if (
    Deno.env.get("DIMW_LIVE_CHECKOUT_ENABLED") !== "true" ||
    Deno.env.get("DIMW_BILLING_CHECKOUT_ENABLED") !== "true" ||
    Deno.env.get("DIMW_BILLING_TERMS_APPROVED") !== "true" ||
    Deno.env.get("DIMW_BILLING_TAX_APPROVED") !== "true" ||
    Deno.env.get("DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED") !== "true" ||
    Deno.env.get("DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED") !== "true"
  ) return reply(origin, 503, { error: "publishing_checkout_not_approved" });

  if (Deno.env.get("SUPABASE_URL") !== "https://gttcbcmwibafbvkebhhh.supabase.co" || Deno.env.get("RAZORPAY_MODE") !== "live") {
    return reply(origin, 503, { error: "razorpay_live_mode_required" });
  }

  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!token) return reply(origin, 401, { error: "authentication_required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const keyId = Deno.env.get("RAZORPAY_LIVE_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_LIVE_KEY_SECRET");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !keyId || !keySecret) {
    return reply(origin, 503, { error: "publishing_checkout_not_configured" });
  }

  if (!/^rzp_live_[A-Za-z0-9]+$/.test(keyId)) {
    return reply(origin, 503, { error: "razorpay_live_credentials_required" });
  }

  let bytes: Uint8Array | null;
  try {
    bytes = await readBodyLimited(req, 2_048);
  } catch {
    return reply(origin, 400, { error: "invalid_request_body" });
  }
  if (!bytes) return reply(origin, 413, { error: "request_too_large" });

  let projectId = "";
  let planId = "";
  let clientRequestId = "";
  try {
    const body = decodeJson(bytes);
    projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
    planId = typeof body.planId === "string" ? body.planId.trim() : "";
    clientRequestId = typeof body.clientRequestId === "string" ? body.clientRequestId.trim() : "";
  } catch {
    return reply(origin, 400, { error: "invalid_request" });
  }
  if (!UUID.test(projectId)) return reply(origin, 400, { error: "valid_project_id_required" });
  if (!UUID.test(clientRequestId)) return reply(origin, 400, { error: "valid_client_request_id_required" });
  const plan = getPublishingPlan(planId);
  if (!plan) return reply(origin, 400, { error: "supported_publishing_plan_required" });

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !userData?.user) return reply(origin, 401, { error: "invalid_or_expired_session" });

  // The database RPC independently checks ownership and derives price/duration.
  const { data: orderRows, error: createError } = await userClient.rpc("create_site_live_publishing_order", {
    p_project_id: projectId,
    p_plan_id: plan.id,
    p_client_request_id: clientRequestId,
  });
  const order = Array.isArray(orderRows) ? orderRows[0] : orderRows;
  if (createError || !order?.order_id || !UUID.test(order.order_id) || typeof order.receipt !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(order.receipt) || !order?.order_status) {
    const code = createError?.code === "42501" ? "site_not_available" : "publishing_order_unavailable";
    return reply(origin, createError?.code === "42501" ? 404 : 503, { error: code });
  }
  if (
    order.amount_minor !== plan.amountPaise ||
    order.currency !== plan.currency ||
    order.duration_days !== plan.durationDays
  ) return reply(origin, 503, { error: "server_pricing_mismatch" });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const checkoutResponse = (providerOrderId: string) => reply(origin, 200, {
    orderRecordId: order.order_id,
    orderId: providerOrderId,
    amount: plan.amountPaise,
    currency: plan.currency,
    planId: plan.id,
    keyId,
    mode: "live",
  });

  // Replays for the same intent return the already-created provider order.
  // Ambiguous or currently claimed requests are never sent to Razorpay again.
  if (order.order_status === "created" && typeof order.provider_order_id === "string" && /^order_[A-Za-z0-9_-]{1,120}$/.test(order.provider_order_id)) {
    return checkoutResponse(order.provider_order_id);
  }
  if (order.order_status === "provider_unknown" || order.order_status === "requesting" || order.order_status === "created") {
    return reply(origin, 409, { error: "payment_order_reconciliation_pending", orderRecordId: order.order_id, reconciliationRequired: true });
  }
  if (order.order_status !== "pending") {
    return reply(origin, 409, { error: "payment_order_not_retryable" });
  }

  const outcome = await createClaimedBaseOrder("live", admin, order, () => requestRazorpayApi({
    mode: "live",
    path: "orders",
    method: "POST",
    body: buildRazorpayOrderPayload(plan.id, order.receipt),
    keyId,
    keySecret,
  }));
  if (outcome.status !== 200) return reply(origin, outcome.status, outcome.body);
  return checkoutResponse(outcome.providerId);
}

if (import.meta.main) Deno.serve(handleRequest);

