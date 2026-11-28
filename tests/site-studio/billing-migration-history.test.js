import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const migrationsDirectory = new URL("../../supabase/migrations/", import.meta.url);
const canonicalBillingMigrations = [
  "20261124091448_site_studio_billing_trial_foundation.sql",
  "20261124091631_site_studio_billing_owner_list_rpc.sql",
  "20261124092716_site_billing_razorpay_webhook_ledger.sql",
  "20261124093121_process_razorpay_webhook_events.sql",
  "20261124093248_process_razorpay_webhook_events.sql",
  "20261124093931_expire_site_billing_grace_periods.sql",
  "20261124094756_schedule_site_billing_grace_expiry.sql",
  "20261124102548_site_billing_agreement_audit_foundation.sql",
  "20261124102615_site_billing_agreement_immutable.sql",
  "20261124111323_defer_unlinked_razorpay_webhook_events.sql",
  "20261124121500_preserve_expired_billing_grace_state.sql",
];

test("Billing migration filenames remain aligned with the applied Testing001 history", async () => {
  const entries = await readdir(migrationsDirectory);
  for (const filename of canonicalBillingMigrations) {
    assert.ok(entries.includes(filename), `Missing applied Billing migration: ${filename}`);
  }
});

test("superseded Billing migration timestamps are not reintroduced", async () => {
  const entries = await readdir(migrationsDirectory);
  const obsolete = [
    "20261124094000_expire_site_billing_grace_periods.sql",
    "20261124095000_schedule_site_billing_grace_expiry.sql",
    "20261124110000_site_billing_agreement_audit_foundation.sql",
    "20261124111000_site_billing_agreement_immutable.sql",
  ];
  for (const filename of obsolete) {
    assert.ok(!entries.includes(filename), `Superseded migration filename returned: ${filename}`);
  }
});

test("Billing migration regression tests reference the canonical applied files", async () => {
  const graceTest = await readFile(new URL("./billing-grace-expiry.test.js", import.meta.url), "utf8");
  const agreementTest = await readFile(new URL("./billing-agreement-audit.test.js", import.meta.url), "utf8");
  assert.ok(graceTest.includes("20261124093931_expire_site_billing_grace_periods.sql"));
  assert.ok(!graceTest.includes("20261124094000"));
  assert.ok(agreementTest.includes("20261124102548_site_billing_agreement_audit_foundation.sql"));
  assert.ok(agreementTest.includes("20261124102615_site_billing_agreement_immutable.sql"));
  assert.ok(!/20261124110000|20261124111000/.test(agreementTest));
});


test("expired-grace preservation migration is pinned to its applied Testing001 filename and transition guard", async () => {
  const migration = "20261124121500_preserve_expired_billing_grace_state.sql";
  const entries = await readdir(migrationsDirectory);
  assert.ok(entries.includes(migration), "the applied expired-grace preservation migration must remain in source");
  const sql = await readFile(new URL("../../supabase/migrations/" + migration, import.meta.url), "utf8");
  assert.ok(sql.includes("create or replace function public.process_razorpay_webhook_event"));
  assert.ok(sql.includes("v_grace_ends_at <= now() then 'paused'"));
  assert.ok(sql.includes("else 'grace'"));
  assert.ok(sql.includes("when 'subscription.pending', 'payment.failed' then"));
  assert.ok(sql.includes("when 'subscription.halted' then"));
});
