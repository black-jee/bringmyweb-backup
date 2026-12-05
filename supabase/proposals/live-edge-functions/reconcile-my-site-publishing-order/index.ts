// PROPOSAL ONLY — not a deployed Edge Function. Database grants remain closed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../../../functions/_shared/request-body.ts";
import {
  parseRazorpayCapturedPaymentCollection,
  parseRazorpayReceiptOrderCollection,
} from "../../../functions/_shared/razorpay-reconciliation-core.js";
import { razorpayPaymentEvidenceHash } from "../../../functions/_shared/razorpay-webhook-core.js";
import { getSitePublishingCorsHeaders, isAllowedSitePublishingOrigin } from "../../../functions/_shared/site-publishing-cors.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(origin: string, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...getSitePublishingCorsHeaders(origin),
    },
  });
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

export async function handleRequest(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  if (!isAllowedSitePublishingOrigin(origin)) return json(origin, 403, { error: "origin_not_allowed" });
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: getSitePublishingCorsHeaders(origin) });
  }
  if (req.method !== "POST") return json(origin, 405, { error: "method_not_allowed" });

  // Recovery is not new checkout: this endpoint can only reconcile an
  // already-created, owner-scoped order and query its existing Razorpay receipt.
  // Keep it Live Mode only, but do not disable post-capture recovery when the
  // business/legal flags close new checkout after a payment was initiated.
  if (Deno.env.get("SUPABASE_URL") !== "https://gttcbcmwibafbvkebhhh.supabase.co" || Deno.env.get("RAZORPAY_MODE") !== "live") {
    return json(origin, 503, { error: "razorpay_live_mode_not_configured" });
  }

  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!bearer) return json(origin, 401, { error: "authentication_required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const keyId = Deno.env.get("RAZORPAY_LIVE_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_LIVE_KEY_SECRET");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !keyId || !keySecret) {
    return json(origin, 503, { error: "publishing_recovery_not_configured" });
  }
  if (!/^rzp_live_[A-Za-z0-9]+$/.test(keyId)) {
    return json(origin, 503, { error: "razorpay_live_credentials_required" });
  }

  let bytes: Uint8Array | null;
  try {
    bytes = await readBodyLimited(req, 2_048);
  } catch {
    return json(origin, 400, { error: "invalid_request_body" });
  }
  if (!bytes) return json(origin, 413, { error: "request_body_too_large" });

  let orderId = "";
  let projectId = "";
  let clientRequestId = "";
  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid_body");
    orderId = typeof body.orderRecordId === "string" ? body.orderRecordId.trim() : "";
    projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
    clientRequestId = typeof body.clientRequestId === "string" ? body.clientRequestId.trim() : "";
  } catch {
    return json(origin, 400, { error: "invalid_request" });
  }
  const hasOrderReference = UUID.test(orderId) && !projectId && !clientRequestId;
  const hasRequestReference = !orderId && UUID.test(projectId) && UUID.test(clientRequestId);
  if (!hasOrderReference && !hasRequestReference) {
    return json(origin, 400, { error: "valid_owner_order_reference_required" });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${bearer}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser(bearer);
  if (authError || !userData?.user) return json(origin, 401, { error: "invalid_or_expired_session" });

  // This RPC enforces owner_user_id = auth.uid(). The browser never receives
  // a service-role credential or the internal reconciliation token.
  const { data: contextRows, error: contextError } = await userClient.rpc(
    "get_my_site_live_publishing_order_reconciliation_context",
    {
      p_order_id: hasOrderReference ? orderId : null,
      p_project_id: hasRequestReference ? projectId : null,
      p_client_request_id: hasRequestReference ? clientRequestId : null,
    },
  );
  const context = Array.isArray(contextRows) ? contextRows[0] : contextRows;
  if (contextError || !context) return json(origin, 404, { error: "publishing_order_not_available" });

  if (context.order_status === "paid") {
    return json(origin, 200, { ok: true, payment: "verified", alreadyFinalized: true });
  }
  if (context.order_status === "pending") {
    // No provider request has been claimed yet. The customer can safely resume
    // the same idempotent intent from the plan screen.
    return json(origin, 202, { ok: true, payment: "order_creation_pending", resumable: true, retryable: true });
  }
  if (context.order_status === "requesting") {
    // A provider request is in flight; do not invite a second attempt.
    return json(origin, 202, { ok: true, payment: "request_in_progress", resumable: false, retryable: true });
  }
  if (context.order_status === "failed") {
    return json(origin, 409, { error: "publishing_order_failed", payment: "not_paid" });
  }
  if (!["provider_unknown", "created"].includes(context.order_status)) {
    return json(origin, 409, { error: "publishing_order_not_recoverable" });
  }
  if (
    typeof context.receipt !== "string" ||
    !Number.isSafeInteger(context.amount_minor) ||
    context.amount_minor <= 0 ||
    context.currency !== "INR"
  ) return json(origin, 503, { error: "publishing_order_context_invalid" });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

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
    return json(origin, notFound ? 202 : conflict ? 409 : 503, {
      ok: false,
      payment: notFound ? "awaiting_provider_order" : conflict ? "manual_review" : "lookup_unavailable",
      retryable: notFound || !conflict,
    });
  }

  if (context.provider_order_id && context.provider_order_id !== providerOrder.orderId) {
    return json(origin, 409, { error: "provider_order_reference_conflict" });
  }

  const { data: attached, error: attachError } = await admin.rpc(
    "attach_site_live_publishing_provider_order",
    { p_order_id: context.order_id, p_provider_order_id: providerOrder.orderId },
  );
  if (attachError || attached !== true) {
    return json(origin, 503, { error: "provider_order_attach_unavailable", retryable: true });
  }

  if (providerOrder.status !== "paid") {
    return json(origin, 200, { ok: true, payment: "awaiting_payment", orderStatus: providerOrder.status });
  }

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
    return json(origin, conflict ? 409 : 202, {
      ok: false,
      payment: conflict ? "manual_review" : "awaiting_capture_confirmation",
      retryable: !conflict,
    });
  }

  const eventId = `r_${payment.paymentId}`;
  const evidenceHash = await razorpayPaymentEvidenceHash({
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
      p_event_id: eventId,
      p_provider_order_id: payment.orderId,
      p_provider_payment_id: payment.paymentId,
      p_amount_minor: payment.amountPaise,
      p_currency: payment.currency,
      p_event_created_at: new Date(payment.createdAt * 1000).toISOString(),
      p_payload_sha256: evidenceHash,
      p_verification_source: "reconciliation_api",
    },
  );
  const evidence = Array.isArray(evidenceRows) ? evidenceRows[0] : evidenceRows;
  if (evidenceError || !evidence || evidence.recorded !== true) {
    console.error("customer_publishing_recovery_evidence_failed", {
      code: typeof evidenceError?.code === "string" ? evidenceError.code.slice(0, 16) : "unknown",
    });
    return json(origin, 503, { error: "payment_evidence_unavailable", retryable: true });
  }

  const { data: finalRows, error: finalError } = await admin.rpc(
    "fulfill_site_live_publishing_payment_evidence",
    { p_event_id: eventId },
  );
  const final = Array.isArray(finalRows) ? finalRows[0] : finalRows;
  if (finalError || !final || typeof final.applied !== "boolean") {
    return json(origin, 202, {
      ok: true,
      payment: "captured_publication_pending",
      evidenceRecorded: true,
      retryable: true,
    });
  }

  return json(origin, 200, {
    ok: true,
    payment: "verified",
    duplicate: !final.applied,
  });
}

if (import.meta.main) Deno.serve(handleRequest);
