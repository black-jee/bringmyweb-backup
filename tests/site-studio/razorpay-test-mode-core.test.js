import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import {
  parseRazorpayOrderPaidEnvelope,
  sha256Hex,
  verifyRazorpayWebhookSignature,
} from "../../supabase/functions/_shared/razorpay-webhook-core.js";
import {
  parseRazorpayCapturedPaymentCollection,
  parseRazorpayReceiptOrderCollection,
} from "../../supabase/functions/_shared/razorpay-reconciliation-core.js";

globalThis.crypto ??= webcrypto;

const secret = "test-webhook-secret-only-for-unit-tests";
const orderId = "order_unit_test_123";
const paymentId = "pay_unit_test_123";
const receipt = "test_receipt_unit_123";
const body = {
  event: "order.paid",
  created_at: 1795860000,
  payload: {
    order: { entity: {
      id: orderId, status: "paid", amount: 70000, amount_paid: 70000,
      currency: "INR", receipt,
    } },
    payment: { entity: {
      id: paymentId, order_id: orderId, status: "captured", captured: true,
      amount: 70000, currency: "INR",
    } },
  },
};

async function signatureFor(bytes) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, bytes);
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

test("Test Mode webhook accepts only a valid raw-body HMAC and matching order.paid capture", async () => {
  const raw = new TextEncoder().encode(JSON.stringify(body));
  const signature = await signatureFor(raw);
  assert.equal(await verifyRazorpayWebhookSignature(raw, signature, secret), true);
  assert.equal(await verifyRazorpayWebhookSignature(raw, "0".repeat(64), secret), false);
  assert.equal(await verifyRazorpayWebhookSignature(raw, signature, ""), false);

  const parsed = parseRazorpayOrderPaidEnvelope(new TextDecoder().decode(raw), "evt_unit_test_1");
  assert.equal(parsed.orderId, orderId);
  assert.equal(parsed.paymentId, paymentId);
  assert.equal(parsed.amountPaise, 70000);
  assert.equal(parsed.currency, "INR");
  assert.equal(parsed.eventType, "order.paid");
  assert.match(await sha256Hex(raw), /^[a-f0-9]{64}$/);
});

test("Test Mode webhook rejects failed, mismatched, and unsupported events", () => {
  const failed = structuredClone(body);
  failed.payload.payment.entity.status = "failed";
  failed.payload.payment.entity.captured = false;
  assert.throws(
    () => parseRazorpayOrderPaidEnvelope(JSON.stringify(failed), "evt_failed"),
    /payment_not_captured/,
  );

  const mismatch = structuredClone(body);
  mismatch.payload.payment.entity.order_id = "order_another";
  assert.throws(
    () => parseRazorpayOrderPaidEnvelope(JSON.stringify(mismatch), "evt_mismatch"),
    /payment_order_reference_mismatch/,
  );

  const unsupported = structuredClone(body);
  unsupported.event = "payment.failed";
  assert.throws(
    () => parseRazorpayOrderPaidEnvelope(JSON.stringify(unsupported), "evt_unsupported"),
    /unsupported_order_webhook_event/,
  );
  assert.throws(
    () => parseRazorpayOrderPaidEnvelope(JSON.stringify(body), ""),
    /invalid_webhook_event_id/,
  );
});

test("reconciliation accepts one exact provider order and rejects ambiguous or mismatched orders", () => {
  const expected = { receipt, amountPaise: 70000, currency: "INR" };
  const order = {
    id: orderId, receipt, amount: 70000, amount_paid: 70000,
    currency: "INR", status: "paid",
  };
  const parsed = parseRazorpayReceiptOrderCollection({ items: [order] }, expected);
  assert.equal(parsed.orderId, orderId);
  assert.equal(parsed.status, "paid");

  assert.throws(
    () => parseRazorpayReceiptOrderCollection({ items: [order, order] }, expected),
    /reconciliation_multiple_receipt_matches/,
  );
  assert.throws(
    () => parseRazorpayReceiptOrderCollection({ items: [{ ...order, amount: 30000 }] }, expected),
    /reconciliation_order_mismatch/,
  );
  assert.throws(
    () => parseRazorpayReceiptOrderCollection({ items: [{ ...order, status: "cancelled", amount_paid: 0 }] }, expected),
    /reconciliation_order_state_unsupported/,
  );
});

test("reconciliation requires exactly one captured payment for the exact order and amount", () => {
  const expected = { orderId, amountPaise: 70000, currency: "INR" };
  const payment = {
    id: paymentId, order_id: orderId, status: "captured",
    captured: true, amount: 70000, currency: "INR", created_at: 1764450000,
  };
  const parsed = parseRazorpayCapturedPaymentCollection({ items: [payment] }, expected);
  assert.equal(parsed.paymentId, paymentId);

  assert.throws(
    () => parseRazorpayCapturedPaymentCollection({ items: [{ ...payment, status: "failed", captured: false }] }, expected),
    /reconciliation_captured_payment_not_found/,
  );
  assert.throws(
    () => parseRazorpayCapturedPaymentCollection({ items: [payment, payment] }, expected),
    /reconciliation_multiple_captured_payments/,
  );
  assert.throws(
    () => parseRazorpayCapturedPaymentCollection({ items: [{ ...payment, amount: 30000 }] }, expected),
    /reconciliation_payment_amount_or_currency_mismatch/,
  );
});
