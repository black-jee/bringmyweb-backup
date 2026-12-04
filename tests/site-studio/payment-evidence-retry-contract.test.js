import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const helper = await read("supabase/functions/_shared/razorpay-webhook-core.js");
const migration = await read("supabase/migrations/20261130094250_payment_evidence_retry_compatibility.sql");
const publishingMigration = await read("supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql");
const handlers = await Promise.all([
  read("supabase/functions/verify-site-test-payment/index.ts"),
  read("supabase/functions/verify-site-publishing-payment/index.ts"),
  read("supabase/functions/reconcile-site-test-payment-order/index.ts"),
  read("supabase/functions/reconcile-site-publishing-order/index.ts"),
]);

test("publishing payment evidence is private and has no direct client or service-role table grants", () => {
  assert.ok(publishingMigration.includes("create table private.site_publishing_payment_evidence"));
  assert.ok(publishingMigration.includes("alter table private.site_publishing_payment_evidence enable row level security"));
  assert.ok(publishingMigration.includes("revoke all on table private.site_publishing_payment_evidence"));
  assert.ok(publishingMigration.includes("from public, anon, authenticated, service_role"));
});

test("provider evidence digest is canonical and excludes mutable provider metadata", () => {
  assert.match(helper, /canonicalRazorpayPaymentEvidence/);
  assert.match(helper, /JSON\.stringify\(\{ id, order_id, amount, currency, status, captured, created_at \}\)/);
  assert.match(helper, /razorpayPaymentEvidenceHash/);
  assert.match(helper, /status !== "captured"/);
  assert.match(helper, /captured !== true/);
});

test("checkout and reconciliation handlers use the same stable payment digest", () => {
  for (const source of handlers) {
    assert.match(source, /razorpayPaymentEvidenceHash/);
    assert.doesNotMatch(source, /JSON\.stringify\((?:providerPayment|payment(?:\.providerPayment)?)\)/);
  }
  assert.match(handlers[2], /created_at: payment\.createdAt/);
  assert.match(handlers[3], /created_at: payment\.createdAt/);
});

test("API snapshot retries tolerate only digest drift while webhook payloads remain strict", () => {
  assert.match(migration, /p_verification_source = 'webhook' and v_event\.payload_sha256 is distinct from p_payload_sha256/);
  assert.match(migration, /v_event\.event_created_at is distinct from p_event_created_at/);
  assert.match(migration, /v_event\.provider_payment_id is distinct from p_provider_payment_id/);
  assert.match(migration, /v_event\.amount_minor is distinct from p_amount_minor/);
  assert.match(migration, /v_event\.currency is distinct from p_currency/);
  assert.match(migration, /v_event\.verification_source is distinct from p_verification_source/);
  assert.match(migration, /revoke all on function public\.record_site_test_payment_webhook_evidence[\s\S]*?grant execute[\s\S]*?to service_role/i);
  assert.match(migration, /revoke all on function public\.record_site_publishing_payment_evidence[\s\S]*?grant execute[\s\S]*?to service_role/i);
  assert.match(migration, /payment_evidence_retry_contract_or_acl_invalid/);
});
