// PROPOSAL ONLY. Not deployed. Live RPC API grants remain closed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../../../functions/_shared/request-body.ts";
import {
  parseRazorpayOrderPaidEnvelope,
  sha256Hex,
  verifyRazorpayWebhookSignature,
} from "../../../functions/_shared/razorpay-webhook-core.js";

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
  if (
      Deno.env.get("SUPABASE_URL") !== "https://gttcbcmwibafbvkebhhh.supabase.co" || Deno.env.get("RAZORPAY_MODE") !== "live") {
    return json(503, { error: "razorpay_live_webhook_not_configured" });
  }

  const secret = Deno.env.get("RAZORPAY_LIVE_UPGRADE_WEBHOOK_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !url || !serviceKey) {
    return json(503, { error: "razorpay_live_webhook_not_configured" });
  }

  let rawBody: Uint8Array | null;
  try { rawBody = await readBodyLimited(req, 1_000_000); }
  catch { return json(400, { error: "invalid_webhook_body" }); }
  if (!rawBody) return json(413, { error: "webhook_body_too_large" });

  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!await verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
    return json(401, { error: "invalid_webhook_signature" });
  }

  let rawText: string;
  try { rawText = new TextDecoder("utf-8", { fatal: true }).decode(rawBody); }
  catch { return json(400, { error: "invalid_webhook_body" }); }

  let event;
  try {
    event = parseRazorpayOrderPaidEnvelope(
      rawText,
      req.headers.get("x-razorpay-event-id") ?? "",
    );
  } catch (error) {
    return json(400, {
      error: error instanceof Error ? error.message : "invalid_order_webhook_payload",
    });
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // A webhook can beat the Edge Function's provider-order recording call.
  // Return a retryable response; never silently acknowledge unknown upgrade orders.
  const { data: contextRows, error: contextError } = await admin.rpc(
    "get_site_live_payment_upgrade_webhook_context",
    { p_provider_order_id: event.orderId },
  );
  const context = Array.isArray(contextRows) ? contextRows[0] : contextRows;
  if (contextError || !context) {
    console.warn("razorpay_upgrade_webhook_order_not_attached", {
      eventId: event.eventId,
    });
    return json(503, { error: "upgrade_order_reconciliation_pending" });
  }
  if (Number(context.amount_minor) !== event.amountPaise ||
      context.currency !== "INR" || event.currency !== "INR") {
    return json(409, { error: "upgrade_webhook_amount_or_currency_mismatch" });
  }

  const payloadHash = await sha256Hex(rawBody);
  const { data: evidenceRows, error: evidenceError } = await admin.rpc(
    "record_site_live_payment_upgrade_evidence",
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
    "fulfill_site_live_payment_upgrade_evidence",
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
});
