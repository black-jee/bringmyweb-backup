// PROPOSAL ONLY. Not deployed. Live RPC API grants remain closed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { getLiveReconciliationJSON } from "../_shared/live-reconciliation-transport.mjs";
import { razorpayPaymentEvidenceHash } from "../_shared/razorpay-webhook-core.js";
import { getSitePublishingCorsHeaders, isAllowedSitePublishingOrigin } from "../_shared/site-publishing-cors.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function reply(origin: string, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...getSitePublishingCorsHeaders(origin) },
  });
}
function record(value: unknown): value is Record<string, any> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
async function providerGet(path: string, keyId: string, keySecret: string) {
  return await getLiveReconciliationJSON({url:"https://api.razorpay.com/v1/"+path,keyId,keySecret}) as Record<string, any>;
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

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const keyId = Deno.env.get("RAZORPAY_LIVE_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_LIVE_KEY_SECRET");
  if (!url || !anonKey || !serviceKey || !keyId || !keySecret ||
      !/^rzp_live_[A-Za-z0-9]+$/.test(keyId)) {
    return reply(origin, 503, { error: "upgrade_reconciliation_not_configured" });
  }

  let bytes: Uint8Array | null;
  try { bytes = await readBodyLimited(req, 2048); }
  catch { return reply(origin, 400, { error: "invalid_request_body" }); }
  if (!bytes) return reply(origin, 413, { error: "request_too_large" });
  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!record(parsed)) throw new TypeError();
    body = parsed;
  } catch { return reply(origin, 400, { error: "invalid_request" }); }
  const orderId = typeof body.orderRecordId === "string" ? body.orderRecordId.trim() : "";
  if (!UUID.test(orderId)) return reply(origin, 400, { error: "valid_upgrade_order_reference_required" });

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !userData?.user) return reply(origin, 401, { error: "invalid_or_expired_session" });

  const { data: contextRows, error: contextError } = await userClient.rpc(
    "get_site_live_payment_upgrade_reconciliation_context",
    { p_upgrade_order_id: orderId },
  );
  const context = Array.isArray(contextRows) ? contextRows[0] : contextRows;
  if (contextError || !context?.receipt || !Number.isSafeInteger(Number(context.amount_minor))) {
    return reply(origin, 404, { error: "upgrade_order_not_reconcilable" });
  }

  if (context.order_status === "paid") {
    return reply(origin, 200, {
      ok: true,
      reconciled: true,
      payment: "captured",
      entitlement: "applied",
      alreadyApplied: true,
    });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    let providerOrder: Record<string, any>;
    if (typeof context.provider_order_id === "string" && context.provider_order_id) {
      providerOrder = await providerGet(`orders/${encodeURIComponent(context.provider_order_id)}`, keyId, keySecret);
    } else {
      // Razorpay supports exact receipt filtering. Avoid searching only the
      // newest 100 account orders, which could leave an older timed-out order
      // permanently undiscoverable after the account becomes active.
      const query = new URLSearchParams({ count: "100", receipt: context.receipt });
      const collection = await providerGet(`orders?${query.toString()}`, keyId, keySecret);
      if (!Array.isArray(collection.items)) throw new Error("provider_order_collection_invalid");
      const matches = collection.items.filter((item: unknown) => record(item) && item.receipt === context.receipt);
      if (matches.length !== 1) {
        return reply(origin, matches.length === 0 ? 202 : 409, {
          ok: true, status: matches.length === 0 ? "provider_order_not_found_yet" : "manual_review_required",
        });
      }
      providerOrder = matches[0];
    }

    if (typeof providerOrder.id !== "string" ||
        !/^order_[A-Za-z0-9_-]{1,120}$/.test(providerOrder.id) ||
        (context.provider_order_id && providerOrder.id !== context.provider_order_id) ||
        providerOrder.receipt !== context.receipt ||
        providerOrder.amount !== Number(context.amount_minor) ||
        providerOrder.currency !== "INR" ||
        !["created", "attempted", "paid"].includes(providerOrder.status) ||
        !Number.isSafeInteger(providerOrder.amount_paid) ||
        providerOrder.amount_paid < 0 || providerOrder.amount_paid > providerOrder.amount ||
        (providerOrder.status === "paid" && providerOrder.amount_paid !== providerOrder.amount)) {
      return reply(origin, 409, { error: "provider_order_requires_manual_review" });
    }

    const { data: attached, error: attachError } = await admin.rpc(
      "reconcile_site_live_payment_upgrade_provider_order",
      {
        p_upgrade_order_id: orderId,
        p_provider_order_id: providerOrder.id,
        p_receipt: context.receipt,
        p_amount_minor: Number(context.amount_minor),
        p_currency: "INR",
      },
    );
    if (attachError || attached !== true) return reply(origin, 503, { error: "provider_order_attach_pending" });

    if (providerOrder.status !== "paid" || providerOrder.amount_paid !== providerOrder.amount) {
      return reply(origin, 202, {
        ok: true,
        reconciled: true,
        payment: providerOrder.status === "created" && providerOrder.amount_paid === 0
          ? "not_paid_yet" : "awaiting_payment_resolution",
      });
    }

    const payments = await providerGet(
      `orders/${encodeURIComponent(providerOrder.id)}/payments`, keyId, keySecret,
    );
    if (!Array.isArray(payments.items)) throw new Error("provider_payment_collection_invalid");
    const captured = payments.items.filter((p: unknown) =>
      record(p) && p.order_id === providerOrder.id && p.status === "captured" && p.captured === true
    );
    if (captured.length > 1) return reply(origin, 409, { error: "multiple_captured_payments_require_manual_review" });
    if (captured.length === 0) {
      return reply(origin, 202, { ok: true, reconciled: true, payment: "captured_payment_evidence_pending" });
    }
    const payment = captured[0];
    if (typeof payment.id !== "string" || !/^pay_[A-Za-z0-9_-]{1,120}$/.test(payment.id) ||
        payment.amount !== providerOrder.amount || payment.currency !== "INR" ||
        !Number.isSafeInteger(payment.created_at) || payment.created_at <= 0 || !Number.isFinite(new Date(payment.created_at*1000).getTime())) {
      return reply(origin, 409, { error: "captured_payment_requires_manual_review" });
    }

    const hash = await razorpayPaymentEvidenceHash(payment);
    const eventId = `r_${payment.id}`;
    const { data: evidenceRows, error: evidenceError } = await admin.rpc(
      "record_site_live_payment_upgrade_evidence",
      {
        p_upgrade_order_id: orderId,
        p_event_id: eventId,
        p_provider_order_id: providerOrder.id,
        p_provider_payment_id: payment.id,
        p_amount_minor: payment.amount,
        p_currency: payment.currency,
        p_event_created_at: new Date(payment.created_at * 1000).toISOString(),
        p_payload_sha256: hash,
        p_verification_source: "reconciliation_api",
      },
    );
    const evidence = Array.isArray(evidenceRows) ? evidenceRows[0] : evidenceRows;
    if (evidenceError || !evidence?.recorded) return reply(origin, 503, { error: "payment_evidence_pending" });

    const { data: fulfilledRows, error: fulfillError } = await admin.rpc(
      "fulfill_site_live_payment_upgrade_evidence", { p_event_id: eventId },
    );
    const fulfilled = Array.isArray(fulfilledRows) ? fulfilledRows[0] : fulfilledRows;
    if (fulfillError || !fulfilled || typeof fulfilled.applied !== "boolean") {
      return reply(origin, 202, { ok: true, evidenceRecorded: true, payment: "captured_upgrade_fulfillment_pending", retryable: true });
    }
    return reply(origin, 200, { ok: true, reconciled: true, payment: "captured", entitlement: "active", alreadyApplied: !fulfilled.applied });
  } catch {
    // Provider API errors/timeouts are unknown, never proof of non-payment.
    return reply(origin, 503, { error: "provider_reconciliation_temporarily_unavailable" });
  }
});

