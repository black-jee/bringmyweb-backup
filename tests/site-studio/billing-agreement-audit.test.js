import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const agreementPath = new URL("../../supabase/migrations/20261124102548_site_billing_agreement_audit_foundation.sql", import.meta.url);
const immutablePath = new URL("../../supabase/migrations/20261124102615_site_billing_agreement_immutable.sql", import.meta.url);

test("billing agreement audit is private and has no browser access", async () => {
  const sql = await readFile(agreementPath, "utf8");
  assert.match(sql, /create table private\.site_billing_agreements/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on table private\.site_billing_agreements[\s\S]*?service_role/);
  assert.match(sql, /representative_role = 'adult_authorized_business_representative'/);
  assert.match(sql, /representative_confirmation is true/);
  assert.match(sql, /agreement_sha256[\s\S]*?\^\[0-9a-f\]\{64\}\$/);
  assert.match(sql, /amount_minor integer not null check \(amount_minor = 30000\)/);
  assert.match(sql, /tax_treatment text not null check \(tax_treatment in \('inclusive', 'exclusive'\)\)/);
  assert.match(sql, /accepted_at timestamptz not null default now\(\)/);
  assert.doesNotMatch(sql, /ip_address|raw_payload|card_number|payment_method_details/i);
});

test("only a service-role caller can record an agreement, after owner and billing checks", async () => {
  const sql = await readFile(agreementPath, "utf8");
  assert.match(sql, /create or replace function public\.record_site_billing_agreement/);
  assert.match(sql, /security definer[\s\S]*?set search_path = ''/);
  assert.match(sql, /billing_agreement_site_owner_mismatch/);
  assert.match(sql, /billing_agreement_status_not_eligible/);
  assert.match(sql, /billing_agreement_tax_unconfirmed/);
  assert.match(sql, /p_representative_confirmation is distinct from true/);
  assert.match(sql, /grant execute on function public\.record_site_billing_agreement[\s\S]*?to service_role/);
  assert.doesNotMatch(sql, /grant execute on function public\.record_site_billing_agreement[\s\S]*?to authenticated/i);
});

test("agreement records are immutable after acceptance", async () => {
  const sql = await readFile(immutablePath, "utf8");
  assert.match(sql, /site_billing_agreement_is_immutable/);
  assert.match(sql, /before update or delete on private\.site_billing_agreements/);
});
