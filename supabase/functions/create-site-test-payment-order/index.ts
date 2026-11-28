import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { buildRazorpayOrderPayload, getPublishingPlan } from "../_shared/site-publishing-plans.js";
import { requestRazorpayApi } from "../_shared/razorpay-provider-core.js";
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

Deno.serve(async (req: Request) => {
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

  // Test-only lane: independent of live billing approval flags and public entitlement release.
  if (Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED") !== "true") {
    return reply(origin, 503, { error: "test_payment_lane_not_enabled" });
  }

  if (Deno.env.get("RAZORPAY_MODE") !== "test") {
    return reply(origin, 503, { error: "razorpay_test_mode_required" });
  }

  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!token) return reply(origin, 401, { error: "authentication_required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !keyId || !keySecret) {
    return reply(origin, 503, { error: "test_payment_checkout_not_configured" });
  }

  if (!/^rzp_test_[A-Za-z0-9]+$/.test(keyId)) {
    return reply(origin, 503, { error: "razorpay_test_credentials_required" });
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
  const { data: orderRows, error: createError } = await userClient.rpc("create_site_test_payment_order", {
    p_project_id: projectId,
    p_plan_id: plan.id,
    p_client_request_id: clientRequestId,
  });
  const order = Array.isArray(orderRows) ? orderRows[0] : orderRows;
  if (createError || !order?.order_id || !order?.receipt || !order?.order_status) {
    // PostgREST preserves the PL/pgSQL exception message. Return only a small
    // allowlist so the browser can explain recoverable order states without
    // leaking database details or raw provider responses.
    const safeOrderErrors = new Set([
      "test_payment_lane_not_enabled",
      "test_payment_site_not_available",
      "test_payment_template_not_registered",
      "test_payment_site_has_billing_or_publication_history",
      "test_payment_order_plan_change_blocked",
      "test_payment_order_reconciliation_pending",
      "test_payment_paid_order_reconciliation_required",
      "account_unavailable",
    ]);
    const databaseMessage = typeof createError?.message === "string"
      ? createError.message.trim()
      : "";
    const code = safeOrderErrors.has(databaseMessage)
      ? databaseMessage
      : createError?.code === "42501"
        ? "site_not_available"
        : "test_payment_order_unavailable";
    const status = code === "account_unavailable"
      ? 403
      : code === "test_payment_site_not_available" ||
      code === "test_payment_template_not_registered" ||
      code === "site_not_available"
      ? 404
      : code === "test_payment_order_plan_change_blocked" ||
          code === "test_payment_order_reconciliation_pending" ||
          code === "test_payment_paid_order_reconciliation_required"
        ? 409
        : code === "test_payment_lane_not_enabled"
          ? 503
          : 503;
    return reply(origin, status, { error: code });
  }
  if (
    order.amount_minor !== plan.amountPaise ||
    order.currency !== plan.currency ||
    order.duration_days !== plan.durationDays
  ) return reply(origin, 503, { error: "test_payment_server_pricing_mismatch" });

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
    mode: "test",
  });

  // Replays for the same intent return the already-created provider order.
  // Ambiguous or currently claimed requests are never sent to Razorpay again.
  if (order.order_status === "created" && typeof order.provider_order_id === "string") {
    return checkoutResponse(order.provider_order_id);
  }
  if (order.order_status === "provider_unknown" || order.order_status === "requesting") {
    return reply(origin, 409, { error: "test_payment_order_reconciliation_pending" });
  }
  if (order.order_status !== "pending") {
    return reply(origin, 409, { error: "test_payment_order_not_retryable" });
  }

  const { data: claimed, error: claimError } = await admin.rpc("claim_site_test_payment_provider_request", {
    p_order_id: order.order_id,
  });
  if (claimError || claimed !== true) {
    return reply(origin, 409, { error: "test_payment_order_request_already_claimed" });
  }

  const failDefiniteOrder = async () => {
    await admin.rpc("fail_site_test_payment_order", { p_order_id: order.order_id });
  };
  const markAmbiguousOrder = async () => {
    await admin.rpc("mark_site_test_payment_order_provider_unknown", { p_order_id: order.order_id });
  };

  let providerOrder: Record<string, unknown>;
  try {
    const providerResponse = await requestRazorpayApi({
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
        await failDefiniteOrder();
        return reply(origin, 502, { error: "test_payment_order_creation_failed" });
      }
      await markAmbiguousOrder();
      return reply(origin, 503, { error: "test_payment_order_reconciliation_pending" });
    }
    const providerBody = providerResponse.body;
    if (!providerBody || typeof providerBody !== "object" || Array.isArray(providerBody)) {
      await markAmbiguousOrder();
      return reply(origin, 503, { error: "test_payment_order_reconciliation_pending" });
    }
    providerOrder = providerBody as Record<string, unknown>;
  } catch {
    await markAmbiguousOrder();
    return reply(origin, 503, { error: "test_payment_order_reconciliation_pending" });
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
    return reply(origin, 503, { error: "test_payment_order_reconciliation_pending" });
  }

  const { data: attached, error: attachError } = await admin.rpc("attach_site_test_payment_provider_order", {
    p_order_id: order.order_id,
    p_provider_order_id: providerOrder.id,
  });
  if (attachError || attached !== true) {
    await markAmbiguousOrder();
    return reply(origin, 503, { error: "test_payment_order_reconciliation_pending" });
  }

  return checkoutResponse(providerOrder.id);
});
