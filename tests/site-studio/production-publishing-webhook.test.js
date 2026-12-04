import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const webhook = readFileSync(
  new URL("../../supabase/functions/razorpay-site-publishing-webhook/index.ts", import.meta.url),
  "utf8",
);
const config = readFileSync(new URL("../../supabase/config.toml", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));

test("Production Site Studio webhook is public only at the HTTP layer and verifies Razorpay signature", () => {
  assert.match(config, /\[functions\.razorpay-site-publishing-webhook\]\s+verify_jwt = false/);
  assert.match(webhook, /Deno\.env\.get\("RAZORPAY_MODE"\) !== "test"/);
  assert.match(webhook, /RAZORPAY_WEBHOOK_SECRET/);
  assert.match(webhook, /readBodyLimited\(req, 1_000_000\)/);
  assert.match(webhook, /verifyRazorpayWebhookSignature\(rawBody, signature, webhookSecret\)/);
  assert.match(webhook, /parseRazorpayOrderPaidEnvelope\(\s*rawText/);
  assert.match(webhook, /sha256Hex\(rawBody\)/);
});

test("Captured-payment evidence is committed before entitlement fulfillment", () => {
  const recordAt = webhook.indexOf('"record_site_publishing_payment_evidence"');
  const fulfillAt = webhook.indexOf('"fulfill_site_publishing_payment_evidence"');
  assert.ok(recordAt >= 0);
  assert.ok(fulfillAt > recordAt);
  assert.match(webhook, /p_verification_source: "webhook"/);
  assert.match(webhook, /evidenceRecorded: true/);
  assert.doesNotMatch(webhook, /DIMW_BILLING_(?:CHECKOUT|TERMS|TAX|ADULT|PUBLIC)/);
});

test("Account-unavailable fulfillment preserves evidence and acknowledges the provider event", () => {
  assert.match(webhook, /fulfillmentError\.code === "42501"/);
  assert.match(webhook, /fulfillmentError\.message\.includes\("account_unavailable"\)/);
  assert.match(webhook, /return json\(200, \{[\s\S]*?evidenceRecorded: true,[\s\S]*?fulfillmentPending: true/);
});

test("The webhook cannot create orders, accept client amounts, or publish sites", () => {
  assert.doesNotMatch(webhook, /create_site_publishing_order/);
  assert.doesNotMatch(webhook, /publish_site_version/);
  assert.doesNotMatch(webhook, /req\.json\(\)/);
});

test("The Edge Function type-check command includes customer recovery and the Production webhook", () => {
  const edgeChecks = packageJson.scripts["test:billing-edge-runtime"];
  assert.equal(edgeChecks.includes("reconcile-my-site-publishing-order/index.ts"), true);
  assert.equal(edgeChecks.includes("razorpay-site-publishing-webhook/index.ts"), true);
});
