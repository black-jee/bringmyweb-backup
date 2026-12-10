import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { isTesting001, getTestReconciliationJSON, assessTestOrderAttempts } from "../_shared/test-reconciliation-transport.mjs";
import { razorpayPaymentEvidenceHash } from "../_shared/razorpay-webhook-core.js";
const SITE_PUBLISHING_ALLOWED_ORIGINS = Object.freeze([
  "https://bringmyweb-backup.vercel.app",
  "https://bringmyweb-backup-black-jee.vercel.app",
  "https://bringmyweb-razorpay-test.onrender.com",
  "https://bringmyweb-unified-platform-preview.onrender.com",
  "https://bringmyweb-backup.onrender.com",
]);
const allowedOrigins = new Set(SITE_PUBLISHING_ALLOWED_ORIGINS);
function isAllowedSitePublishingOrigin(origin: string) {
  if (!origin || allowedOrigins.has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && !url.port && (
      /^bringmyweb-[a-z0-9]{9}-bhavishyacodzs-projects\.vercel\.app$/.test(url.hostname) ||
      /^bringmyweb-git-feature-payment-m-[a-z0-9]{6}-bhavishyacodzs-projects\.vercel\.app$/.test(url.hostname) ||
      /^bringmyweb-backup(?:-[a-z0-9-]+)?-black-jee\.vercel\.app$/.test(url.hostname)
    );
  } catch { return false; }
}
function getSitePublishingCorsHeaders(origin: string) {
  const allowedOrigin = origin && isAllowedSitePublishingOrigin(origin) ? origin : null;
  return {
    ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
async function readBodyLimited(req: Request, maxBytes: number): Promise<Uint8Array | null> {
  const reader = req.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}
function isRecord(value: unknown): value is Record<string, any> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function parseRazorpayReceiptOrderCollection(payload: unknown, expected: Record<string, any>) {
  if (!isRecord(payload) || !Array.isArray(payload.items) || payload.count !== payload.items.length || payload.items.length >= 100) throw new TypeError("invalid_reconciliation_order_collection");
  const matches = payload.items.filter((item: unknown) => isRecord(item) && item.receipt === expected.receipt);
  if (matches.length === 0) throw new TypeError("reconciliation_order_not_found");
  if (matches.length !== 1) throw new TypeError("reconciliation_multiple_receipt_matches");
  const order = matches[0];
  if (typeof order.id !== "string" || !/^order_[A-Za-z0-9_-]{1,120}$/.test(order.id)) throw new TypeError("invalid_reconciliation_order_id");
  if (order.amount !== expected.amountPaise || order.currency !== expected.currency || order.receipt !== expected.receipt) throw new TypeError("reconciliation_order_mismatch");
  if (!["created", "attempted", "paid"].includes(order.status)) throw new TypeError("reconciliation_order_state_unsupported");
  const amountPaid = order.amount_paid;
  if (!Number.isSafeInteger(amountPaid) || amountPaid < 0 || amountPaid > order.amount) throw new TypeError("reconciliation_order_paid_amount_invalid");
  if (order.amount_due !== order.amount - amountPaid || !Number.isSafeInteger(order.attempts) || order.attempts < 0) throw new TypeError("reconciliation_order_balance_invalid");
  if (order.status === "paid" && amountPaid !== order.amount) throw new TypeError("reconciliation_order_not_fully_paid");
  return { orderId: order.id, receipt: order.receipt, amountPaise: order.amount, currency: order.currency, status: order.status, amountPaid, amountDue: order.amount_due, attempts: order.attempts };
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(status: number, body: Record<string, unknown>, origin = "") {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...(origin && isAllowedSitePublishingOrigin(origin) ? getSitePublishingCorsHeaders(origin) : {}),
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
  return await getTestReconciliationJSON({url,keyId,keySecret}) as Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const respond = (status: number, body: Record<string, unknown>) => json(status, body, origin);
  if (origin && !isAllowedSitePublishingOrigin(origin)) {
    return json(403, { error: "origin_not_allowed" });
  }
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: origin ? getSitePublishingCorsHeaders(origin) : {},
    });
  }
  if (req.method !== "POST") return respond(405, { error: "method_not_allowed" });

  // Internal operators may use the service-role + private reconciliation token.
  // Signed-in owners may reconcile only an order returned by their owner-scoped RPC.
  // Razorpay credentials and service-role access remain exclusively server-side.
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const expectedToken = Deno.env.get("DIMW_TEST_PAYMENT_RECONCILIATION_TOKEN") ?? "";
  const suppliedToken = req.headers.get("x-dimw-reconciliation-token") ?? "";
  const internalAuthorized = serviceRoleKey.length >= 32 &&
    constantTimeEqual(bearer, serviceRoleKey) &&
    expectedToken.length >= 32 &&
    constantTimeEqual(suppliedToken, expectedToken);

  if (serviceRoleKey.length < 32 || (!internalAuthorized && !bearer)) {
    return respond(401, { error: "reconciliation_not_authorized" });
  }
  if (Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED") !== "true" || Deno.env.get("RAZORPAY_MODE") !== "test") {
    return respond(503, { error: "razorpay_test_mode_required" });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!supabaseUrl || !isTesting001(supabaseUrl) || !serviceRoleKey || !keyId || !keySecret || (!internalAuthorized && !anonKey)) {
    return respond(503, { error: "reconciliation_not_configured" });
  }
  if (!/^rzp_test_[A-Za-z0-9]+$/.test(keyId)) {
    return respond(503, { error: "razorpay_test_credentials_required" });
  }

  let rawBody: Uint8Array | null;
  try {
    rawBody = await readBodyLimited(req, 2_048);
  } catch {
    return respond(400, { error: "invalid_request_body" });
  }
  if (!rawBody) return respond(413, { error: "request_body_too_large" });

  let orderId = "";
  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(rawBody));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid_body");
    orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  } catch {
    return respond(400, { error: "invalid_request" });
  }
  if (!UUID.test(orderId)) return respond(400, { error: "valid_order_id_required" });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let contextRows: unknown;
  let contextError: { message?: string } | null = null;
  if (internalAuthorized) {
    const result = await admin.rpc(
      "get_site_test_payment_order_reconciliation_context",
      { p_order_id: orderId },
    );
    contextRows = result.data;
    contextError = result.error;
  } else {
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${bearer}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: authError } = await userClient.auth.getUser(bearer);
    if (authError || !userData?.user) return respond(401, { error: "invalid_or_expired_session" });
    const result = await userClient.rpc(
      "get_my_site_test_payment_reconciliation_context",
      { p_order_id: orderId },
    );
    contextRows = result.data;
    contextError = result.error;
  }
  const context = Array.isArray(contextRows) ? contextRows[0] : contextRows;
  if (contextError || !context?.receipt || !context?.amount_minor || !context?.currency) {
    return respond(404, { error: "reconciliation_order_unavailable" });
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
      collection = { count: 1, items: [knownOrder] };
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
    return respond(notFound || conflict ? 409 : 503, {
      error: notFound ? "provider_order_not_found_yet" :
        conflict ? "provider_order_requires_manual_review" : "provider_lookup_unavailable",
    });
  }

  if (context.provider_order_id && context.provider_order_id !== providerOrder.orderId) {
    return respond(409, { error: "provider_order_reference_conflict" });
  }

  const { data: attached, error: attachError } = await admin.rpc(
    "attach_site_test_payment_provider_order",
    {
      p_order_id: orderId,
      p_provider_order_id: providerOrder.orderId,
    },
  );
  if (attachError || attached !== true) {
    console.error("test_payment_order_reconciliation_attach_failed", {
      code: typeof attachError?.code === "string" ? attachError.code.slice(0, 16) : "unknown",
    });
    return respond(503, { error: "provider_order_attach_unavailable" });
  }

  // Fetch all attempts even for apparently unpaid orders. A created status
  // alone does not establish a complete, consistent absence of payment.
  let assessment: ReturnType<typeof assessTestOrderAttempts>;
  try {
    const collection = await providerGet(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(providerOrder.orderId)}/payments`,
      keyId,
      keySecret,
    );
    assessment = assessTestOrderAttempts(providerOrder, collection);
  } catch {
    return respond(503, { error: "provider_payment_lookup_unavailable" });
  }
  if (assessment.kind === "not_paid") {
    return respond(200, { ok: true, reconciled: true, payment: "not_paid" });
  }
  if (assessment.kind === "pending") {
    return respond(202, { ok: true, reconciled: true, payment: "awaiting_verified_webhook" });
  }
  if (assessment.kind !== "capture" || !assessment.capture) {
    return respond(409, { ok: true, reconciled: true, payment: "manual_review" });
  }
  const payment = assessment.capture;

  // Persist provider-API-confirmed capture evidence independently from
  // entitlement fulfillment. A deletion barrier may withhold fulfillment,
  // but it must not erase the fact that Razorpay captured the payment.
  const paymentEvidenceHash = await razorpayPaymentEvidenceHash({
    id: payment.paymentId,
    order_id: payment.orderId,
    amount: payment.amountPaise,
    currency: payment.currency,
    status: "captured",
    captured: true,
    created_at: payment.createdAt,
  });
  const reconciliationEventId = `r_${payment.paymentId}`;
  const { data: evidenceRows, error: evidenceError } = await admin.rpc(
    "record_site_test_payment_webhook_evidence",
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
    console.error("test_payment_order_reconciliation_evidence_failed", {
      code: typeof evidenceError?.code === "string" ? evidenceError.code.slice(0, 16) : "unknown",
    });
    return respond(503, { error: "provider_payment_evidence_unavailable" });
  }

  // Preserve the exact capture but do not activate publishing from a
  // refunded payment, missing refund fields or competing unresolved attempt.
  if (!assessment.fulfillmentAllowed) {
    return respond(202, {
      ok: true,
      reconciled: true,
      payment: "captured_publication_pending",
      evidenceRecorded: true,
      published: false,
      retryable: true,
    });
  }

  const { data: finalRows, error: finalError } = await admin.rpc(
    "fulfill_site_test_payment_webhook_evidence",
    { p_event_id: reconciliationEventId },
  );
  const final = Array.isArray(finalRows) ? finalRows[0] : finalRows;
  if (
    finalError ||
    !final ||
    typeof final.applied !== "boolean" ||
    typeof final.slug !== "string" ||
    !final.slug ||
    typeof final.published_at !== "string"
  ) {
    // The provider capture has already been committed to the evidence ledger.
    // Never ask the customer to pay again because publication is blocked.
    console.error("test_payment_order_reconciliation_fulfillment_pending", {
      code: typeof finalError?.code === "string" ? finalError.code.slice(0, 16) : "unknown",
    });
    return respond(202, {
      ok: true,
      reconciled: true,
      payment: "captured_publication_pending",
      evidenceRecorded: true,
      published: false,
      retryable: true,
    });
  }
  return respond(200, {
    ok: true,
    reconciled: true,
    payment: "verified",
    published: true,
    slug: final.slug,
    duplicate: !final.applied,
  });
});
