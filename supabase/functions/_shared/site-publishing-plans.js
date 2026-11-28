/**
 * Customer-facing Site Studio publishing prices.
 *
 * Amounts are stored in paise so checkout/order creation can use integer
 * arithmetic. These are one-time purchases, never recurring subscriptions.
 */
export const FREE_PUBLISHING_TRIAL = Object.freeze({
  id: "free_trial_24h",
  label: "1-day free trial",
  durationHours: 24,
  durationDays: 1,
  amountPaise: 0,
  amountRupees: 0,
  currency: "INR",
  requiresPayment: false,
  recurring: false,
  oncePerAccount: true
});

export const PUBLISHING_PLANS = Object.freeze([
  Object.freeze({
    id: "publish_1_month",
    label: "1 month",
    months: 1,
    durationDays: 30,
    amountPaise: 30000,
    amountRupees: 300,
    currency: "INR",
    paymentMode: "one_time",
    recurring: false,
    savingsRupees: 0
  }),
  Object.freeze({
    id: "publish_3_months",
    label: "3 months",
    months: 3,
    durationDays: 90,
    amountPaise: 70000,
    amountRupees: 700,
    currency: "INR",
    paymentMode: "one_time",
    recurring: false,
    savingsRupees: 200
  }),
  Object.freeze({
    id: "publish_6_months",
    label: "6 months",
    months: 6,
    durationDays: 180,
    amountPaise: 120000,
    amountRupees: 1200,
    currency: "INR",
    paymentMode: "one_time",
    recurring: false,
    savingsRupees: 600
  })
]);

export const PUBLISHING_BILLING_POLICY = Object.freeze({
  trialDurationHours: 24,
  trialOncePerAccount: true,
  trialCoversOneWebsitePerAccount: true,
  trialProjectBindingIsImmutable: true,
  secondWebsiteRequiresPaidPlan: true,
  expiredTrialRequiresPaidPlanToResume: true,
  trialRequiresPaymentMethod: false,
  paidPlansAreOneTime: true,
  automaticRenewal: false,
  expireByUtcDuration: true,
  expiryUnpublishesWebsite: true,
  preserveWebsiteContentOnExpiry: true
});

export function getPublishingPlan(planId) {
  return PUBLISHING_PLANS.find((plan) => plan.id === planId) || null;
}

function validStartTime(startAt) {
  const date = startAt instanceof Date ? new Date(startAt.getTime()) : new Date(startAt);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError("A valid publishing start time is required.");
  }
  return date;
}

export function calculateTrialExpiry(startAt) {
  const start = validStartTime(startAt);
  return new Date(start.getTime() + FREE_PUBLISHING_TRIAL.durationHours * 60 * 60 * 1000).toISOString();
}

export function calculatePublishingExpiry(startAt, planId) {
  const plan = getPublishingPlan(planId);
  if (!plan) throw new TypeError("A supported publishing plan is required.");
  const start = validStartTime(startAt);
  return new Date(start.getTime() + plan.durationDays * 24 * 60 * 60 * 1000).toISOString();
}


/**
 * Build a Razorpay Orders API payload from a server allowlisted plan.
 * The caller must never forward a browser-supplied amount or currency.
 */
export function buildRazorpayOrderPayload(planId, receipt) {
  const plan = getPublishingPlan(planId);
  if (!plan) throw new TypeError("A supported publishing plan is required.");
  if (
    typeof receipt !== "string" ||
    receipt.length < 1 ||
    receipt.length > 40 ||
    !/^[\x20-\x7e]+$/.test(receipt)
  ) throw new TypeError("A valid unique order receipt is required.");

  return {
    amount: plan.amountPaise,
    currency: plan.currency,
    receipt,
    partial_payment: false,
    notes: {
      publishing_plan_id: plan.id,
      duration_days: String(plan.durationDays)
    }
  };
}
