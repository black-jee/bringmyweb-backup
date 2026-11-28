import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  parseRazorpayOrderPaidEnvelope,
  verifyRazorpayCheckoutSignature
} from "../../supabase/functions/_shared/razorpay-webhook-core.js";

const eventTime = 1795700000;
const validOrderPaid = {
  event: "order.paid",
  created_at: eventTime,
  payload: {
    order: {
      entity: {
        id: "order_dimw_123",
        status: "paid",
        amount: 70000,
        amount_paid: 70000,
        currency: "INR"
      }
    },
    payment: {
      entity: {
        id: "pay_dimw_123",
        order_id: "order_dimw_123",
        status: "captured",
        captured: true,
        amount: 70000,
        currency: "INR"
      }
    }
  }
};

function signCheckout(orderId, paymentId, secret) {
  return createHmac("sha256", secret).update(orderId + "|" + paymentId).digest("hex");
}

test("Razorpay checkout signature verifies server order ID and payment ID", async () => {
  const orderId = "order_dimw_123";
  const paymentId = "pay_dimw_123";
  const secret = "test-only-order-secret";
  const signature = signCheckout(orderId, paymentId, secret);
  assert.equal(await verifyRazorpayCheckoutSignature(orderId, paymentId, signature, secret), true);
  assert.equal(await verifyRazorpayCheckoutSignature("order_other", paymentId, signature, secret), false);
  assert.equal(await verifyRazorpayCheckoutSignature(orderId, "pay_other", signature, secret), false);
});

test("checkout signature rejects malformed identifiers, signatures and missing secrets", async () => {
  assert.equal(await verifyRazorpayCheckoutSignature("", "pay_1", "a".repeat(64), "secret"), false);
  assert.equal(await verifyRazorpayCheckoutSignature("order_1", "", "a".repeat(64), "secret"), false);
  assert.equal(await verifyRazorpayCheckoutSignature("order_1", "pay_1", "not-a-signature", "secret"), false);
  assert.equal(await verifyRazorpayCheckoutSignature("order_1", "pay_1", "a".repeat(64), ""), false);
});

test("order.paid parser extracts only verified order and captured-payment fields", () => {
  assert.deepEqual(parseRazorpayOrderPaidEnvelope(JSON.stringify(validOrderPaid), "evt_order_paid_1"), {
    eventId: "evt_order_paid_1",
    eventType: "order.paid",
    orderId: "order_dimw_123",
    paymentId: "pay_dimw_123",
    amountPaise: 70000,
    currency: "INR",
    eventCreatedAt: new Date(eventTime * 1000).toISOString()
  });
});

test("order.paid parser rejects unsupported events and malformed event IDs", () => {
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(validOrderPaid), ""), /invalid_webhook_event_id/);
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify({ ...validOrderPaid, event: "payment.captured" }), "evt_2"), /unsupported_order_webhook_event/);
  assert.throws(() => parseRazorpayOrderPaidEnvelope("{", "evt_3"), /invalid_webhook_json/);
});

test("order.paid parser rejects a payment linked to another order", () => {
  const payload = structuredClone(validOrderPaid);
  payload.payload.payment.entity.order_id = "order_other";
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(payload), "evt_4"), /payment_order_reference_mismatch/);
});

test("order.paid parser rejects an order that is not fully paid and captured", () => {
  const unpaid = structuredClone(validOrderPaid);
  unpaid.payload.order.entity.status = "attempted";
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(unpaid), "evt_5"), /order_not_paid/);
  const uncaptured = structuredClone(validOrderPaid);
  uncaptured.payload.payment.entity.captured = false;
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(uncaptured), "evt_6"), /payment_not_captured/);
});

test("order.paid parser rejects amount and currency mismatches", () => {
  const wrongAmount = structuredClone(validOrderPaid);
  wrongAmount.payload.payment.entity.amount = 30000;
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(wrongAmount), "evt_7"), /order_amount_mismatch/);
  const wrongCurrency = structuredClone(validOrderPaid);
  wrongCurrency.payload.order.entity.currency = "USD";
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(wrongCurrency), "evt_8"), /order_currency_mismatch/);
});

test("order.paid parser requires the exact amount to be paid and safe integer values", () => {
  const partial = structuredClone(validOrderPaid);
  partial.payload.order.entity.amount_paid = 10000;
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(partial), "evt_9"), /order_amount_mismatch/);
  const fractional = structuredClone(validOrderPaid);
  fractional.payload.order.entity.amount = 70000.5;
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(fractional), "evt_10"), /order_amount_mismatch/);
});
