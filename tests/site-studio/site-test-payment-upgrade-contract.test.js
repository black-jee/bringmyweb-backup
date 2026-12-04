import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("upgrade checkout endpoints authenticate owners and keep amounts server-derived", async () => {
  const [create, verify, reconcile] = await Promise.all([
    read("../../supabase/functions/create-site-test-payment-upgrade-order/index.ts"),
    read("../../supabase/functions/verify-site-test-payment-upgrade/index.ts"),
    read("../../supabase/functions/reconcile-site-test-payment-upgrade-order/index.ts"),
  ]);
  assert.match(create, /authorization\.match\(\/\^Bearer\\s\+/);
  assert.match(verify, /authorization\.match\(\/\^Bearer\\s\+/);
  assert.match(create, /reserve_site_test_payment_upgrade_order/);
  assert.match(create, /Number\(order\.amount_minor\)/);
  assert.doesNotMatch(create, /body\.(amount|credit|sourcePlan|sourceAmount)/);
  assert.match(verify, /verifyRazorpayCheckoutSignature/);
  assert.match(verify, /payment\.status !== "captured" \|\| payment\.captured !== true/);
  assert.match(verify, /record_site_test_payment_upgrade_evidence/);
  assert.match(verify, /fulfill_site_test_payment_upgrade_evidence/);
  assert.match(reconcile, /get_site_test_payment_upgrade_reconciliation_context/);
  assert.match(reconcile, /reconcile_site_test_payment_upgrade_provider_order/);
  assert.match(reconcile, /provider_reconciliation_temporarily_unavailable/);
});

test("upgrade webhook verifies original bytes before parsing and records evidence before fulfillment", async () => {
  const webhook = await read("../../supabase/functions/razorpay-test-payment-upgrade-webhook/index.ts");
  const signatureCheck = webhook.indexOf("verifyRazorpayWebhookSignature(rawBody, signature, secret)");
  const parse = webhook.indexOf("parseRazorpayOrderPaidEnvelope(");
  const evidence = webhook.indexOf("record_site_test_payment_upgrade_evidence");
  const fulfill = webhook.indexOf("fulfill_site_test_payment_upgrade_evidence");
  assert.ok(signatureCheck >= 0 && parse > signatureCheck);
  assert.ok(evidence > parse && fulfill > evidence);
  assert.match(webhook, /upgrade_order_reconciliation_pending/);
  assert.match(webhook, /p_verification_source: "webhook"/);
});

test("provider API transport exposes only the exact Test Mode reconciliation reads", async () => {
  const helper = await read("../../supabase/functions/_shared/razorpay-provider-core.js");
  assert.ok(helper.includes("orders\\/order_"));
  assert.ok(helper.includes("orders\\?receipt=upg_"));
  assert.match(helper, /razorpay_api_path_not_allowed/);
  assert.match(helper, /rzp_test_/);
});

test("upgrade SQL remains a proposal and grants reconciliation/finalization only to service_role", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql");
  assert.match(sql, /PROPOSAL ONLY/);
  assert.equal((sql.match(/create or replace function public\\.reconcile_site_test_payment_upgrade_provider_order/g) || []).length, 1);
  assert.match(sql, /p_provider_order_id !~ '\\^order_\\[A-Za-z0-9_\\-\\]\\{1,120\\}\\
  assert.match(sql, /get_site_test_payment_upgrade_reconciliation_context/);
  assert.match(sql, /reconcile_site_test_payment_upgrade_provider_order/);
  assert.match(sql, /get_site_test_payment_upgrade_webhook_context/);
  assert.match(sql, /grant execute on function public\.reconcile_site_test_payment_upgrade_provider_order[\s\S]*?to service_role/i);
  assert.match(sql, /grant execute on function public\.fulfill_site_test_payment_upgrade_evidence[\s\S]*?to service_role/i);
});

test("workspace exposes upgrades only behind the explicit Preview feature flag", async () => {
  const workspace = await read("../../src/site-studio/SiteStudioWorkspace.jsx");
  assert.match(workspace, /SITE_TEST_PAYMENT_UPGRADES_ENABLED = SITE_TEST_PAYMENT_LANE_ENABLED/);
  assert.match(workspace, /get_site_test_payment_upgrade_quote/);
  assert.match(workspace, /Unused-time credit:/);
  assert.match(workspace, /You pay now:/);
  assert.match(workspace, /create-site-test-payment-upgrade-order/);
  assert.match(workspace, /verify-site-test-payment-upgrade/);
  assert.match(workspace, /reconcile-site-test-payment-upgrade-order/);
  assert.match(workspace, /bringmyweb:upgrade-pending:/);
  assert.match(workspace, /Resume same upgrade checkout/);
});
/);
  assert.match(sql, /get_site_test_payment_upgrade_reconciliation_context/);
  assert.match(sql, /reconcile_site_test_payment_upgrade_provider_order/);
  assert.match(sql, /get_site_test_payment_upgrade_webhook_context/);
  assert.match(sql, /grant execute on function public\.reconcile_site_test_payment_upgrade_provider_order[\s\S]*?to service_role/i);
  assert.match(sql, /grant execute on function public\.fulfill_site_test_payment_upgrade_evidence[\s\S]*?to service_role/i);
});

test("workspace exposes upgrades only behind the explicit Preview feature flag", async () => {
  const workspace = await read("../../src/site-studio/SiteStudioWorkspace.jsx");
  assert.match(workspace, /SITE_TEST_PAYMENT_UPGRADES_ENABLED = SITE_TEST_PAYMENT_LANE_ENABLED/);
  assert.match(workspace, /get_site_test_payment_upgrade_quote/);
  assert.match(workspace, /Unused-time credit:/);
  assert.match(workspace, /You pay now:/);
  assert.match(workspace, /create-site-test-payment-upgrade-order/);
  assert.match(workspace, /verify-site-test-payment-upgrade/);
  assert.match(workspace, /reconcile-site-test-payment-upgrade-order/);
  assert.match(workspace, /bringmyweb:upgrade-pending:/);
  assert.match(workspace, /Resume same upgrade checkout/);
});
