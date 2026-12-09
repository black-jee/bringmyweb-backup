// Test-only provider payload contract. Input must be the frozen, server-derived
// payable order returned by a trusted database RPC, never the HTTP request body.
// This helper does not authorize a reservation or create an entitlement.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RECEIPT = /^[A-Za-z0-9_-]{1,40}$/;

export function buildCommercialTestOrderPayload(order) {
  if (!order || typeof order !== "object" || Array.isArray(order) ||
      order.payment_mode !== "test" || order.currency !== "INR" ||
      ![order.order_id, order.quote_id, order.reservation_id].every(id => typeof id === "string" && UUID.test(id)) ||
      typeof order.receipt !== "string" || !RECEIPT.test(order.receipt) ||
      !Number.isSafeInteger(order.amount_minor) || order.amount_minor < 50000 || order.amount_minor > 10000000 ||
      ![90, 365].includes(order.duration_days)) {
    throw new TypeError("invalid_frozen_commercial_test_order");
  }
  return {
    amount: order.amount_minor,
    currency: order.currency,
    receipt: order.receipt,
    partial_payment: false,
    notes: {
      publishing_quote_id: order.quote_id,
      duration_days: String(order.duration_days),
    },
  };
}
