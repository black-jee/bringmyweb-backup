// Customer presentation only. Server SQL independently verifies entitlement and locks orders.
const OPEN = new Set(["pending", "requesting", "provider_unknown", "created"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLANS = new Map([["publish_1_month",30000],["publish_3_months",70000],["publish_6_months",120000]]);
const validDate = value => typeof value === "string" && Number.isFinite(Date.parse(value));
export function isVerifiedHistoricalPayment(row) {
  return row?.order_status === "paid" && row.verification_status === "verified" && row.webhook_status === "processed" &&
    UUID.test(row.transaction_id || "") && PLANS.get(row.plan_id) === row.amount_minor && row.currency === "INR" &&
    /^order_[A-Za-z0-9_-]{1,120}$/.test(row.order_id || "") && /^pay_[A-Za-z0-9_-]{1,120}$/.test(row.payment_id || "") &&
    validDate(row.paid_at) && validDate(row.checkout_verified_at) && validDate(row.webhook_processed_at);
}
export function selectBlockingTestOrder(history) {
  if (!Array.isArray(history)) throw new Error("Order history could not be confirmed.");
  const ids = new Set();
  for (const row of history) {
    if (!row || !UUID.test(row.transaction_id || "") || ids.has(row.transaction_id) ||
      (!OPEN.has(row.order_status) && !["paid","failed"].includes(row.order_status))) {
      throw new Error("Order history contains an unconfirmed status. Refresh or contact support before paying.");
    }
    ids.add(row.transaction_id);
  }
  const open = history.filter(row => OPEN.has(row.order_status));
  if (open.length > 1) throw new Error("Multiple unresolved orders need reconciliation. Contact support before paying.");
  return open[0] || history.find(row => row.order_status === "paid" && !isVerifiedHistoricalPayment(row)) || null;
}
