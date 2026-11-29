import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql", import.meta.url),
  "utf8",
);
const webhook = await readFile(
  new URL("../../supabase/functions/razorpay-order-webhook/index.ts", import.meta.url),
  "utf8",
);
const checkout = await readFile(
  new URL("../../supabase/functions/verify-site-publishing-payment/index.ts", import.meta.url),
  "utf8",
);
const reconciliation = await readFile(
  new URL("../../supabase/functions/reconcile-site-publishing-order/index.ts", import.meta.url),
  "utf8",
);
const parser = await readFile(
  new URL("../../supabase/functions/_shared/razorpay-reconciliation-core.js", import.meta.url),
  "utf8",
);

test("publishing capture evidence is stored separately from entitlement fulfillment", () => {
  assert.match(migration, /create table private\.site_publishing_payment_evidence/i);
  assert.match(migration, /create or replace function public\.record_site_publishing_payment_evidence/i);
  assert.match(migration, /create or replace function public\.fulfill_site_publishing_payment_evidence/i);
  assert.match(migration, /references private\.site_publishing_orders\(id\) on delete restrict/i);
});

test("evidence ingestion has no Auth/deletion eligibility gate and uses owner-project-payment locks", () => {
  const start = migration.indexOf("create or replace function public.record_site_publishing_payment_evidence");
  const end = migration.indexOf("$function$;", start);
  const body = migration.slice(start, end);
  assert.match(body, /hashtextextended\(v_lock_owner_id::text, 0\)/);
  assert.match(body, /site-test-payment:/);
  assert.match(body, /razorpay-payment:/);
  assert.doesNotMatch(body, /auth\.users|account_deletion_jobs|is_active_account/);
});

test("canonical publishing finalizer rejects deleted, suspended and deletion-pending owners before order locking", () => {
  const start = migration.indexOf("create or replace function public.complete_site_publishing_order");
  const end = migration.indexOf("$function$;", start);
  const body = migration.slice(start, end);
  assert.ok(body.indexOf("pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0))") <
    body.indexOf("from private.site_publishing_orders o\n   where o.provider_order_id = p_provider_order_id\n   for update"));
  assert.match(body, /account_unavailable/);
  assert.match(body, /account_suspended/);
  assert.match(body, /account_deletion_jobs/);
  assert.match(body, /site-test-payment:/);
});

test("webhook persists signed evidence before fulfillment and acknowledges deletion-pending evidence", () => {
  assert.ok(webhook.indexOf("record_site_publishing_payment_evidence") < webhook.indexOf("fulfill_site_publishing_payment_evidence"));
  assert.match(webhook, /evidenceRecorded: true/);
  assert.match(webhook, /fulfillmentPending: true/);
  assert.match(webhook, /return json\(200/);
});

test("checkout and reconciliation persist provider-verified evidence before fulfillment", () => {
  assert.ok(checkout.indexOf("record_site_publishing_payment_evidence") < checkout.indexOf("fulfill_site_publishing_payment_evidence"));
  assert.ok(reconciliation.indexOf("record_site_publishing_payment_evidence") < reconciliation.indexOf("fulfill_site_publishing_payment_evidence"));
  assert.match(checkout, /captured_publication_pending/);
  assert.match(reconciliation, /captured_publication_pending/);
});

test("reconciliation validates provider created_at and retains the exact provider payment object for hashing", () => {
  assert.match(parser, /reconciliation_payment_created_at_invalid/);
  assert.match(parser, /createdAt: payment\.created_at/);
  assert.match(parser, /providerPayment: payment/);
});
