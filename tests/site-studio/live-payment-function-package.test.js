import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const functions = [
  ["create-site-live-publishing-order", true],
  ["verify-site-live-publishing-payment", true],
  ["reconcile-site-live-publishing-order", true],
  ["reconcile-my-site-live-publishing-order", true],
  ["razorpay-live-order-webhook", false],
  ["razorpay-live-site-publishing-webhook", false],
  ["create-site-live-payment-upgrade-order", true],
  ["verify-site-live-payment-upgrade", true],
  ["reconcile-site-live-payment-upgrade-order", true],
  ["razorpay-live-payment-upgrade-webhook", false],
];

test("Live payment functions are deployable, separately named, and fail closed", async () => {
  const config = await read("supabase/config.toml");
  const manifest = await read("supabase/production-packages/live-payment-v1/FUNCTIONS.md");
  const sharedBaseClaim = await read("supabase/functions/_shared/claimed-base-order.ts");
  assert.ok(manifest.includes(createHash("sha256").update(sharedBaseClaim).digest("hex")), "shared base provider claim must be source-pinned");
  for (const [name, verifyJwt] of functions) {
    const source = await read(`supabase/functions/${name}/index.ts`);
    assert.match(config, new RegExp(`\\[functions\\.${name}\\]\\s*\\nverify_jwt = ${verifyJwt}`));
    assert.match(source, /RAZORPAY_MODE"\) !== "live"/);
    assert.match(source, /SUPABASE_URL/);
    assert.doesNotMatch(source, /\.\.\/\.\.\/\.\.\/functions\/_shared/);
    assert.match(manifest, new RegExp(name));
    assert.match(manifest, new RegExp(createHash("sha256").update(source).digest("hex")));
  }
});

test("the Production client calls only the independently named Live functions", async () => {
  const workspace = await read("src/site-studio/SiteStudioWorkspace.jsx");
  for (const name of [
    "create-site-live-publishing-order",
    "verify-site-live-publishing-payment",
    "reconcile-my-site-live-publishing-order",
    "create-site-live-payment-upgrade-order",
    "verify-site-live-payment-upgrade",
    "reconcile-site-live-payment-upgrade-order",
  ]) assert.match(workspace, new RegExp(name));
  assert.match(workspace, /get_my_site_live_payment_history/);
  assert.match(workspace, /get_my_site_live_refund_reviews/);
  assert.match(workspace, /request_my_site_live_refund_review/);
  assert.match(workspace, /Request refund review/);
  assert.match(workspace, /const BILLING_HISTORY_AVAILABLE = SITE_BILLING_HISTORY_ENABLED \|\| SITE_PRODUCTION_PAYMENT_LANE_ENABLED/);
});
