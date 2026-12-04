import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130050000_preserve_site_payment_history_on_account_deletion.sql", import.meta.url),
  "utf8",
);

test("retained payment and trial history is detached from live Auth/project ownership", () => {
  for (const constraint of [
    "site_account_trial_claims_owner_user_id_fkey",
    "site_account_trial_claims_claimed_project_id_fkey",
    "site_billing_agreements_project_id_fkey",
    "site_publishing_orders_owner_user_id_fkey",
    "site_publishing_orders_project_id_fkey",
    "site_test_payment_orders_owner_user_id_fkey",
    "site_test_payment_orders_project_id_fkey",
    "site_test_payment_orders_finalized_version_id_fkey",
    "platform_finance_entries_recorded_by_fkey",
    "site_test_payment_lane_settings_fixture_owner_user_id_fkey",
  ]) {
    assert.match(migration, new RegExp(`drop constraint if exists ${constraint}`));
  }
});

test("historical FK cleanup is replay-safe after the earlier order-history migration", async () => {
  const earlier = await readFile(
    new URL("../../supabase/migrations/20261127050232_site_publishing_order_history_retention.sql", import.meta.url),
    "utf8",
  );
  assert.match(earlier, /drop constraint if exists site_publishing_orders_owner_user_id_fkey/i);
  assert.match(earlier, /drop constraint if exists site_publishing_orders_project_id_fkey/i);
  assert.match(migration, /drop constraint if exists site_publishing_orders_owner_user_id_fkey/i);
  assert.match(migration, /drop constraint if exists site_publishing_orders_project_id_fkey/i);
});

test("webhook evidence remains linked to its retained payment order", () => {
  assert.doesNotMatch(migration, /drop constraint site_test_payment_webhook_events_order_id_fkey/i);
  assert.match(migration, /site_test_payment_webhook_events/i);
  assert.match(migration, /site_test_payment_orders/i);
});

test("fixture pointers are cleared together before project deletion", () => {
  assert.match(migration, /before delete on public\.site_projects/i);
  assert.match(migration, /set fixture_owner_user_id = null,\s*fixture_project_id = null/i);
  assert.match(migration, /where fixture_project_id = old\.id/i);
  assert.match(migration, /revoke all on function private\.detach_site_test_payment_fixture_before_project_delete\(\)/i);
});

test("fixture detachment does not silently disable the Test Mode lane", () => {
  const triggerBody = migration.split("as $function$")[1]?.split("$function$")[0] ?? "";
  assert.doesNotMatch(triggerBody, /set enabled\s*=/i);
  assert.match(migration, /does not change the Test Mode enabled flag/i);
});

test("new finance attribution still requires a live Auth identity", () => {
  assert.match(migration, /create or replace function private\.require_existing_platform_finance_recorder/i);
  assert.match(migration, /before insert or update of recorded_by\s+on public\.platform_finance_entries/i);
  assert.match(migration, /finance_recorder_not_found/);
});
