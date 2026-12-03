const encoder = new TextEncoder();

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeHexEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

export async function sha256Hex(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("Expected raw request bytes.");
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return toHex(new Uint8Array(digest));
}

/**
 * Hash only the immutable identity and capture fields of a Razorpay payment.
 * Provider snapshots can gain mutable settlement/refund metadata after
 * capture; those fields must not turn an idempotent retry into an event-ID
 * collision. Property order is explicit so the digest is deterministic.
 */
export function canonicalRazorpayPaymentEvidence(payment) {
  if (!payment || typeof payment !== "object" || Array.isArray(payment)) {
    throw new TypeError("invalid_captured_payment_evidence");
  }
  const { id, order_id, amount, currency, status, captured, created_at } = payment;
  if (
    typeof id !== "string" || !/^pay_[A-Za-z0-9_-]{1,120}$/.test(id) ||
    typeof order_id !== "string" || !/^order_[A-Za-z0-9_-]{1,120}$/.test(order_id) ||
    !Number.isSafeInteger(amount) || amount <= 0 ||
    currency !== "INR" ||
    status !== "captured" ||
    captured !== true ||
    !Number.isSafeInteger(created_at) || created_at <= 0 ||
    created_at > 8640000000000
  ) {
    throw new TypeError("invalid_captured_payment_evidence");
  }
  return JSON.stringify({ id, order_id, amount, currency, status, captured, created_at });
}

export async function razorpayPaymentEvidenceHash(payment) {
  return sha256Hex(encoder.encode(canonicalRazorpayPaymentEvidence(payment)));
}

export async function verifyRazorpayWebhookSignature(rawBodyBytes, signature, secret) {
  if (!(rawBodyBytes instanceof Uint8Array) || typeof secret !== "string" || secret.length === 0) return false;
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, rawBodyBytes));
  return constantTimeHexEqual(toHex(expected), signature.toLowerCase());
}

export function parseRazorpayWebhookEnvelope(rawBodyText, providerEventId) {
  if (typeof rawBodyText !== "string" || rawBodyText.length === 0) {
    throw new TypeError("invalid_webhook_body");
  }
  const eventId = typeof providerEventId === "string" ? providerEventId.trim() : "";
  if (!eventId || eventId.length > 128 || !/^[\x20-\x7e]+$/.test(eventId)) {
    throw new TypeError("invalid_webhook_event_id");
  }

  let payload;
  try {
    payload = JSON.parse(rawBodyText);
  } catch {
    throw new TypeError("invalid_webhook_json");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("invalid_webhook_payload");
  }

  const eventType = typeof payload.event === "string" ? payload.event : "";
  const allowedEvents = new Set([
    "subscription.authenticated",
    "subscription.activated",
    "subscription.charged",
    "subscription.pending",
    "subscription.halted",
    "subscription.cancelled",
    "subscription.paused",
    "subscription.resumed",
    "subscription.updated",
    "subscription.completed",
    "payment.failed",
    "payment.captured",
  ]);
  if (!allowedEvents.has(eventType)) throw new TypeError("unsupported_webhook_event");

  const createdAt = payload.created_at;
  if (!Number.isSafeInteger(createdAt) || createdAt <= 0 || createdAt > 8640000000000) {
    throw new TypeError("invalid_webhook_created_at");
  }
  const eventCreatedAt = new Date(createdAt * 1000);
  if (Number.isNaN(eventCreatedAt.getTime())) throw new TypeError("invalid_webhook_created_at");

  const subscriptionEntity = payload.payload?.subscription?.entity;
  const paymentEntity = payload.payload?.payment?.entity;
  if (subscriptionEntity?.id !== null && subscriptionEntity?.id !== undefined && typeof subscriptionEntity.id !== "string") {
    throw new TypeError("invalid_subscription_reference");
  }
  if (paymentEntity?.subscription_id !== null && paymentEntity?.subscription_id !== undefined
      && typeof paymentEntity.subscription_id !== "string") {
    throw new TypeError("invalid_payment_subscription_reference");
  }
  const subscriptionEntityId = typeof subscriptionEntity?.id === "string"
    ? subscriptionEntity.id.trim()
    : "";
  const paymentSubscriptionId = typeof paymentEntity?.subscription_id === "string"
    ? paymentEntity.subscription_id.trim()
    : "";
  if (subscriptionEntityId && paymentSubscriptionId && subscriptionEntityId !== paymentSubscriptionId) {
    throw new TypeError("subscription_reference_mismatch");
  }
  if (eventType.startsWith("subscription.") && !subscriptionEntityId) {
    throw new TypeError("subscription_reference_required");
  }
  const subscriptionId = subscriptionEntityId || paymentSubscriptionId;
  const paymentId = typeof paymentEntity?.id === "string" ? paymentEntity.id.trim() : "";
  const optionalTimestamp = (value, code) => {
    if (value === null || value === undefined) return null;
    if (!Number.isSafeInteger(value) || value <= 0 || value > 8640000000000) {
      throw new TypeError(code);
    }
    const date = new Date(value * 1000);
    if (Number.isNaN(date.getTime())) throw new TypeError(code);
    return date.toISOString();
  };
  const billingPeriodStart = optionalTimestamp(subscriptionEntity?.current_start, "invalid_billing_period_start");
  const billingPeriodEnd = optionalTimestamp(subscriptionEntity?.current_end, "invalid_billing_period_end");
  if (billingPeriodStart && billingPeriodEnd && new Date(billingPeriodEnd) < new Date(billingPeriodStart)) {
    throw new TypeError("invalid_billing_period");
  }
  const rawProviderStatus = subscriptionEntity?.status;
  const allowedProviderStatuses = new Set([
    "created",
    "authenticated",
    "active",
    "pending",
    "halted",
    "paused",
    "cancelled",
    "completed",
    "expired",
  ]);
  if (rawProviderStatus !== null && rawProviderStatus !== undefined) {
    if (typeof rawProviderStatus !== "string" || !allowedProviderStatuses.has(rawProviderStatus.trim())) {
      throw new TypeError("invalid_webhook_subscription_status");
    }
  }
  const providerSubscriptionStatus = typeof rawProviderStatus === "string"
    ? rawProviderStatus.trim()
    : null;

  if (!subscriptionId || subscriptionId.length > 128 || (paymentId && paymentId.length > 128)) {
    throw new TypeError("subscription_reference_required");
  }

  return {
    eventId,
    eventType,
    subscriptionId,
    paymentId: paymentId || null,
    eventCreatedAt: eventCreatedAt.toISOString(),
    billingPeriodStart,
    billingPeriodEnd,
    providerSubscriptionStatus,
  };
}


