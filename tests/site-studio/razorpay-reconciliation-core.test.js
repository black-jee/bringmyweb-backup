import test from "node:test";
import assert from "node:assert/strict";
import {
  parseRazorpayCapturedPaymentCollection,
  parseRazorpayReceiptOrderCollection,
} from "../../supabase/functions/_shared/razorpay-reconciliation-core.js";
import { canonicalRazorpayPaymentEvidence, razorpayPaymentEvidenceHash } from "../../supabase/functions/_shared/razorpay-webhook-core.js";

const expected = {
  receipt: "dimw_1234567890abcdef1234567890abcdef",
  amountPaise: 70000,
  currency: "INR",
};
const unpaidOrder = {
  id: "order_dimw_123",
  receipt: expected.receipt,
  amount: 70000,
  amount_paid: null,
  currency: "INR",
  status: "created",
};

test("receipt lookup accepts exactly one matching unpaid order and normalizes null amount_paid", () => {
  assert.deepEqual(parseRazorpayReceiptOrderCollection({ items: [unpaidOrder] }, expected), {
    orderId: "order_dimw_123",
    receipt: expected.receipt,
    amountPaise: 70000,
    currency: "INR",
    status: "created",
    amountPaid: 0,
  });
});

test("receipt lookup rejects missing and duplicate matches", () => {
  assert.throws(() => parseRazorpayReceiptOrderCollection({ items: [] }, expected), /reconciliation_order_not_found/);
  assert.throws(() => parseRazorpayReceiptOrderCollection({ items: [unpaidOrder, unpaidOrder] }, expected), /reconciliation_multiple_receipt_matches/);
});

test("receipt lookup rejects amount, currency, receipt and unsupported-state mismatches", () => {
  assert.throws(() => parseRazorpayReceiptOrderCollection({ items: [{ ...unpaidOrder, amount: 30000 }] }, expected), /reconciliation_order_mismatch/);
  assert.throws(() => parseRazorpayReceiptOrderCollection({ items: [{ ...unpaidOrder, currency: "USD" }] }, expected), /reconciliation_order_mismatch/);
  assert.throws(() => parseRazorpayReceiptOrderCollection({ items: [{ ...unpaidOrder, receipt: "other" }] }, expected), /reconciliation_order_not_found/);
  assert.throws(() => parseRazorpayReceiptOrderCollection({ items: [{ ...unpaidOrder, status: "cancelled" }] }, expected), /reconciliation_order_state_unsupported/);
});

test("paid receipt lookup requires the full expected amount", () => {
  assert.throws(() => parseRazorpayReceiptOrderCollection({
    items: [{ ...unpaidOrder, status: "paid", amount_paid: 10000 }],
  }, expected), /reconciliation_order_not_fully_paid/);
  assert.equal(parseRazorpayReceiptOrderCollection({
    items: [{ ...unpaidOrder, status: "paid", amount_paid: 70000 }],
  }, expected).status, "paid");
});

test("payment lookup accepts exactly one captured payment for the exact order", () => {
  const payment = {
    id: "pay_dimw_123",
    order_id: "order_dimw_123",
    status: "captured",
    captured: true,
    amount: 70000,
    currency: "INR",
    created_at: 1795900000,
  };
  const parsed = parseRazorpayCapturedPaymentCollection(
    { items: [payment] },
    { orderId: "order_dimw_123", amountPaise: 70000, currency: "INR" },
  );
  assert.equal(parsed.paymentId, payment.id);
  assert.equal(parsed.orderId, payment.order_id);
  assert.equal(parsed.amountPaise, payment.amount);
  assert.equal(parsed.currency, payment.currency);
  assert.equal(parsed.createdAt, payment.created_at);
  assert.deepEqual(parsed.providerPayment, payment);
});

test("payment lookup rejects missing, duplicate, wrong-order, amount and currency matches", () => {
  const payment = {
    id: "pay_dimw_123",
    order_id: "order_dimw_123",
    status: "captured",
    captured: true,
    amount: 70000,
    currency: "INR",
    created_at: 1795900000,
  };
  const wanted = { orderId: "order_dimw_123", amountPaise: 70000, currency: "INR" };
  assert.throws(() => parseRazorpayCapturedPaymentCollection({ items: [] }, wanted), /reconciliation_captured_payment_not_found/);
  assert.throws(() => parseRazorpayCapturedPaymentCollection({ items: [payment, payment] }, wanted), /reconciliation_multiple_captured_payments/);
  assert.throws(() => parseRazorpayCapturedPaymentCollection({ items: [{ ...payment, order_id: "order_other" }] }, wanted), /reconciliation_captured_payment_not_found/);
  assert.throws(() => parseRazorpayCapturedPaymentCollection({ items: [{ ...payment, amount: 30000 }] }, wanted), /reconciliation_payment_amount_or_currency_mismatch/);
  assert.throws(() => parseRazorpayCapturedPaymentCollection({ items: [{ ...payment, currency: "USD" }] }, wanted), /reconciliation_payment_amount_or_currency_mismatch/);
  assert.throws(() => parseRazorpayCapturedPaymentCollection({ items: [{ ...payment, created_at: 0 }] }, wanted), /reconciliation_payment_created_at_invalid/);
  assert.throws(() => parseRazorpayCapturedPaymentCollection({ items: [{ ...payment, created_at: Number.MAX_SAFE_INTEGER }] }, wanted), /reconciliation_payment_created_at_invalid/);
});


test("capture evidence digest ignores mutable provider metadata but binds every payment identity field", async () => {
  const captured = {
    id: "pay_dimw_123",
    order_id: "order_dimw_123",
    amount: 70000,
    currency: "INR",
    status: "captured",
    captured: true,
    created_at: 1795900000,
    method: "upi",
    fee: 1200,
    tax: 180,
  };
  const changedSnapshot = {
    ...captured,
    fee: 1500,
    tax: 225,
    settlement_id: "settl_123",
    acquirer_data: { rrn: "123456789012" },
  };
  assert.equal(
    canonicalRazorpayPaymentEvidence(captured),
    JSON.stringify({
      id: captured.id,
      order_id: captured.order_id,
      amount: captured.amount,
      currency: captured.currency,
      status: captured.status,
      captured: captured.captured,
      created_at: captured.created_at,
    }),
  );
  assert.equal(
    await razorpayPaymentEvidenceHash(captured),
    await razorpayPaymentEvidenceHash(changedSnapshot),
  );
  assert.notEqual(
    await razorpayPaymentEvidenceHash(captured),
    await razorpayPaymentEvidenceHash({ ...captured, amount: 30000 }),
  );
  assert.notEqual(
    await razorpayPaymentEvidenceHash(captured),
    await razorpayPaymentEvidenceHash({ ...captured, order_id: "order_other" }),
  );
  assert.throws(
    () => canonicalRazorpayPaymentEvidence({ ...captured, captured: false }),
    /invalid_captured_payment_evidence/,
  );
});
