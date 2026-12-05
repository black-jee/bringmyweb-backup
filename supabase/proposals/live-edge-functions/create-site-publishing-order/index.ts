// PROPOSAL ONLY — not a deployed Edge Function. Database grants remain closed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../../../functions/_shared/request-body.ts";
import { buildRazorpayOrderPayload, getPublishingPlan } from "../../../functions/_shared/site-publishing-plans.js";
import { requestRazorpayApi } from "../../../functions/_shared/razorpay-provider-core.js";
import { getSitePublishingCorsHeaders, isAllowedSitePublishingOrigin } from "../../../functions/_shared/site-publishing-cors.js";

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
  if (createError || !order?.order_id || !order?.receipt || !order?.order_status) {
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
  if (order.order_status === "created" && typeof order.provider_order_id === "string") {
    return checkoutResponse(order.provider_order_id);
  }
  if (order.order_status === "provider_unknown" || order.order_status === "requesting") {
    return reply(origin, 409, { error: "payment_order_reconciliation_pending" });
  }
  if (order.order_status !== "pending") {
    return reply(origin, 409, { error: "payment_order_not_retryable" });
  }

  const { data: claimed, error: claimError } = await admin.rpc("claim_site_live_publishing_provider_request", {
    p_order_id: order.order_id,
  });
  if (claimError || claimed !== true) {
    return reply(origin, 409, { error: "payment_order_request_already_claimed" });
  }

  const failDefiniteOrder = async () => {
    const { data, error } = await admin.rpc("fail_site_live_publishing_order", { p_order_id: order.order_id });
    return !error && data === true;
  };
  const markAmbiguousOrder = async () => {
    await admin.rpc("mark_site_live_publishing_order_provider_unknown", { p_order_id: order.order_id });
  };

  let providerOrder: Record<string, unknown>;
  try {
    const providerResponse = await requestRazorpayApi({
      mode: "live",
      path: "orders",
      method: "POST",
      body: buildRazorpayOrderPayload(plan.id, order.receipt),
      keyId,
      keySecret,
    });
    if (!providerResponse.ok) {
      // A provider 4xx is a definite rejection; a 5xx may follow remote
      // acceptance and must remain ambiguous until reconciled.
      if (providerResponse.status >= 400 && providerResponse.status < 500) {
        const markedFailed = await failDefiniteOrder();
        if (!markedFailed) {
          // Do not tell the browser to discard its idempotency key unless the
          // database confirms the terminal failed state. A lost RPC response
          // must remain recoverable rather than strand an active order.
          return reply(origin, 503, { error: "payment_order_reconciliation_pending" });
        }
        return reply(origin, 409, { error: "payment_order_not_retryable" });
      }
      await markAmbiguousOrder();
      return reply(origin, 503, { error: "payment_order_reconciliation_pending" });
    }
    const providerBody = providerResponse.body;
    if (!providerBody || typeof providerBody !== "object" || Array.isArray(providerBody)) {
      await markAmbiguousOrder();
      return reply(origin, 503, { error: "payment_order_reconciliation_pending" });
    }
    providerOrder = providerBody as Record<string, unknown>;
  } catch {
    await markAmbiguousOrder();
    return reply(origin, 503, { error: "payment_order_reconciliation_pending" });
  }

  if (
    typeof providerOrder.id !== "string" ||
    !/^order_[A-Za-z0-9_-]{1,120}$/.test(providerOrder.id) ||
    providerOrder.status !== "created" ||
    providerOrder.amount !== plan.amountPaise ||
    providerOrder.currency !== plan.currency ||
    providerOrder.receipt !== order.receipt
  ) {
    await markAmbiguousOrder();
    return reply(origin, 503, { error: "payment_order_reconciliation_pending" });
  }

  const { data: attached, error: attachError } = await admin.rpc("attach_site_live_publishing_provider_order", {
    p_order_id: order.order_id,
    p_provider_order_id: providerOrder.id,
  });
  if (attachError || attached !== true) {
    await markAmbiguousOrder();
    return reply(origin, 503, { error: "payment_order_reconciliation_pending" });
  }

  return checkoutResponse(providerOrder.id);
}

if (import.meta.main) Deno.serve(handleRequest);