/**
 * Verify Razorpay Standard Checkout's order/payment signature.
 * The order ID must be the server-stored order ID, not an untrusted amount
 * or plan identifier supplied by the browser.
 */
export async function verifyRazorpayCheckoutSignature(orderId, paymentId, signature, keySecret) {
  if (
    typeof orderId !== "string" || !/^order_[A-Za-z0-9_-]{1,120}$/.test(orderId) ||
    typeof paymentId !== "string" || !/^pay_[A-Za-z0-9_-]{1,120}$/.test(paymentId) ||
    typeof keySecret !== "string" || keySecret.length === 0 ||
    typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)
  ) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(keySecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const message = encoder.encode(orderId + "|" + paymentId);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return constantTimeHexEqual(toHex(expected), signature.toLowerCase());
}

/**
 * Parse only the minimal fields required from Razorpay's order.paid event.
 * Call this only after verifying the webhook HMAC over the original bytes.
 */
export function parseRazorpayOrderPaidEnvelope(rawBodyText, providerEventId) {
  if (typeof rawBodyText !== "string" || rawBodyText.length === 0) {
    throw new TypeError("invalid_webhook_body");
  }
  const eventId = typeof providerEventId === "string" ? providerEventId.trim() : "";
  if (!eventId || eventId.length > 128 || !/^[\x20-\x7e]+$/.test(eventId)) {
    throw new TypeError("invalid_webhook_event_id");
  }

  let payload;
  try {
    payload = JSON.parse(rawBodyText);
  } catch {
    throw new TypeError("invalid_webhook_json");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("invalid_webhook_payload");
  }
  if (payload.event !== "order.paid") throw new TypeError("unsupported_order_webhook_event");

  const createdAt = payload.created_at;
  if (!Number.isSafeInteger(createdAt) || createdAt <= 0 || createdAt > 8640000000000) {
    throw new TypeError("invalid_webhook_created_at");
  }
  const eventCreatedAt = new Date(createdAt * 1000);
  if (Number.isNaN(eventCreatedAt.getTime())) throw new TypeError("invalid_webhook_created_at");

  const order = payload.payload?.order?.entity;
  const payment = payload.payload?.payment?.entity;
  const orderId = typeof order?.id === "string" ? order.id.trim() : "";
  const paymentId = typeof payment?.id === "string" ? payment.id.trim() : "";
  if (!/^order_[A-Za-z0-9_-]{1,120}$/.test(orderId)) throw new TypeError("invalid_order_reference");
  if (!/^pay_[A-Za-z0-9_-]{1,120}$/.test(paymentId)) throw new TypeError("invalid_payment_reference");
  if (order.status !== "paid") throw new TypeError("order_not_paid");
  if (payment.status !== "captured" || payment.captured !== true) {
    throw new TypeError("payment_not_captured");
  }
  if (payment.order_id !== orderId) throw new TypeError("payment_order_reference_mismatch");
  if (
    !Number.isSafeInteger(order.amount) || order.amount <= 0 ||
    !Number.isSafeInteger(order.amount_paid) || order.amount_paid !== order.amount ||
    payment.amount !== order.amount
  ) throw new TypeError("order_amount_mismatch");
  if (order.currency !== "INR" || payment.currency !== "INR") {
    throw new TypeError("order_currency_mismatch");
  }

  return {
    eventId,
    eventType: "order.paid",
    orderId,
    paymentId,
    amountPaise: order.amount,
    currency: "INR",
    eventCreatedAt: eventCreatedAt.toISOString()
  };
}
