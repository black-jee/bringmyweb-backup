import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  parseRazorpayOrderPaidEnvelope,
  verifyRazorpayWebhookSignature,
} from "../../supabase/functions/_shared/razorpay-webhook-core.js";

const webhookPath = new URL("../../supabase/functions/razorpay-test-payment-upgrade-webhook/index.ts", import.meta.url);
const configPath = new URL("../../supabase/config.toml", import.meta.url);

function signed(bytes, secret) {
  return createHmac("sha256", secret).update(bytes).digest("hex");
}

function validPayload(overrides = {}) {
  const order = {
    id: "order_upgrade_123",
    status: "paid",
    amount: 88889,
    amount_paid: 88889,
    currency: "INR",
  };
  const payment = {
    id: "pay_upgrade_123",
    order_id: "order_upgrade_123",
    status: "captured",
    captured: true,
    amount: 88889,
    currency: "INR",
  };
  return {
    event: "order.paid",
    created_at: 1795500000,
    payload: {
      order: { entity: { ...order, ...(overrides.order || {}) } },
      payment: { entity: { ...payment, ...(overrides.payment || {}) } },
    },
  };
}

test("upgrade webhook parser accepts only fully captured, exact-amount order.paid evidence", () => {
  const body = JSON.stringify(validPayload());
  assert.deepEqual(parseRazorpayOrderPaidEnvelope(body, "evt_upgrade_paid_123"), {
    eventId: "evt_upgrade_paid_123",
    eventType: "order.paid",
    orderId: "order_upgrade_123",
    paymentId: "pay_upgrade_123",
    amountPaise: 88889,
    currency: "INR",
    eventCreatedAt: new Date(1795500000 * 1000).toISOString(),
  });
});

test("upgrade webhook parser rejects unsupported, unpaid, uncaptured, mismatched and non-INR events", () => {
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify({ ...validPayload(), event: "payment.captured" }), "evt_1"), /unsupported_order_webhook_event/);
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(validPayload({ order: { status: "attempted" } })), "evt_2"), /order_not_paid/);
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(validPayload({ payment: { captured: false } })), "evt_3"), /payment_not_captured/);
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(validPayload({ payment: { order_id: "order_other" } })), "evt_4"), /payment_order_reference_mismatch/);
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(validPayload({ order: { amount_paid: 88888 } })), "evt_5"), /order_amount_mismatch/);
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(validPayload({ payment: { currency: "USD" } })), "evt_6"), /order_currency_mismatch/);
  assert.throws(() => parseRazorpayOrderPaidEnvelope(JSON.stringify(validPayload()), ""), /invalid_webhook_event_id/);
});

test("upgrade webhook verifies HMAC against the exact raw request bytes", async () => {
  const secret = "test-only-upgrade-webhook-secret";
  const raw = new TextEncoder().encode(JSON.stringify(validPayload()));
  assert.equal(await verifyRazorpayWebhookSignature(raw, signed(raw, secret), secret), true);
  const changed = new TextEncoder().encode(JSON.stringify(validPayload({ order: { amount_paid: 88888 } })));
  assert.equal(await verifyRazorpayWebhookSignature(changed, signed(raw, secret), secret), false);
  assert.equal(await verifyRazorpayWebhookSignature(raw, "bad-signature", secret), false);
});

test("upgrade webhook is public at the gateway but requires its own Test Mode HMAC", async () => {
  const [source, config] = await Promise.all([
    readFile(webhookPath, "utf8"),
    readFile(configPath, "utf8"),
  ]);
  assert.match(config, /\[functions\.razorpay-test-payment-upgrade-webhook\]\s+verify_jwt = false/);
  assert.match(source, /DIMW_TEST_PAYMENT_LANE_ENABLED/);
  assert.match(source, /RAZORPAY_MODE/);
  assert.match(source, /RAZORPAY_TEST_WEBHOOK_SECRET/);
  assert.match(source, /readBodyLimited\(req, 1_000_000\)/);
  const signatureCall = source.indexOf("if (!await verifyRazorpayWebhookSignature");
  const parseCall = source.indexOf("event = parseRazorpayOrderPaidEnvelope");
  assert.ok(signatureCall >= 0 && parseCall > signatureCall);
});

test("upgrade webhook records evidence before fulfillment and returns retryable failures", async () => {
  const source = await readFile(webhookPath, "utf8");
  const context = source.indexOf('"get_site_test_payment_upgrade_webhook_context"');
  const evidence = source.indexOf('"record_site_test_payment_upgrade_evidence"');
  const fulfillment = source.indexOf('"fulfill_site_test_payment_upgrade_evidence"');
  assert.ok(context >= 0 && evidence > context && fulfillment > evidence);
  assert.match(source, /return json\(503, \{ error: "upgrade_order_reconciliation_pending" \}\)/);
  assert.match(source, /return json\(503, \{ error: "upgrade_payment_evidence_unavailable" \}\)/);
  assert.match(source, /error: "upgrade_fulfillment_pending",[\s\S]*evidenceRecorded: true/);
  assert.match(source, /upgradeApplied: fulfillment\.applied/);
});

test("existing Test Mode webhook routes signed upgrades without changing ordinary purchase fulfillment", async () => {
  const source = await readFile(new URL("../../supabase/functions/razorpay-test-order-webhook/index.ts", import.meta.url), "utf8");
  const signature = source.indexOf("if (!await verifyRazorpayWebhookSignature");
  const lookup = source.indexOf('"get_site_test_payment_upgrade_webhook_context"');
  const upgradeEvidence = source.indexOf('"record_site_test_payment_upgrade_evidence"');
  const upgradeFulfill = source.indexOf('"fulfill_site_test_payment_upgrade_evidence"');
  const originalEvidence = source.indexOf('"record_site_test_payment_webhook_evidence"');
  const originalFulfill = source.indexOf('"fulfill_site_test_payment_webhook_evidence"');
  assert.ok(signature >= 0 && signature < lookup && lookup < upgradeEvidence && upgradeEvidence < upgradeFulfill && upgradeFulfill < originalEvidence && originalEvidence < originalFulfill);
  assert.match(source, /if \(upgradeLookupError\) \{\s*return json\(503/);
  assert.match(source, /if \(context\) \{/);
  assert.match(source, /Number\(context.amount_minor\) !== event.amountPaise/);
  assert.match(source, /upgradeApplied: fulfillment\.applied/);
});
