// PROPOSAL ONLY — not a deployed Edge Function. Database grants remain closed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../../../functions/_shared/request-body.ts";
import {
  parseRazorpayCapturedPaymentCollection,
  parseRazorpayReceiptOrderCollection,
} from "../../../functions/_shared/razorpay-reconciliation-core.js";
import { razorpayPaymentEvidenceHash } from "../../../functions/_shared/razorpay-webhook-core.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function constantTimeEqual(left: string, right: string) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

async function providerGet(url: string, keyId: string, keySecret: string) {
  const response = await fetch(url, {
    method: "GET",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    headers: {
      Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
      Accept: "application/json",
    },
  });
  if (!response.ok) throw new Error("provider_lookup_unavailable");
  const raw = await response.text();
  if (raw.length > 250_000) throw new Error("provider_lookup_response_too_large");
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("provider_lookup_response_invalid");
  }
  return parsed as Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  // This is an internal recovery endpoint, never a browser/customer endpoint.
  // The token is configured only in the server environment and must not be
  // placed in a client bundle, repository, chat, or public dashboard.
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const expectedToken = Deno.env.get("DIMW_LIVE_BILLING_RECONCILIATION_TOKEN") ?? "";
  const suppliedToken = req.headers.get("x-dimw-reconciliation-token") ?? "";
  if (
    serviceRoleKey.length < 32 ||
    !constantTimeEqual(bearer, serviceRoleKey) ||
    expectedToken.length < 32 ||
    !constantTimeEqual(suppliedToken, expectedToken)
  ) {
    return json(401, { error: "reconciliation_not_authorized" });
  }

  if (Deno.env.get("SUPABASE_URL") !== "https://gttcbcmwibafbvkebhhh.supabase.co" || Deno.env.get("RAZORPAY_MODE") !== "live") {
    return json(503, { error: "razorpay_live_mode_required" });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const keyId = Deno.env.get("RAZORPAY_LIVE_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_LIVE_KEY_SECRET");
  if (!supabaseUrl || !serviceRoleKey || !keyId || !keySecret) {
    return json(503, { error: "reconciliation_not_configured" });
  }

  if (!/^rzp_live_[A-Za-z0-9]+$/.test(keyId)) {
    return json(503, { error: "razorpay_live_credentials_required" });
  }

  let rawBody: Uint8Array | null;
  try {
    rawBody = await readBodyLimited(req, 2_048);
  } catch {
    return json(400, { error: "invalid_request_body" });
  }
  if (!rawBody) return json(413, { error: "request_body_too_large" });

  let orderId = "";
  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(rawBody));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid_body");
    orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  } catch {
    return json(400, { error: "invalid_request" });
  }
  if (!UUID.test(orderId)) return json(400, { error: "valid_order_id_required" });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: contextRows, error: contextError } = await admin.rpc(
    "get_site_live_publishing_order_reconciliation_context",
    { p_order_id: orderId },
  );
  const context = Array.isArray(contextRows) ? contextRows[0] : contextRows;
  if (contextError || !context?.receipt || !context?.amount_minor || !context?.currency) {
    return json(404, { error: "reconciliation_order_unavailable" });
  }

  let providerOrder: ReturnType<typeof parseRazorpayReceiptOrderCollection>;
  try {
    let collection: Record<string, unknown>;
    if (typeof context.provider_order_id === "string" && context.provider_order_id) {
      const knownOrder = await providerGet(
        `https://api.razorpay.com/v1/orders/${encodeURIComponent(context.provider_order_id)}`,
        keyId,
        keySecret,
      );
      collection = { items: [knownOrder] };
    } else {
      const query = new URLSearchParams({ receipt: context.receipt, count: "100" });
      collection = await providerGet(
        `https://api.razorpay.com/v1/orders?${query.toString()}`,
        keyId,
        keySecret,
      );
    }
    providerOrder = parseRazorpayReceiptOrderCollection(collection, {
      receipt: context.receipt,
      amountPaise: context.amount_minor,
      currency: context.currency,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_lookup_unavailable";
    const notFound = code === "reconciliation_order_not_found";
    const conflict = code === "reconciliation_multiple_receipt_matches" ||
      code === "reconciliation_order_mismatch" ||
      code === "reconciliation_order_state_unsupported";
    return json(notFound || conflict ? 409 : 503, {
      error: notFound ? "provider_order_not_found_yet" :
        conflict ? "provider_order_requires_manual_review" : "provider_lookup_unavailable",
    });
  }

  if (context.provider_order_id && context.provider_order_id !== providerOrder.orderId) {
    return json(409, { error: "provider_order_reference_conflict" });
  }

  const { data: attached, error: attachError } = await admin.rpc(
    "attach_site_live_publishing_provider_order",
    {
      p_order_id: orderId,
      p_provider_order_id: providerOrder.orderId,
    },
  );
  if (attachError || attached !== true) {
    console.error("publishing_order_reconciliation_attach_failed", {
      code: typeof attachError?.code === "string" ? attachError.code.slice(0, 16) : "unknown",
    });
    return json(503, { error: "provider_order_attach_unavailable" });
  }

  if (providerOrder.status !== "paid") {
    return json(200, { ok: true, reconciled: true, payment: "not_paid" });
  }

  // A paid provider order must have exactly one matching captured payment.
  // Provider lookup failures remain retryable; no entitlement is granted here.
  let payment: ReturnType<typeof parseRazorpayCapturedPaymentCollection>;
  try {
    const paymentCollection = await providerGet(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(providerOrder.orderId)}/payments`,
      keyId,
      keySecret,
    );
    payment = parseRazorpayCapturedPaymentCollection(paymentCollection, {
      orderId: providerOrder.orderId,
      amountPaise: providerOrder.amountPaise,
      currency: providerOrder.currency,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "payment_lookup_unavailable";
    const conflict = code === "reconciliation_multiple_captured_payments" ||
      code === "reconciliation_payment_amount_or_currency_mismatch";
    return json(conflict ? 409 : 202, {
      ok: true,
      reconciled: true,
      payment: conflict ? "manual_review" : "awaiting_verified_webhook",
    });
  }

  const reconciliationEventId = `r_${payment.paymentId}`;
  const paymentEvidenceHash = await razorpayPaymentEvidenceHash({
    id: payment.paymentId,
    order_id: payment.orderId,
    amount: payment.amountPaise,
    currency: payment.currency,
    status: "captured",
    captured: true,
    created_at: payment.createdAt,
  });
  const { data: evidenceRows, error: evidenceError } = await admin.rpc(
    "record_site_live_publishing_payment_evidence",
    {
      p_event_id: reconciliationEventId,
      p_provider_order_id: payment.orderId,
      p_provider_payment_id: payment.paymentId,
      p_amount_minor: payment.amountPaise,
      p_currency: payment.currency,
      p_event_created_at: new Date(payment.createdAt * 1000).toISOString(),
      p_payload_sha256: paymentEvidenceHash,
      p_verification_source: "reconciliation_api",
    },
  );
  const evidence = Array.isArray(evidenceRows) ? evidenceRows[0] : evidenceRows;
  if (evidenceError || !evidence || evidence.recorded !== true) {
    console.error("publishing_order_reconciliation_evidence_failed", {
      code: typeof evidenceError?.code === "string" ? evidenceError.code.slice(0, 16) : "unknown",
    });
    return json(503, { error: "provider_payment_evidence_unavailable" });
  }

  const { data: finalRows, error: finalError } = await admin.rpc(
    "fulfill_site_live_publishing_payment_evidence",
    { p_event_id: reconciliationEventId },
  );
  const final = Array.isArray(finalRows) ? finalRows[0] : finalRows;
  if (finalError || !final || typeof final.applied !== "boolean") {
    console.error("publishing_order_reconciliation_fulfillment_pending", {
      code: typeof finalError?.code === "string" ? finalError.code.slice(0, 16) : "unknown",
    });
    return json(202, {
      ok: true,
      reconciled: true,
      payment: "captured_publication_pending",
      evidenceRecorded: true,
      published: false,
      retryable: true,
    });
  }
  return json(200, {
    ok: true,
    reconciled: true,
    payment: "verified",
    duplicate: !final.applied,
  });});
