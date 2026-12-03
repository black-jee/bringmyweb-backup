import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130030000_split_test_payment_webhook_evidence_and_fulfillment.sql", import.meta.url),
  "utf8",
);
const webhook = await readFile(
  new URL("../../supabase/functions/razorpay-test-order-webhook/index.ts", import.meta.url),
  "utf8",
);

test("webhook evidence migration has one complete transaction boundary", () => {
  assert.equal((migration.match(/\bcommit\s*;/gi) ?? []).length, 1);
  assert.match(migration, /p_provider_order_id !~ '\^order_\[A-Za-z0-9_\-\]\{1,120\}\$'/);
  assert.match(migration, /p_provider_payment_id !~ '\^pay_\[A-Za-z0-9_\-\]\{1,120\}\$'/);
  assert.match(migration, /p_payload_sha256 !~ '\^\[0-9a-f\]\{64\}\$'/);
  assert.match(migration, /verification_source text not null default 'webhook'/);
  assert.match(migration, /v_event\.payload_sha256 is distinct from p_payload_sha256/);
  assert.match(migration, /v_event\.verification_source is distinct from p_verification_source/);
});

test("evidence ingestion is independent of account-active and deletion-job gates", () => {
  const start = migration.indexOf("create or replace function public.record_site_test_payment_webhook_evidence");
  const end = migration.indexOf("$function$;", start);
  assert.ok(start >= 0 && end > start);
  const ingestion = migration.slice(start, end);
  assert.doesNotMatch(ingestion, /auth\.users|account_deletion_jobs|is_active_account/);
  assert.match(ingestion, /pg_advisory_xact_lock\(hashtextextended\(v_owner_id::text, 0\)\)/);
  assert.match(ingestion, /insert into private\.site_test_payment_webhook_events/);
});

test("fulfillment is a separate service-role operation using the canonical finalizer", () => {
  assert.match(migration, /create or replace function public\.fulfill_site_test_payment_webhook_evidence/);
  assert.match(migration, /from public\.complete_site_test_payment_order\(/);
  assert.match(migration, /grant execute on function public\.fulfill_site_test_payment_webhook_evidence\(text\)\s+to service_role/);
});

test("webhook persists evidence before attempting fulfillment and acknowledges deletion withholding", () => {
  const record = webhook.indexOf('"record_site_test_payment_webhook_evidence"');
  const fulfill = webhook.indexOf('"fulfill_site_test_payment_webhook_evidence"');
  assert.ok(record >= 0 && fulfill > record);
  assert.match(webhook, /verifyRazorpayWebhookSignature\(rawBody, signature, webhookSecret\)/);
  assert.match(webhook, /evidenceRecorded: true,[\s\S]*fulfillmentPending: true/);
  assert.match(webhook, /fulfillmentError\.message\.includes\("account_unavailable"\)/);
});

test("checkout verification records captured provider evidence before fulfillment", async () => {
  const source = await readFile(
    new URL("../../supabase/functions/verify-site-test-payment/index.ts", import.meta.url),
    "utf8",
  );
  const record = source.indexOf('"record_site_test_payment_webhook_evidence"');
  const fulfill = source.indexOf('"fulfill_site_test_payment_webhook_evidence"');
  assert.ok(record >= 0 && fulfill > record);
  assert.match(source, /p_verification_source: "checkout_api"/);
  assert.match(source, /razorpayPaymentEvidenceHash\(providerPayment\)/);
  assert.match(source, /evidenceRecorded: true,[\s\S]*captured_publication_pending/);
});

test("provider reconciliation records captured evidence before fulfillment", async () => {
  const source = await readFile(
    new URL("../../supabase/functions/reconcile-site-test-payment-order/index.ts", import.meta.url),
    "utf8",
  );
  const record = source.indexOf('"record_site_test_payment_webhook_evidence"');
  const fulfill = source.indexOf('"fulfill_site_test_payment_webhook_evidence"');
  assert.ok(record >= 0 && fulfill > record);
  assert.match(source, /p_verification_source: "reconciliation_api"/);
  assert.match(source, /razorpayPaymentEvidenceHash\(\{/);
  assert.match(source, /payment: "captured_publication_pending",[\s\S]*evidenceRecorded: true/);
});

test("all trusted evidence sources are explicitly classified", () => {
  assert.match(migration, /verification_source text not null default 'webhook'/);
  assert.match(migration, /p_verification_source not in \('webhook', 'checkout_api', 'reconciliation_api'\)/);
  assert.match(migration, /razorpay-payment:/);
  assert.match(migration, /test_payment_webhook_payment_order_collision/);
});

test("checkout and reconciliation use bounded deterministic evidence identifiers", async () => {
  const checkout = await readFile(
    new URL("../../supabase/functions/verify-site-test-payment/index.ts", import.meta.url),
    "utf8",
  );
  const reconciliation = await readFile(
    new URL("../../supabase/functions/reconcile-site-test-payment-order/index.ts", import.meta.url),
    "utf8",
  );
  assert.match(checkout, /p_event_id: `c_\$\{paymentId\}`/);
  assert.match(reconciliation, /const reconciliationEventId = `r_\$\{payment\.paymentId\}`/);
  assert.match(checkout, /p_verification_source: "checkout_api"/);
  assert.match(reconciliation, /p_verification_source: "reconciliation_api"/);
});
