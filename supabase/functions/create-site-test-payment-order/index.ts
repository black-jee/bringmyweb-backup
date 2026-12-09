import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { buildRazorpayOrderPayload, getPublishingPlan } from "../_shared/site-publishing-plans.js";
import { requestRazorpayApi } from "../_shared/razorpay-provider-core.js";
import { createClaimedBaseOrder } from "../_shared/claimed-base-order.ts";
import { runCommercialTestCheckout } from "../_shared/commercial-test-checkout.js";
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
  let commercialRequest: Record<string, unknown> | null = null;
  try {
    const body = decodeJson(bytes);
    // Do not fall back to legacy pricing for a malformed commercial request.
    if (Object.hasOwn(body, "quoteId") || Object.hasOwn(body, "reservationId")) {
      commercialRequest = body;
    } else {
      projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
      planId = typeof body.planId === "string" ? body.planId.trim() : "";
      clientRequestId = typeof body.clientRequestId === "string" ? body.clientRequestId.trim() : "";
    }
  } catch {
    return reply(origin, 400, { error: "invalid_request" });
  }
  if (!commercialRequest && !UUID.test(projectId)) return reply(origin, 400, { error: "valid_project_id_required" });
  if (!commercialRequest && !UUID.test(clientRequestId)) return reply(origin, 400, { error: "valid_client_request_id_required" });
  const plan = getPublishingPlan(planId);
  if (!commercialRequest && !plan) return reply(origin, 400, { error: "supported_publishing_plan_required" });

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !userData?.user) return reply(origin, 401, { error: "invalid_or_expired_session" });

  if (commercialRequest) {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const outcome = await runCommercialTestCheckout({
      request: commercialRequest,
      config: {
        url: supabaseUrl,
        flag: Deno.env.get("BMW_COMMERCIAL_TEST_CHECKOUT_ENABLED"),
        lane: Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED"),
        mode: Deno.env.get("RAZORPAY_MODE"),
        keyId,
      },
      userClient,
      admin,
      post: (payload: Record<string, unknown>) => requestRazorpayApi({
        mode: "test", path: "orders", method: "POST", body: payload, keyId, keySecret,
      }),
    });
    return reply(origin, outcome.status, outcome.body);
  }
  if (!plan) return reply(origin, 400, { error: "supported_publishing_plan_required" });

  // The database RPC independently checks ownership and derives price/duration.
  const { data: orderRows, error: createError } = await userClient.rpc("create_site_test_payment_order", {
    p_project_id: projectId,
    p_plan_id: plan.id,
    p_client_request_id: clientRequestId,
  });
  const order = Array.isArray(orderRows) ? orderRows[0] : orderRows;
  if (createError || !order?.order_id || !UUID.test(order.order_id) || typeof order.receipt !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(order.receipt) || !order?.order_status) {
    // PostgREST preserves the PL/pgSQL exception message. Return only a small
    // allowlist so the browser can explain recoverable order states without
    // leaking database details or raw provider responses.
    const safeOrderErrors = new Set([
      "test_payment_lane_not_enabled",
      "test_payment_site_not_available",
      "test_payment_template_not_registered",
      "test_payment_site_has_billing_or_publication_history",
      "test_payment_site_has_unreconciled_billing_history",
      "test_payment_upgrade_reconciliation_required",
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
          code === "test_payment_paid_order_reconciliation_required" ||
          code === "test_payment_site_has_unreconciled_billing_history" ||
          code === "test_payment_upgrade_reconciliation_required"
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
  if (order.order_status === "created" && typeof order.provider_order_id === "string" && /^order_[A-Za-z0-9_-]{1,120}$/.test(order.provider_order_id)) {
    return checkoutResponse(order.provider_order_id);
  }
  if (order.order_status === "provider_unknown" || order.order_status === "requesting" || order.order_status === "created") {
    return reply(origin, 409, { error: "test_payment_order_reconciliation_pending", orderRecordId: order.order_id, reconciliationRequired: true });
  }
  if (order.order_status !== "pending") {
    return reply(origin, 409, { error: "test_payment_order_not_retryable" });
  }

  const outcome = await createClaimedBaseOrder("test", admin, order, () => requestRazorpayApi({
    mode: "test",
    path: "orders",
    method: "POST",
    body: buildRazorpayOrderPayload(plan.id, order.receipt),
    keyId,
    keySecret,
  }));
  if (outcome.status !== 200) return reply(origin, outcome.status, outcome.body);
  return checkoutResponse(outcome.providerId);
});
