// PROPOSAL ONLY — not a deployed Edge Function. Database grants remain closed.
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
  if (Deno.env.get("SUPABASE_URL") !== "https://gttcbcmwibafbvkebhhh.supabase.co" || Deno.env.get("RAZORPAY_MODE") !== "live") {
    return json(503, { error: "razorpay_live_webhook_not_configured" });
  }

  const webhookSecret = Deno.env.get("RAZORPAY_LIVE_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    return json(503, { error: "razorpay_live_webhook_not_configured" });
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
  const payloadSha256 = await sha256Hex(rawBody);
  const { data: evidenceRows, error: evidenceError } = await admin.rpc("record_site_live_publishing_payment_evidence", {
    p_event_id: event.eventId,
    p_provider_order_id: event.orderId,
    p_provider_payment_id: event.paymentId,
    p_amount_minor: event.amountPaise,
    p_currency: event.currency,
    p_event_created_at: event.eventCreatedAt,
    p_payload_sha256: payloadSha256,
    p_verification_source: "webhook",
  });

  const evidence = Array.isArray(evidenceRows) ? evidenceRows[0] : evidenceRows;
  if (evidenceError || !evidence || evidence.recorded !== true) {
    console.error("razorpay_order_webhook_evidence_failed", {
      code: typeof evidenceError?.code === "string" ? evidenceError.code.slice(0, 16) : "unknown",
    });
    return json(503, { error: "publishing_payment_evidence_unavailable" });
  }

  // Evidence is committed in the previous RPC transaction. If account
  // deletion/suspension blocks fulfillment, acknowledge the provider event
  // without losing the captured payment record.
  const { data: fulfillmentRows, error: fulfillmentError } = await admin.rpc(
    "fulfill_site_live_publishing_payment_evidence",
    { p_event_id: event.eventId },
  );
  if (fulfillmentError) {
    if (
      fulfillmentError.code === "42501" &&
      typeof fulfillmentError.message === "string" &&
      fulfillmentError.message.includes("account_unavailable")
    ) {
      return json(200, {
        ok: true,
        evidenceRecorded: true,
        fulfillmentPending: true,
        eventId: event.eventId,
      });
    }
    console.error("razorpay_order_webhook_fulfillment_failed", {
      code: typeof fulfillmentError.code === "string" ? fulfillmentError.code.slice(0, 16) : "unknown",
    });
    return json(503, {
      error: "publishing_payment_fulfillment_unavailable",
      evidenceRecorded: true,
    });
  }

  const result = Array.isArray(fulfillmentRows) ? fulfillmentRows[0] : fulfillmentRows;
  if (!result || typeof result.applied !== "boolean") {
    return json(503, { error: "publishing_payment_fulfillment_unavailable" });
  }

  return json(200, {
    ok: true,
    duplicateEvent: evidence.duplicate_event === true,
    alreadyFinalized: result.applied === false,
    eventId: event.eventId,
  });
});
