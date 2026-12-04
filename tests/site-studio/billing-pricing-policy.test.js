import test from "node:test";
import assert from "node:assert/strict";
import {
  FREE_PUBLISHING_TRIAL,
  PUBLISHING_PLANS,
  PUBLISHING_BILLING_POLICY,
  calculateTrialExpiry,
  calculatePublishingExpiry,
  getPublishingPlan,
  buildRazorpayOrderPayload
} from "../../supabase/functions/_shared/site-publishing-plans.js";

test("free trial is 24 hours, free, payment-method-free and once per account", () => {
  assert.equal(FREE_PUBLISHING_TRIAL.amountPaise, 0);
  assert.equal(FREE_PUBLISHING_TRIAL.durationHours, 24);
  assert.equal(FREE_PUBLISHING_TRIAL.requiresPayment, false);
  assert.equal(FREE_PUBLISHING_TRIAL.oncePerAccount, true);
  assert.equal(PUBLISHING_BILLING_POLICY.trialRequiresPaymentMethod, false);
  assert.equal(PUBLISHING_BILLING_POLICY.trialOncePerAccount, true);
});

test("paid publishing catalogue contains only the approved three one-time plans", () => {
  assert.deepEqual(PUBLISHING_PLANS.map(({ id, durationDays, amountPaise, amountRupees, savingsRupees }) => ({ id, durationDays, amountPaise, amountRupees, savingsRupees })), [
    { id: "publish_1_month", durationDays: 30, amountPaise: 30000, amountRupees: 300, savingsRupees: 0 },
    { id: "publish_3_months", durationDays: 90, amountPaise: 70000, amountRupees: 700, savingsRupees: 200 },
    { id: "publish_6_months", durationDays: 180, amountPaise: 120000, amountRupees: 1200, savingsRupees: 600 }
  ]);
  assert.ok(PUBLISHING_PLANS.every((plan) => plan.currency === "INR" && plan.paymentMode === "one_time" && plan.recurring === false));
  assert.equal(PUBLISHING_PLANS[1].savingsRupees, 200);
  assert.equal(PUBLISHING_PLANS[2].savingsRupees, 600);
});

test("plan lookup rejects unknown identifiers instead of guessing a price", () => {
  assert.equal(getPublishingPlan("publish_3_months").amountPaise, 70000);
  assert.equal(getPublishingPlan("publish_12_months"), null);
});

test("trial expiry is exactly 24 hours after the first eligible publication", () => {
  assert.equal(calculateTrialExpiry("2026-11-25T10:00:00.000Z"), "2026-11-26T10:00:00.000Z");
});

test("paid expiry uses the fixed published duration for each plan", () => {
  const start = "2026-11-25T10:00:00.000Z";
  assert.equal(calculatePublishingExpiry(start, "publish_1_month"), "2026-12-25T10:00:00.000Z");
  assert.equal(calculatePublishingExpiry(start, "publish_3_months"), "2027-02-23T10:00:00.000Z");
  assert.equal(calculatePublishingExpiry(start, "publish_6_months"), "2027-05-24T10:00:00.000Z");
});

test("expiry helpers reject invalid dates and unknown plans", () => {
  assert.throws(() => calculateTrialExpiry("not-a-date"), /valid publishing start time/);
  assert.throws(() => calculatePublishingExpiry("2026-11-25T10:00:00Z", "free"), /supported publishing plan/);
});

test("expired access is designed to unpublish while preserving saved website content", () => {
  assert.equal(PUBLISHING_BILLING_POLICY.expiryUnpublishesWebsite, true);
  assert.equal(PUBLISHING_BILLING_POLICY.preserveWebsiteContentOnExpiry, true);
  assert.equal(PUBLISHING_BILLING_POLICY.automaticRenewal, false);
});

test("Billing UI displays the catalog but cannot start a checkout", async () => {
  const { readFile } = await import("node:fs/promises");
  const workspace = await readFile(new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url), "utf8");
  assert.match(workspace, /FREE_PUBLISHING_TRIAL, PUBLISHING_PLANS/);
  assert.match(workspace, /PUBLISHING_PLANS\.map/);
  assert.match(workspace, /plan\.amountRupees/);
  assert.match(workspace, /plan\.savingsRupees/);
  assert.match(workspace, /No automatic renewal/);
  assert.match(workspace, /Checkout is disabled, so no charges can be taken/);
  assert.match(workspace, /account-wide trial claim and automatic expiry are not active in this Preview/);
  assert.match(workspace, /Each account may publish one website on a single 24-hour free trial/);
  assert.match(workspace, /Trial activation is not available in this Preview yet/);
  assert.match(workspace, /PLANNED PUBLISHING OFFER/);
  assert.match(workspace, /PLANNED ONE-TIME PRICE/);
  const billingStart = workspace.indexOf('if (screen === "billing") return <StudioRefreshShell');
  const billingEnd = workspace.indexOf('if (screen === "templates")', billingStart);
  assert.ok(billingStart >= 0 && billingEnd > billingStart, "read-only billing page boundary exists");
  const billingPage = workspace.slice(billingStart, billingEnd);
  assert.match(workspace, /planned 24-hour trial will begin on first publication after trial activation is enabled/);
  assert.doesNotMatch(workspace, /Start with a free 24-hour publishing trial/);
  assert.doesNotMatch(billingPage, /checkout\.open|razorpay\.com|create-site-billing-order|create-site-publishing-order/);
  assert.doesNotMatch(billingPage, /checkout\.open|razorpay\.com|create-site-billing-order|create-site-publishing-order/);
});

test("Razorpay order payload derives amount, currency and duration from the server plan allowlist", () => {
  assert.deepEqual(buildRazorpayOrderPayload("publish_1_month", "dimw_receipt_1"), {
    amount: 30000,
    currency: "INR",
    receipt: "dimw_receipt_1",
    partial_payment: false,
    notes: { publishing_plan_id: "publish_1_month", duration_days: "30" }
  });
  assert.equal(buildRazorpayOrderPayload("publish_3_months", "dimw_receipt_3").amount, 70000);
  assert.equal(buildRazorpayOrderPayload("publish_6_months", "dimw_receipt_6").amount, 120000);
  assert.throws(() => buildRazorpayOrderPayload("publish_12_months", "receipt"), /supported publishing plan/);
  assert.throws(() => buildRazorpayOrderPayload("publish_1_month", "x".repeat(41)), /valid unique order receipt/);
});


test("approved ₹700 three-month price matches the SQL order allowlist and database contract", async () => {
  const { readFile } = await import("node:fs/promises");
  const orderSql = await readFile(new URL("../../supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql", import.meta.url), "utf8");
  const pgTap = await readFile(new URL("../../supabase/tests/site_studio_one_time_orders.test.sql", import.meta.url), "utf8");
  assert.equal(getPublishingPlan("publish_3_months").amountPaise, 70000);
  assert.match(orderSql, /publish_3_months' and amount_minor = 70000 and duration_days = 90/);
  assert.match(orderSql, /check \(amount_minor in \(30000, 70000, 120000\)\)/);
  assert.match(pgTap, /30000[\s\S]*70000[\s\S]*120000/);
  assert.ok(pgTap.includes("site_publishing_order_plan_amount_check") && pgTap.includes("not like '%60000%'"));
  assert.doesNotMatch(orderSql, /60000/);
});
