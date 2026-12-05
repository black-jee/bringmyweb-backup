// PROPOSAL ONLY. Not deployed. Live RPC API grants remain closed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../../../functions/_shared/request-body.ts";
import { requestRazorpayApi } from "../../../functions/_shared/razorpay-provider-core.js";
import { getSitePublishingCorsHeaders, isAllowedSitePublishingOrigin } from "../../../functions/_shared/site-publishing-cors.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PLAN_DAYS: Record<string, number> = {
  publish_1_month: 30,
  publish_3_months: 90,
  publish_6_months: 180,
};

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

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!isAllowedSitePublishingOrigin(origin)) return reply(origin, 403, { error: "origin_not_allowed" });
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: getSitePublishingCorsHeaders(origin) });
  }
  if (req.method !== "POST") return reply(origin, 405, { error: "method_not_allowed" });

  if (Deno.env.get("DIMW_LIVE_CHECKOUT_ENABLED") !== "true" ||
      Deno.env.get("DIMW_BILLING_CHECKOUT_ENABLED") !== "true" ||
      Deno.env.get("DIMW_BILLING_TERMS_APPROVED") !== "true" ||
      Deno.env.get("DIMW_BILLING_TAX_APPROVED") !== "true" ||
      Deno.env.get("DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED") !== "true" ||
      Deno.env.get("DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED") !== "true" ||
      Deno.env.get("SUPABASE_URL") !== "https://gttcbcmwibafbvkebhhh.supabase.co" || Deno.env.get("RAZORPAY_MODE") !== "live") {
    return reply(origin, 503, { error: "live_payment_lane_not_enabled" });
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
    return reply(origin, 503, { error: "live_payment_checkout_not_configured" });
  }
  if (!/^rzp_live_[A-Za-z0-9]+$/.test(keyId)) return reply(origin, 503, { error: "razorpay_live_credentials_required" });

  let bytes: Uint8Array | null;
  try { bytes = await readBodyLimited(req, 2048); }
  catch { return reply(origin, 400, { error: "invalid_request_body" }); }
  if (!bytes) return reply(origin, 413, { error: "request_too_large" });

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new TypeError();
    body = parsed as Record<string, unknown>;
  } catch { return reply(origin, 400, { error: "invalid_request" }); }

  const projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
  const targetPlanId = typeof body.planId === "string" ? body.planId.trim() : "";
  const clientRequestId = typeof body.clientRequestId === "string" ? body.clientRequestId.trim() : "";
  if (!UUID.test(projectId) || !UUID.test(clientRequestId) || !PLAN_DAYS[targetPlanId]) {
    return reply(origin, 400, { error: "valid_upgrade_request_required" });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !userData?.user) return reply(origin, 401, { error: "invalid_or_expired_session" });

  // The RPC calculates and persists all monetary/source data. No browser
  // amount, discount, old-plan date, or template identifier is accepted.
  const { data: rows, error: reserveError } = await userClient.rpc("reserve_site_live_payment_upgrade_order", {
    p_project_id: projectId,
    p_target_plan_id: targetPlanId,
    p_client_request_id: clientRequestId,
  });
  const order = Array.isArray(rows) ? rows[0] : rows;
  if (reserveError || !order?.upgrade_order_id || !order?.receipt) {
    const message = typeof reserveError?.message === "string" ? reserveError.message : "";
    const safe = new Set([
      "live_payment_upgrade_reconciliation_required",
      "live_payment_upgrade_not_available",
      "live_payment_upgrade_source_not_eligible",
      "live_payment_upgrade_idempotency_conflict",
      "live_payment_upgrade_no_amount_due",
      "live_payment_upgrade_quote_unavailable",
      "account_unavailable",
      "live_payment_lane_not_enabled",
    ]);
    const error = safe.has(message) ? message : "live_payment_upgrade_order_unavailable";
    return reply(origin, error === "account_unavailable" ? 403 : error.includes("reconciliation") ? 409 : 409, { error });
  }

  if (order.order_status === "paid") {
    return reply(origin, 200, {
      status: "paid",
      orderRecordId: order.upgrade_order_id,
    });
  }

  if (order.order_status === "failed") {
    return reply(origin, 409, {
      error: "live_payment_upgrade_order_not_retryable",
      terminal: true,
    });
  }

  if (order.order_status === "provider_unknown") {
    return reply(origin, 202, {
      orderRecordId: order.upgrade_order_id,
      status: "provider_unknown",
      reconciliationRequired: true,
    });
  }

  if (order.order_status === "created" && typeof order.provider_order_id === "string") {
    return reply(origin, 200, {
      orderRecordId: order.upgrade_order_id,
      orderId: order.provider_order_id,
      amount: Number(order.amount_minor),
      currency: "INR",
      planId: order.target_plan_id,
      durationDays: order.duration_days,
      keyId,
      mode: "live",
      upgrade: true,
    });
  }
  if (order.order_status !== "reserved" || Number(order.amount_minor) <= 0 ||
      !Number.isSafeInteger(Number(order.amount_minor)) ||
      order.currency !== "INR" || order.target_plan_id !== targetPlanId ||
      order.duration_days !== PLAN_DAYS[targetPlanId]) {
    return reply(origin, 409, { error: "live_payment_upgrade_order_not_retryable" });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const payload = {
    amount: Number(order.amount_minor),
    currency: "INR",
    receipt: order.receipt,
    partial_payment: false,
    notes: {
      publishing_plan_id: targetPlanId,
      duration_days: String(order.duration_days),
      order_kind: "site_entitlement_upgrade",
      internal_upgrade_order_id: order.upgrade_order_id,
    },
  };

  let providerResponse;
  try {
    providerResponse = await requestRazorpayApi({
      mode: "live",
      path: "orders",
      method: "POST",
      body: payload,
      keyId,
      keySecret,
    });
  } catch {
    await admin.rpc("mark_site_live_payment_upgrade_provider_unknown", {
      p_upgrade_order_id: order.upgrade_order_id,
    });
    return reply(origin, 503, { error: "live_payment_upgrade_reconciliation_pending", orderRecordId: order.upgrade_order_id, reconciliationRequired: true });
  }

  if (!providerResponse.ok) {
    const definitiveRejection = providerResponse.status >= 400 &&
      providerResponse.status < 500 &&
      ![408, 409, 425, 429].includes(providerResponse.status);
    if (definitiveRejection) {
      const { data: failed, error: failError } = await admin.rpc(
        "fail_site_live_payment_upgrade_provider_rejected",
        { p_upgrade_order_id: order.upgrade_order_id },
      );
      if (!failError && failed === true) {
        return reply(origin, 409, { error: "live_payment_upgrade_order_not_retryable", terminal: true });
      }
    }
    // Ambiguous or unconfirmed provider outcomes must keep the reservation
    // locked. Never retire an order based only on a timeout or generic 4xx.
    await admin.rpc("mark_site_live_payment_upgrade_provider_unknown", {
      p_upgrade_order_id: order.upgrade_order_id,
    });
    return reply(origin, 503, {
      error: "live_payment_upgrade_reconciliation_pending",
      orderRecordId: order.upgrade_order_id,
      reconciliationRequired: true,
    });
  }

  const provider = providerResponse.body && typeof providerResponse.body === "object" &&
    !Array.isArray(providerResponse.body) ? providerResponse.body as Record<string, unknown> : null;
  if (!provider || typeof provider.id !== "string" ||
      !/^order_[A-Za-z0-9_-]{1,120}$/.test(provider.id) ||
      provider.status !== "created" ||
      provider.amount !== Number(order.amount_minor) ||
      provider.currency !== "INR" ||
      provider.receipt !== order.receipt) {
    await admin.rpc("mark_site_live_payment_upgrade_provider_unknown", {
      p_upgrade_order_id: order.upgrade_order_id,
    });
    return reply(origin, 503, { error: "live_payment_upgrade_reconciliation_pending", orderRecordId: order.upgrade_order_id, reconciliationRequired: true });
  }

  const { data: recorded, error: recordError } = await admin.rpc(
    "record_site_live_payment_upgrade_provider_order",
    {
      p_upgrade_order_id: order.upgrade_order_id,
      p_provider_order_id: provider.id,
      p_amount_minor: Number(order.amount_minor),
      p_currency: "INR",
    },
  );
  if (recordError || recorded !== true) {
    await admin.rpc("mark_site_live_payment_upgrade_provider_unknown", {
      p_upgrade_order_id: order.upgrade_order_id,
    });
    return reply(origin, 503, { error: "live_payment_upgrade_reconciliation_pending", orderRecordId: order.upgrade_order_id, reconciliationRequired: true });
  }

  return reply(origin, 200, {
    orderRecordId: order.upgrade_order_id,
    orderId: provider.id,
    amount: Number(order.amount_minor),
    currency: "INR",
    planId: targetPlanId,
    durationDays: order.duration_days,
    keyId,
    mode: "live",
    upgrade: true,
  });
});
