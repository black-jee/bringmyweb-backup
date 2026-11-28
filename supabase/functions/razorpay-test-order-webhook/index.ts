import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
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
  const payloadSha256 = await sha256Hex(rawBody);
  const { data, error } = await admin.rpc("complete_site_test_payment_from_webhook", {
    p_event_id: event.eventId,
    p_provider_order_id: event.orderId,
    p_provider_payment_id: event.paymentId,
    p_amount_minor: event.amountPaise,
    p_currency: event.currency,
    p_event_created_at: event.eventCreatedAt,
    p_payload_sha256: payloadSha256,
  });

  if (error) {
    // Keep unknown orders and temporary database failures retryable. Do not
    // acknowledge a captured payment until the entitlement update commits.
    console.error("razorpay_test_order_webhook_finalize_failed", {
      code: typeof error.code === "string" ? error.code.slice(0, 16) : "unknown",
    });
    return json(503, { error: "test_payment_finalize_unavailable" });
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (
    !result ||
    typeof result.applied !== "boolean" ||
    typeof result.slug !== "string" ||
    !result.slug ||
    typeof result.published_at !== "string"
  ) {
    return json(503, { error: "test_payment_publish_finalize_unavailable" });
  }

  // A duplicate order.paid delivery is acknowledged only after the same
  // durable finalizer confirms that the website is already published.
  return json(200, {
    ok: true,
    published: true,
    slug: result.slug,
    duplicateEvent: result.duplicate_event === true,
    alreadyFinalized: result.applied === false,
    eventId: event.eventId,
  });
});
