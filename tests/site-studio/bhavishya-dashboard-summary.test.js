import test from "node:test";
import assert from "node:assert/strict";
import { summarizeSiteEntitlements } from "../../src/site-studio/bhavishya-dashboard-summary.js";

test("summarizes only verified site inventory fields", () => {
  const summary = summarizeSiteEntitlements([
    { project_id: "a", owner_user_id: "owner-1", public_status: "published", billing_status: "trialing" },
    { project_id: "b", owner_user_id: "owner-1", public_status: "draft", billing_status: "active" },
    { project_id: "c", owner_user_id: "owner-2", public_status: "paused", billing_status: "paused", billing_plan_id: "plan-1", needs_review: true },
    { project_id: "d", owner_user_id: "owner-3", public_status: "published", billing_status: "legacy_review", needs_review: true }
  ]);

  assert.deepEqual(summary, {
    totalWebsites: 4,
    customersWithWebsites: 3,
    publishedWebsites: 2,
    activeTrials: 1,
    paidWebsites: 2,
    needsReview: 2
  });
});

test("returns safe zero counts for missing or malformed inventory", () => {
  assert.deepEqual(summarizeSiteEntitlements(null), {
    totalWebsites: 0,
    customersWithWebsites: 0,
    publishedWebsites: 0,
    activeTrials: 0,
    paidWebsites: 0,
    needsReview: 0
  });
  assert.equal(summarizeSiteEntitlements([{ billing_status: "paused" }]).paidWebsites, 0);
});
