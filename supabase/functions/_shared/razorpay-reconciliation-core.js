function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validOrderId(value) {
  return typeof value === "string" && /^order_[A-Za-z0-9_-]{1,120}$/.test(value);
}

function validPaymentId(value) {
  return typeof value === "string" && /^pay_[A-Za-z0-9_-]{1,120}$/.test(value);
}

/**
 * Accept exactly one Razorpay order for our unique internal receipt.
 * This parser deliberately returns no customer/payment instrument data.
 */
export function parseRazorpayReceiptOrderCollection(payload, expected) {
  if (!isRecord(payload) || !Array.isArray(payload.items) || !isRecord(expected)) {
    throw new TypeError("invalid_reconciliation_order_collection");
  }
  const matches = payload.items.filter((item) => isRecord(item) && item.receipt === expected.receipt);
  if (matches.length === 0) throw new TypeError("reconciliation_order_not_found");
  if (matches.length !== 1) throw new TypeError("reconciliation_multiple_receipt_matches");

  const order = matches[0];
  if (!validOrderId(order.id)) throw new TypeError("invalid_reconciliation_order_id");
  if (
    order.amount !== expected.amountPaise ||
    order.currency !== expected.currency ||
    order.receipt !== expected.receipt
  ) throw new TypeError("reconciliation_order_mismatch");
  if (!["created", "attempted", "paid"].includes(order.status)) {
    throw new TypeError("reconciliation_order_state_unsupported");
  }
  const amountPaid = order.amount_paid === null ? 0 : order.amount_paid;
  if (
    !Number.isSafeInteger(amountPaid) ||
    amountPaid < 0 ||
    amountPaid > order.amount
  ) throw new TypeError("reconciliation_order_paid_amount_invalid");
  if (order.status === "paid" && amountPaid !== order.amount) {
    throw new TypeError("reconciliation_order_not_fully_paid");
  }
  return {
    orderId: order.id,
    receipt: order.receipt,
    amountPaise: order.amount,
    currency: order.currency,
    status: order.status,
    amountPaid,
  };
}

/** Validate one and only one captured payment belonging to the exact order. */
export function parseRazorpayCapturedPaymentCollection(payload, expected) {
  if (!isRecord(payload) || !Array.isArray(payload.items) || !isRecord(expected)) {
    throw new TypeError("invalid_reconciliation_payment_collection");
  }
  const captured = payload.items.filter((item) =>
    isRecord(item) &&
    item.order_id === expected.orderId &&
    item.status === "captured" &&
    item.captured === true
  );
  if (captured.length === 0) throw new TypeError("reconciliation_captured_payment_not_found");
  if (captured.length !== 1) throw new TypeError("reconciliation_multiple_captured_payments");

  const payment = captured[0];
  if (!validPaymentId(payment.id)) throw new TypeError("invalid_reconciliation_payment_id");
  if (
    payment.amount !== expected.amountPaise ||
    payment.currency !== expected.currency
  ) throw new TypeError("reconciliation_payment_amount_or_currency_mismatch");
  if (
    !Number.isSafeInteger(payment.created_at) ||
    payment.created_at <= 0 ||
    payment.created_at > 8640000000000 ||
    !Number.isFinite(new Date(payment.created_at * 1000).getTime())
  ) throw new TypeError("reconciliation_payment_created_at_invalid");
  return {
    paymentId: payment.id,
    orderId: expected.orderId,
    amountPaise: payment.amount,
    currency: payment.currency,
    createdAt: payment.created_at,
    providerPayment: payment,
  };
}
