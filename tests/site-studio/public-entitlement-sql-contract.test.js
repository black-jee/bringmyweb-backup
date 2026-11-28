import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql", import.meta.url),
  "utf8"
);

const expiryMigration = await readFile(
  new URL("../../supabase/migrations/20261126105145_site_studio_entitlement_expiry_idempotency.sql", import.meta.url),
  "utf8"
);

test("expiry worker uses valid PostgreSQL LIMIT before row-lock clause ordering", () => {
  assert.match(expiryMigration, /order by coalesce\(billing\.grace_ends_at, billing\.trial_ends_at, billing\.billing_period_end\)\s+limit p_limit\s+for update skip locked/i);
  assert.doesNotMatch(expiryMigration, /order by coalesce\(billing\.grace_ends_at, billing\.trial_ends_at, billing\.billing_period_end\)\s+for update skip locked\s+limit p_limit/i);
});

test("public billing enforcement stays explicitly disabled by default", () => {
  assert.match(proposal, /public_enforcement_enabled boolean not null default false/i);
  assert.match(proposal, /if not coalesce\(v_enabled, false\) then return true/i);
});

test("legacy sites remain readable until an explicit grandfathering decision", () => {
  assert.match(proposal, /if v_status = 'legacy_review' then return true/i);
});

test("expiry worker preserves content and only removes publication access", () => {
  assert.match(expiryMigration, /set is_published = false/i);
  assert.match(expiryMigration, /set status = 'draft'/i);
  assert.doesNotMatch(expiryMigration, /delete from public\.site_(projects|versions|enquiries|form_submissions)/i);
});
