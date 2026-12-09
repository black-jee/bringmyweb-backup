// Test-only provider payload contract. Input must be the frozen, server-derived
// payable order returned by a trusted database RPC, never the HTTP request body.
// This helper does not authorize a reservation or create an entitlement.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RECEIPT = /^[A-Za-z0-9_-]{1,40}$/;

function flexOrderValid(o){return o?.exception_discount_bps==null&&o?.plan_id==="commercial_test_flex"&&o.price_reason==="flex"&&Number.isInteger(o.duration_days)&&o.duration_days>=1&&o.duration_days<=30&&Number.isInteger(o.flex_daily_minor)&&o.flex_daily_minor>=1000&&o.flex_daily_minor<=10000&&o.amount_minor===o.duration_days*o.flex_daily_minor}
function monthlyOrderValid(o){return o?.plan_id==="commercial_test_monthly"&&o.price_reason==="monthly"&&o.duration_days===30&&o.flex_daily_minor==null&&o.exception_discount_bps==null&&Number.isSafeInteger(o.amount_minor)&&o.amount_minor>=1000&&o.amount_minor<=10000000&&o.renewal_minor===o.amount_minor}
function regularOrderValid(o){return o&&[90,365].includes(o.duration_days)&&Number.isSafeInteger(o.amount_minor)&&o.amount_minor>=50000&&o.amount_minor<=10000000&&!["flex","exceptional","monthly"].includes(o.price_reason)&&o.exception_discount_bps==null&&o.flex_daily_minor==null&&(o.plan_id==null||o.plan_id===(o.duration_days===90?"commercial_test_90d":"commercial_test_365d"))}

function exceptionalOrderValid(o){return !!o&&o.price_reason==="exceptional"&&[90,365].includes(o.duration_days)&&o.plan_id===(o.duration_days===90?"commercial_test_90d":"commercial_test_365d")&&o.flex_daily_minor==null&&Number.isInteger(o.exception_discount_bps)&&o.exception_discount_bps>=1&&o.exception_discount_bps<=9000&&Number.isSafeInteger(o.renewal_minor)&&o.renewal_minor>=50000&&o.renewal_minor<=10000000&&o.amount_minor===Math.ceil(o.renewal_minor*(10000-o.exception_discount_bps)/10000)}

export function buildCommercialTestOrderPayload(order) {
  if (!order || typeof order !== "object" || Array.isArray(order) ||
      order.payment_mode !== "test" || order.currency !== "INR" ||
      ![order.order_id, order.quote_id, order.reservation_id].every(id => typeof id === "string" && UUID.test(id)) ||
      typeof order.receipt !== "string" || !RECEIPT.test(order.receipt) ||
      !(monthlyOrderValid(order) || flexOrderValid(order) || exceptionalOrderValid(order) || regularOrderValid(order))) {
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
