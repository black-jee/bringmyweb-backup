import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { getSitePublishingCorsHeaders, isAllowedSitePublishingOrigin } from "../_shared/site-publishing-cors.js";
import {
  parseRazorpayCapturedPaymentCollection,
  parseRazorpayReceiptOrderCollection,
} from "../_shared/razorpay-reconciliation-core.js";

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
  if (!supabaseUrl || !serviceRoleKey || !keyId || !keySecret || (!internalAuthorized && !anonKey)) {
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

  if (providerOrder.status !== "paid") {
    return respond(200, { ok: true, reconciled: true, payment: "not_paid" });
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
    return respond(conflict ? 409 : 202, {
      ok: true,
      reconciled: true,
      payment: conflict ? "manual_review" : "awaiting_verified_webhook",
    });
  }

  const { data: finalRows, error: finalError } = await admin.rpc(
    "complete_site_test_payment_order",
    {
      p_provider_order_id: payment.orderId,
      p_provider_payment_id: payment.paymentId,
      p_amount_minor: payment.amountPaise,
      p_currency: payment.currency,
    },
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
    // Razorpay capture is independently confirmed at this point. Preserve
    // that fact for the owner and expose a retryable publication-pending
    // state; never send the customer back through checkout or request payment.
    console.error("test_payment_order_reconciliation_finalize_failed", {
      code: typeof finalError?.code === "string" ? finalError.code.slice(0, 16) : "unknown",
    });
    return respond(202, {
      ok: true,
      reconciled: true,
      payment: "captured_publication_pending",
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
