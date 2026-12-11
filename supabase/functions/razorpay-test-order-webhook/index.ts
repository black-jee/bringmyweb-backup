import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { routeFinanceV2PaidEvent } from "../_shared/finance-v2-paid-webhook-router.mjs";
import { requestRazorpayApi } from "../_shared/razorpay-provider-core.js";
import {
  parseRazorpayOrderPaidEnvelope,
  sha256Hex,
  verifyRazorpayWebhookSignature,
} from "../_shared/razorpay-webhook-core.js";

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED") !== "true" || Deno.env.get("RAZORPAY_MODE") !== "test") {
    return json(503, { error: "razorpay_test_webhook_not_configured" });
  }

  const webhookSecret = Deno.env.get("RAZORPAY_TEST_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    return json(503, { error: "razorpay_test_webhook_not_configured" });
  }

  let rawBody: Uint8Array | null;
  try {
    rawBody = await readBodyLimited(req, 1_000_000);
  } catch {
    return json(400, { error: "invalid_webhook_body" });
  }
  if (!rawBody) return json(413, { error: "webhook_body_too_large" });

  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!await verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
    return json(401, { error: "invalid_webhook_signature" });
  }

  let rawText: string;
  try {
    rawText = new TextDecoder("utf-8", { fatal: true }).decode(rawBody);
  } catch {
    return json(400, { error: "invalid_webhook_body" });
  }

  let event;
  try {
    event = parseRazorpayOrderPaidEnvelope(rawText, req.headers.get("x-razorpay-event-id") ?? "");
  } catch (error) {
    const code = error instanceof Error ? error.message : "invalid_order_webhook_payload";
    return json(400, { error: code });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Finance V2 routing is limited to Testing001 and occurs only after HMAC verification.
  if (supabaseUrl === "https://vctyqqzedytovfsayqae.supabase.co") {
    const receiptValue = JSON.parse(rawText)?.payload?.order?.entity?.receipt;
    const receipt = typeof receiptValue === "string" ? receiptValue : null;
    const keyId = Deno.env.get("RAZORPAY_KEY_ID") ?? "";
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET") ?? "";
    const routed = await routeFinanceV2PaidEvent({event,receipt,admin,
      config:{url:supabaseUrl,mode:"test",lane:"true",keyId,keySecret,submitFlag:"false"},
      request:(path:string,method:string,body?:unknown)=>requestRazorpayApi({mode:"test",path,method,body,keyId,keySecret})});
    if (routed !== null) return json(routed.status,routed.body);
  }
  // Route authenticated provider events by the exact attached order ID.
  // Lookup failures must never fall through to the original purchase ledger.
  const { data: upgradeRows, error: upgradeLookupError } = await admin.rpc(
    "get_site_test_payment_upgrade_webhook_context",
    { p_provider_order_id: event.orderId },
  );
  if (upgradeLookupError) {
    return json(503, { error: "upgrade_order_lookup_unavailable" });
  }
  const context = Array.isArray(upgradeRows) ? upgradeRows[0] : upgradeRows;
  if (context) {
    if (Number(context.amount_minor) !== event.amountPaise ||
        context.currency !== "INR" || event.currency !== "INR") {
      return json(409, { error: "upgrade_webhook_amount_or_currency_mismatch" });
    }
  
    const payloadHash = await sha256Hex(rawBody);
    const { data: evidenceRows, error: evidenceError } = await admin.rpc(
      "record_site_test_payment_upgrade_evidence",
      {
        p_upgrade_order_id: context.upgrade_order_id,
        p_event_id: event.eventId,
        p_provider_order_id: event.orderId,
        p_provider_payment_id: event.paymentId,
        p_amount_minor: event.amountPaise,
        p_currency: event.currency,
        p_event_created_at: event.eventCreatedAt,
        p_payload_sha256: payloadHash,
        p_verification_source: "webhook",
      },
    );
    const evidence = Array.isArray(evidenceRows) ? evidenceRows[0] : evidenceRows;
    if (evidenceError || !evidence || evidence.recorded !== true) {
      console.error("razorpay_upgrade_webhook_evidence_failed", {
        code: typeof evidenceError?.code === "string" ? evidenceError.code.slice(0, 16) : "unknown",
      });
      return json(503, { error: "upgrade_payment_evidence_unavailable" });
    }
  
    const { data: fulfillmentRows, error: fulfillmentError } = await admin.rpc(
      "fulfill_site_test_payment_upgrade_evidence",
      { p_event_id: event.eventId },
    );
    const fulfillment = Array.isArray(fulfillmentRows) ? fulfillmentRows[0] : fulfillmentRows;
    if (fulfillmentError || !fulfillment || typeof fulfillment.applied !== "boolean") {
      console.error("razorpay_upgrade_webhook_fulfillment_pending", {
        code: typeof fulfillmentError?.code === "string" ? fulfillmentError.code.slice(0, 16) : "unknown",
      });
      return json(503, {
        error: "upgrade_fulfillment_pending",
        evidenceRecorded: true,
        eventId: event.eventId,
      });
    }
  
    return json(200, {
      ok: true,
      evidenceRecorded: true,
      upgradeApplied: fulfillment.applied,
      duplicateEvent: evidence.duplicate_event,
      eventId: event.eventId,
    });
  }

  const payloadSha256 = await sha256Hex(rawBody);
  const evidenceArgs = {
    p_event_id: event.eventId,
    p_provider_order_id: event.orderId,
    p_provider_payment_id: event.paymentId,
    p_amount_minor: event.amountPaise,
    p_currency: event.currency,
    p_event_created_at: event.eventCreatedAt,
    p_payload_sha256: payloadSha256,
    p_verification_source: "webhook",
  };

  // First commit provider evidence independently. This RPC intentionally
  // remains available while an account-deletion job is pending.
  const { data: evidenceRows, error: evidenceError } = await admin.rpc(
    "record_site_test_payment_webhook_evidence",
    evidenceArgs,
  );
  if (evidenceError) {
    console.error("razorpay_test_order_webhook_evidence_failed", {
      code: typeof evidenceError.code === "string" ? evidenceError.code.slice(0, 16) : "unknown",
    });
    return json(503, { error: "test_payment_evidence_unavailable" });
  }

  const evidence = Array.isArray(evidenceRows) ? evidenceRows[0] : evidenceRows;
  if (
    !evidence ||
    evidence.recorded !== true ||
    typeof evidence.duplicate_event !== "boolean"
  ) {
    return json(503, { error: "test_payment_evidence_unavailable" });
  }

  const { data: refundTicketId, error: reviewError } = await admin.rpc(
    "review_replaced_test_capture", { p_event_id: event.eventId },
  );
  if (reviewError) {
    return json(503, { error: "test_payment_review_unavailable", evidenceRecorded: true });
  }
  if (refundTicketId) {
    return json(200, {
      ok: true, evidenceRecorded: true, published: false,
      payment: "manual_refund_review", ticketId: refundTicketId,
      duplicateEvent: evidence.duplicate_event, eventId: event.eventId,
    });
  }

  // Fulfillment is a second transaction. If deletion has started, the
  // captured-payment evidence remains durable and the event is acknowledged;
  // an operator/reconciliation pass can retry fulfillment after resolution.
  const { data: fulfillmentRows, error: fulfillmentError } = await admin.rpc(
    "fulfill_site_test_payment_webhook_evidence",
    { p_event_id: event.eventId },
  );

  if (fulfillmentError) {
    if (
      fulfillmentError.code === "42501" &&
      typeof fulfillmentError.message === "string" &&
      fulfillmentError.message.includes("account_unavailable")
    ) {
      console.warn("razorpay_test_order_fulfillment_withheld", {
        eventId: event.eventId,
        reason: "account_unavailable",
      });
      return json(200, {
        ok: true,
        evidenceRecorded: true,
        fulfillmentPending: true,
        reason: "account_unavailable",
        duplicateEvent: evidence.duplicate_event,
        eventId: event.eventId,
      });
    }

    console.error("razorpay_test_order_fulfillment_failed", {
      code: typeof fulfillmentError.code === "string" ? fulfillmentError.code.slice(0, 16) : "unknown",
    });
    return json(503, {
      error: "test_payment_fulfillment_pending",
      evidenceRecorded: true,
      eventId: event.eventId,
    });
  }

  const result = Array.isArray(fulfillmentRows) ? fulfillmentRows[0] : fulfillmentRows;
  if (
    !result ||
    typeof result.applied !== "boolean" ||
    typeof result.slug !== "string" ||
    !result.slug ||
    typeof result.published_at !== "string"
  ) {
    return json(503, {
      error: "test_payment_fulfillment_pending",
      evidenceRecorded: true,
      eventId: event.eventId,
    });
  }

  return json(200, {
    ok: true,
    evidenceRecorded: true,
    published: true,
    slug: result.slug,
    duplicateEvent: evidence.duplicate_event,
    alreadyFinalized: result.applied === false,
    eventId: event.eventId,
  });
});
