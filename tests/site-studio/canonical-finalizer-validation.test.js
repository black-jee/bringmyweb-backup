import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql", import.meta.url),
  "utf8",
);

const finalizer = migration.slice(
  migration.indexOf("create or replace function public.complete_site_test_payment_order"),
  migration.indexOf("-- The webhook wrapper"),
);
const webhook = migration.slice(
  migration.indexOf("create or replace function public.complete_site_test_payment_from_webhook"),
  migration.indexOf("revoke all on function public.complete_site_test_payment_from_webhook"),
);

test("canonical finalizer revalidates both locked order association fields", () => {
  assert.match(finalizer, /v_order\.project_id is distinct from v_lock_project_id/i);
  assert.match(finalizer, /v_order\.owner_user_id is distinct from v_lock_owner_id/i);
});

test("webhook rejects malformed event IDs, provider references, amounts, currency, and hashes", () => {
  assert.match(webhook, /length\(btrim\(p_event_id\)\) not between 1 and 128/i);
  assert.match(webhook, /p_provider_order_id !~ '\^order_\[A-Za-z0-9_-\]\{1,120\}\$'/i);
  assert.match(webhook, /p_provider_payment_id !~ '\^pay_\[A-Za-z0-9_-\]\{1,120\}\$'/i);
  assert.match(webhook, /p_amount_minor <= 0/i);
  assert.match(webhook, /p_currency is distinct from 'INR'/i);
  assert.match(webhook, /p_payload_sha256 !~ '\^\[0-9a-f\]\{64\}\$'/i);
  assert.match(webhook, /raise exception 'invalid_test_payment_webhook_event'/i);
  assert.doesNotMatch(webhook, /then\s*end if;/i, "invalid input must never pass through an empty IF block");
});
