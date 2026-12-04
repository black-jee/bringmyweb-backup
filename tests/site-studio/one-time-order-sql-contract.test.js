import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [orderSql, evidenceSql, checkoutSql] = await Promise.all([
  readFile(new URL("../../supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql", import.meta.url), "utf8"),
]);

const finalizerStart = evidenceSql.lastIndexOf("create or replace function public.complete_site_publishing_order(");
const finalizerEnd = evidenceSql.indexOf("$function$;", finalizerStart);
const finalizer = evidenceSql.slice(finalizerStart, finalizerEnd);
const checkoutStart = checkoutSql.lastIndexOf("create or replace function public.create_site_publishing_order(");
const checkoutEnd = checkoutSql.indexOf("$function$;", checkoutStart);
const checkout = checkoutSql.slice(checkoutStart, checkoutEnd);

test("payment finalizer rejects NULL and non-INR currency values", () => {
  assert.match(finalizer, /p_currency is distinct from 'INR'/i);
  assert.doesNotMatch(finalizer, /or p_currency <> 'INR' then/i);
});

test("paid access is extended from the later of the existing entitlement end, trial expiry, or locked payment time", () => {
  assert.match(finalizer, /greatest\([\s\S]*billing\.billing_period_end[\s\S]*billing\.trial_ends_at[\s\S]*v_paid_at/i);
  assert.match(finalizer, /make_interval\(days => v_order\.duration_days\)/);
  assert.match(finalizer, /v_paid_at := pg_catalog\.clock_timestamp\(\)/);
});

test("payment finalization is restricted to the service role", () => {
  assert.match(evidenceSql, /revoke all on function public\.complete_site_publishing_order[\s\S]*from public, anon, authenticated/i);
  assert.match(evidenceSql, /grant execute on function public\.complete_site_publishing_order[\s\S]*to service_role/i);
});

test("paid period starts at the later of existing paid expiry, trial expiry, or one post-lock timestamp", () => {
  assert.match(finalizer, /billing_period_start =\s+greatest\([\s\S]*coalesce\(billing\.billing_period_end, v_paid_at\)[\s\S]*coalesce\(billing\.trial_ends_at, v_paid_at\)[\s\S]*v_paid_at\s*\),/i);
  assert.match(finalizer, /billing_period_end =\s+greatest\([\s\S]*coalesce\(billing\.billing_period_end, v_paid_at\)[\s\S]*coalesce\(billing\.trial_ends_at, v_paid_at\)[\s\S]*v_paid_at\s*\) \+ make_interval\(days => v_order\.duration_days\)/i);
  assert.doesNotMatch(finalizer, /billing_period_start = coalesce\(billing\.billing_period_start/i);
});

test("paid trial upgrades preserve immutable first-publication timestamps", () => {
  assert.doesNotMatch(finalizer, /set first_published_at\s*=/i);
  assert.doesNotMatch(finalizer, /set trial_ends_at\s*=/i);
  assert.match(orderSql, /site_billing_trial_window_check[\s\S]*first_published_at is not null[\s\S]*trial_ends_at = first_published_at \+ interval '24 hours'/i);
});

test("order creation uses the existing serialized active-account helper", () => {
  assert.match(checkout, /private\.is_active_account_for_write\(\)/i);
  assert.doesNotMatch(checkout, /public\.is_account_active_for_user\(/i);
  assert.match(checkout, /hashtextextended\('site-test-payment:' \|\| p_project_id::text, 0\)/);
  assert.match(checkout, /for update/i);
});
