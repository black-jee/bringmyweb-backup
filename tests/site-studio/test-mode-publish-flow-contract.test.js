import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261128170000_site_test_payment_verified_publication.sql", import.meta.url),
  "utf8",
);
const activeAccountMigration = await readFile(
  new URL("../../supabase/migrations/20261128201500_site_test_payment_active_account_guard.sql", import.meta.url),
  "utf8",
);
const testOrderFunction = await readFile(
  new URL("../../supabase/functions/create-site-test-payment-order/index.ts", import.meta.url),
  "utf8",
);
const verifier = await readFile(
  new URL("../../supabase/functions/verify-site-test-payment/index.ts", import.meta.url),
  "utf8",
);
const webhook = await readFile(
  new URL("../../supabase/functions/razorpay-test-order-webhook/index.ts", import.meta.url),
  "utf8",
);
const reconciliation = await readFile(
  new URL("../../supabase/functions/reconcile-site-test-payment-order/index.ts", import.meta.url),
  "utf8",
);
const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);

test("verified Test Mode capture atomically creates paid entitlement and publishes the selected owner draft", () => {
  assert.match(migration, /^\s*(?:--[^\n]*\n\s*)*begin;/i);
  assert.match(migration, /commit;\s*$/i);
  assert.match(migration, /where settings\.singleton\s*=\s*true\s+and\s+settings\.enabled\s*=\s*true/i);
  assert.match(migration, /v_order\.status <> 'created'/i);
  assert.match(migration, /v_order\.amount_minor is distinct from p_amount_minor/i);
  assert.match(migration, /v_order\.currency is distinct from p_currency/i);
  assert.match(migration, /join public\.site_package_releases/i);
  assert.match(migration, /insert into public\.site_billing_accounts/i);
  assert.match(migration, /billing_status, first_published_at, trial_ends_at/i);
  assert.match(migration, /billing_period_end, last_payment_at/i);
  assert.match(migration, /insert into public\.site_versions/i);
  assert.match(migration, /insert into public\.site_publications/i);
  assert.match(migration, /set status = 'published'/i);
  assert.match(migration, /set status = 'paid'[\s\S]*verification_status = 'verified'/i);
  assert.match(migration, /drop trigger if exists site_test_payment_fixture_publication_guard/i);
});

test("checkout callback returns only after the database confirms the published site", () => {
  assert.match(verifier, /providerPayment\.status !== "captured"/);
  assert.match(verifier, /complete_site_test_payment_order/);
  assert.match(verifier, /typeof result\.slug !== "string"/);
  assert.match(verifier, /published: true/);
  assert.match(verifier, /publishedAt: result\.published_at/);
});

test("signed webhook uses the same atomic publication finalizer", () => {
  assert.match(webhook, /verifyRazorpayWebhookSignature/);
  assert.match(webhook, /complete_site_test_payment_from_webhook/);
  assert.match(webhook, /typeof result\.slug !== "string"/);
  assert.match(webhook, /published: true/);
  assert.match(reconciliation, /complete_site_test_payment_order/);
  assert.match(reconciliation, /typeof final\.slug !== "string"/);
  assert.match(reconciliation, /published: true/);
  assert.match(migration, /from public\.complete_site_test_payment_order\([\s\S]*p_provider_payment_id/);
  assert.match(migration, /processing_status = 'processed'/);
});

test("customer UI returns to My Sites only after server-confirmed publication", () => {
  assert.match(workspace, /verification\?\.published !== true/);
  assert.match(workspace, /await loadSites\(\);[\s\S]*Your website is now published/);
  assert.match(workspace, /setScreen\("sites"\);/);
  assert.doesNotMatch(workspace, /verified and recorded in the isolated QA ledger/);
});


test("Test Mode order creation rejects inactive accounts using the canonical serialized write guard", () => {
  assert.match(activeAccountMigration, /private\.is_active_account_for_write\(\)/);
  assert.match(activeAccountMigration, /raise exception 'account_unavailable'/);
  assert.match(testOrderFunction, /"account_unavailable"/);
  assert.match(testOrderFunction, /code === "account_unavailable"[\s\S]*?\? 403/);
  assert.match(workspace, /code === "account_unavailable"[\s\S]*?temporarily unavailable for new checkout/);
});
