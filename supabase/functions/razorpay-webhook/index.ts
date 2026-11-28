import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import {
  parseRazorpayWebhookEnvelope,
  sha256Hex,
  verifyRazorpayWebhookSignature,
} from "../_shared/razorpay-webhook-core.js";

const json = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  },
});

const safeErrorCode = (error: { code?: unknown }) =>
  typeof error.code === "string" && /^[A-Z0-9_]{1,16}$/.test(error.code)
    ? error.code
    : "unknown";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  // This endpoint is deliberately test-only until tax, merchant and customer terms are approved.
  if (Deno.env.get("RAZORPAY_MODE") !== "test") {
    return json(503, { error: "razorpay_test_webhook_not_configured" });
  }

  const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    return json(503, { error: "razorpay_test_webhook_not_configured" });
  }

  let rawBodyBytes: Uint8Array | null;
  try {
    rawBodyBytes = await readBodyLimited(req, 1_000_000);
  } catch {
    return json(400, { error: "invalid_webhook_body" });
  }
  if (!rawBodyBytes) return json(413, { error: "webhook_body_too_large" });

  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const signatureValid = await verifyRazorpayWebhookSignature(rawBodyBytes, signature, webhookSecret);
  if (!signatureValid) return json(401, { error: "invalid_webhook_signature" });

  let rawBodyText: string;
  try {
    rawBodyText = new TextDecoder("utf-8", { fatal: true }).decode(rawBodyBytes);
  } catch {
    return json(400, { error: "invalid_webhook_body" });
  }

  let event;
  try {
    event = parseRazorpayWebhookEnvelope(rawBodyText, req.headers.get("x-razorpay-event-id") ?? "");
  } catch (error) {
    const code = error instanceof Error ? error.message : "invalid_webhook_payload";
    return json(400, { error: code });
  }

  const payloadSha256 = await sha256Hex(rawBodyBytes);
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.rpc("record_razorpay_webhook_event", {
    p_event_id: event.eventId,
    p_event_type: event.eventType,
    p_subscription_id: event.subscriptionId,
    p_payment_id: event.paymentId,
    p_event_created_at: event.eventCreatedAt,
    p_payload_sha256: payloadSha256,
    p_billing_period_start: event.billingPeriodStart,
    p_billing_period_end: event.billingPeriodEnd,
    p_provider_subscription_status: event.providerSubscriptionStatus,
  });

  if (error) {
    if (error.code === "23514") return json(409, { error: "webhook_event_id_collision" });
    if (error.code === "22023") return json(400, { error: "invalid_webhook_payload" });
    console.error("razorpay_webhook_ledger_write_failed", { code: safeErrorCode(error) });
    return json(503, { error: "webhook_temporarily_unavailable" });
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result || typeof result.inserted !== "boolean" || typeof result.duplicate !== "boolean") {
    console.error("razorpay_webhook_ledger_response_invalid");
    return json(503, { error: "webhook_temporarily_unavailable" });
  }

  const { data: processedData, error: processError } = await admin.rpc("process_razorpay_webhook_event", {
    p_event_id: event.eventId,
  });
  if (processError) {
    console.error("razorpay_webhook_processing_failed", { code: safeErrorCode(processError) });
    return json(503, { error: "webhook_temporarily_unavailable" });
  }

  const processed = Array.isArray(processedData) ? processedData[0] : processedData;
  if (!processed || typeof processed.processing_status !== "string") {
    console.error("razorpay_webhook_processing_response_invalid");
    return json(503, { error: "webhook_temporarily_unavailable" });
  }

  // Acknowledge only terminal states. An unfinished state must remain retryable.
  if (!["processed", "ignored"].includes(processed.processing_status)) {
    console.error("razorpay_webhook_processing_state_incomplete");
    return json(503, { error: "webhook_temporarily_unavailable" });
  }

  return json(200, {
    ok: true,
    duplicate: result.duplicate,
    processing_status: processed.processing_status,
    billing_status: processed.billing_status ?? null,
  });
});
