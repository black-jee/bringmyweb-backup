import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/validation/site_studio_one_time_orders_proposal.sql", import.meta.url),
  "utf8"
);

test("payment finalizer rejects NULL and non-INR currency values", () => {
  assert.match(proposal, /p_currency is distinct from 'INR'/i);
  assert.doesNotMatch(proposal, /or p_currency <> 'INR' then/i);
});

test("paid access is extended from the later of the existing entitlement end or now", () => {
  assert.match(proposal, /greatest\([\s\S]*billing\.billing_period_end[\s\S]*billing\.trial_ends_at[\s\S]*now\(\)/i);
  assert.match(proposal, /make_interval\(days => v_order\.duration_days\)/);
});

test("payment finalization is restricted to the service role", () => {
  assert.match(proposal, /revoke all on function public\.complete_site_publishing_order[\s\S]*from public, anon, authenticated/i);
  assert.match(proposal, /grant execute on function public\.complete_site_publishing_order[\s\S]*to service_role/i);
});

test("paid period starts at the later of existing paid expiry, trial expiry, or now", () => {
  assert.match(proposal, /billing_period_start =\s+greatest\([\s\S]*coalesce\(billing\.billing_period_end, now\(\)\)[\s\S]*coalesce\(billing\.trial_ends_at, now\(\)\)[\s\S]*now\(\)\s*\),/i);
  assert.match(proposal, /billing_period_end =\s+greatest\([\s\S]*coalesce\(billing\.billing_period_end, now\(\)\)[\s\S]*coalesce\(billing\.trial_ends_at, now\(\)\)[\s\S]*now\(\)\s*\) \+ make_interval\(days => v_order\.duration_days\)/i);
  assert.doesNotMatch(proposal, /billing_period_start = coalesce\(billing\.billing_period_start, now\(\)\)/i);
});


test("paid trial upgrades preserve immutable first-publication timestamps", () => {
  assert.match(proposal, /billing_status = 'active'[\s\S]*billing_period_end is not null[\s\S]*first_published_at is not null[\s\S]*trial_ends_at = first_published_at \+ interval '24 hours'/i);
  assert.match(proposal, /billing_status = 'trialing'[\s\S]*first_published_at is not null[\s\S]*trial_ends_at = first_published_at \+ interval '24 hours'/i);
  assert.doesNotMatch(proposal, /drop trigger if exists site_billing_trial_timestamps_immutable/i);
  assert.doesNotMatch(proposal, /set first_published_at = null|set trial_ends_at = null/i);
});


test("order creation uses the existing serialized active-account helper", () => {
  assert.match(proposal, /private\.is_active_account_for_write\(\)/i);
  assert.doesNotMatch(proposal, /public\.is_account_active_for_user\(/i);
});
