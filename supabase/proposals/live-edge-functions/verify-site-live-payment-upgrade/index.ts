// PROPOSAL ONLY. Not deployed. Live RPC API grants remain closed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../../../functions/_shared/request-body.ts";
import { razorpayPaymentEvidenceHash, verifyRazorpayCheckoutSignature } from "../../../functions/_shared/razorpay-webhook-core.js";
import { requestRazorpayApi } from "../../../functions/_shared/razorpay-provider-core.js";
import { getSitePublishingCorsHeaders, isAllowedSitePublishingOrigin } from "../../../functions/_shared/site-publishing-cors.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PAYMENT_ID = /^pay_[A-Za-z0-9_-]{1,120}$/;
const SIGNATURE = /^[a-f0-9]{64}$/i;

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
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: getSitePublishingCorsHeaders(origin) });
  if (req.method !== "POST") return reply(origin, 405, { error: "method_not_allowed" });

  if ( Deno.env.get("SUPABASE_URL") !== "https://gttcbcmwibafbvkebhhh.supabase.co" || Deno.env.get("RAZORPAY_MODE") !== "live") {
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
    return reply(origin, 503, { error: "live_payment_verification_not_configured" });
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

  const orderRecordId = typeof body.orderRecordId === "string" ? body.orderRecordId.trim() : "";
  const paymentId = typeof body.paymentId === "string" ? body.paymentId.trim() : "";
  const signature = typeof body.signature === "string" ? body.signature.trim() : "";
  if (!UUID.test(orderRecordId)) return reply(origin, 400, { error: "valid_upgrade_order_reference_required" });
  if (!PAYMENT_ID.test(paymentId) || !SIGNATURE.test(signature)) return reply(origin, 400, { error: "valid_payment_callback_required" });

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !userData?.user) return reply(origin, 401, { error: "invalid_or_expired_session" });

  const { data: rows, error: contextError } = await userClient.rpc(
    "get_site_live_payment_upgrade_checkout_context",
    { p_upgrade_order_id: orderRecordId },
  );
  const context = Array.isArray(rows) ? rows[0] : rows;
  if (contextError || !context || typeof context.provider_order_id !== "string") {
    return reply(origin, 404, { error: "live_payment_upgrade_order_not_available" });
  }
  if (!/^order_[A-Za-z0-9_-]{1,120}$/.test(context.provider_order_id) ||
      !Number.isSafeInteger(Number(context.amount_minor)) || Number(context.amount_minor) <= 0 ||
      context.currency !== "INR" || !["created", "paid"].includes(context.order_status)) {
    return reply(origin, 409, { error: "live_payment_upgrade_order_not_verifiable" });
  }

  if (!await verifyRazorpayCheckoutSignature(context.provider_order_id, paymentId, signature, keySecret)) {
    return reply(origin, 401, { error: "invalid_payment_signature" });
  }

  let payment: Record<string, unknown>;
  try {
    const response = await requestRazorpayApi({
      mode: "live",
      path: `payments/${paymentId}`,
      method: "GET",
      body: undefined,
      keyId,
      keySecret,
    });
    if (response.status === 404) return reply(origin, 409, { error: "live_payment_not_found" });
    if (!response.ok) return reply(origin, 503, { error: "live_payment_verification_temporarily_unavailable" });
    if (!response.body || typeof response.body !== "object" || Array.isArray(response.body)) {
      return reply(origin, 503, { error: "live_payment_verification_temporarily_unavailable" });
    }
    payment = response.body as Record<string, unknown>;
  } catch {
    return reply(origin, 503, { error: "live_payment_verification_temporarily_unavailable" });
  }

  if (payment.id !== paymentId || payment.order_id !== context.provider_order_id ||
      payment.amount !== Number(context.amount_minor) || payment.currency !== context.currency) {
    return reply(origin, 409, { error: "live_payment_amount_or_currency_mismatch" });
  }
  if (payment.status === "failed") return reply(origin, 409, { error: "live_payment_not_captured" });
  if (payment.status !== "captured" || payment.captured !== true) {
    return reply(origin, 202, { ok: false, status: "payment_pending_capture" });
  }

  const createdAt = payment.created_at;
  if (!Number.isSafeInteger(createdAt) || Number(createdAt) <= 0) {
    return reply(origin, 503, { error: "live_payment_provider_evidence_incomplete" });
  }
  const eventDate = new Date(Number(createdAt) * 1000);
  if (!Number.isFinite(eventDate.getTime())) return reply(origin, 503, { error: "live_payment_provider_evidence_incomplete" });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const hash = await razorpayPaymentEvidenceHash(payment);
  const { data: evidenceRows, error: evidenceError } = await admin.rpc(
    "record_site_live_payment_upgrade_evidence",
    {
      p_upgrade_order_id: orderRecordId,
      p_event_id: `c_${paymentId}`,
      p_provider_order_id: context.provider_order_id,
      p_provider_payment_id: paymentId,
      p_amount_minor: Number(context.amount_minor),
      p_currency: context.currency,
      p_event_created_at: eventDate.toISOString(),
      p_payload_sha256: hash,
      p_verification_source: "checkout_api",
    },
  );
  const evidence = Array.isArray(evidenceRows) ? evidenceRows[0] : evidenceRows;
  if (evidenceError || !evidence || evidence.recorded !== true) {
    console.error("razorpay_upgrade_payment_evidence_failed", {
      code: typeof evidenceError?.code === "string" ? evidenceError.code.slice(0, 16) : "unknown",
    });
    return reply(origin, 503, { error: "live_payment_upgrade_evidence_unavailable" });
  }

  // Consume the separately committed provider evidence through the
  // service-role-only transaction. If this fails, evidence remains durable
  // and the customer can safely retry without another charge.
  const { data: fulfillmentRows, error: fulfillmentError } = await admin.rpc(
    "fulfill_site_live_payment_upgrade_evidence",
    { p_event_id: `c_${paymentId}` },
  );
  const fulfillment = Array.isArray(fulfillmentRows) ? fulfillmentRows[0] : fulfillmentRows;
  if (fulfillmentError || !fulfillment || typeof fulfillment.applied !== "boolean") {
    console.error("razorpay_upgrade_payment_fulfillment_failed", {
      code: typeof fulfillmentError?.code === "string" ? fulfillmentError.code.slice(0, 16) : "unknown",
    });
    return reply(origin, 202, {
      ok: true,
      evidenceRecorded: true,
      payment: "captured_upgrade_fulfillment_pending",
      retryable: true,
    });
  }

  return reply(origin, 200, {
    ok: true,
    evidenceRecorded: true,
    payment: "captured",
    entitlement: "active",
    planId: fulfillment.target_plan_id,
    billingPeriodStart: fulfillment.billing_period_start,
    billingPeriodEnd: fulfillment.billing_period_end,
    alreadyApplied: fulfillment.applied === false,
  });
});
