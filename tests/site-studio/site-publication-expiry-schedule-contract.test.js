import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [proposal, worker] = await Promise.all([
  readFile(new URL("../../supabase/proposals/20261204190000_schedule_site_publication_expiry.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/migrations/20261204100700_serialized_expiry_and_unpublish_writer_protocol.sql", import.meta.url), "utf8"),
]);

test("expiry schedule fails closed unless pg_cron and corrected worker exist", () => {
  assert.match(proposal, /to_regclass\('cron\.job'\) is null/i);
  assert.match(proposal, /to_regprocedure\('public\.expire_site_publication_entitlements\(timestamptz,integer\)'\) is null/i);
  assert.match(proposal, /corrected_site_expiry_worker_missing/);
  assert.match(worker, /comment on function public\.expire_site_publication_entitlements\(timestamptz, integer\)[\s\S]*site-studio-expiry-lock-protocol-v1/i);
  assert.match(proposal, /obj_description\([\s\S]*site-studio-expiry-lock-protocol-v1/i);
  assert.match(proposal, /corrected_site_expiry_worker_version_required/);
});

test("expiry schedule is idempotent and invokes only the expiry worker each minute", () => {
  assert.match(proposal, /job\.jobname = 'site-entitlement-expiry'/);
  assert.match(proposal, /cron\.unschedule\(v_job_id\)/);
  assert.match(proposal, /cron\.schedule\([\s\S]*'site-entitlement-expiry'[\s\S]*'\* \* \* \* \*'[\s\S]*'select public\.expire_site_publication_entitlements\(\);'/);
  assert.doesNotMatch(proposal, /enqueue_site_entitlement_notifications/);
  assert.doesNotMatch(proposal, /update private\.site_asset_release_settings/i);
});

test("expiry rechecks due state against wall clock only after owner, project and row locks", async () => {
  const start = worker.indexOf("create or replace function public.expire_site_publication_entitlements(");
  const end = worker.indexOf("$function$;", start);
  const body = worker.slice(start, end);
  const ownerLock = body.indexOf("pg_advisory_xact_lock(");
  const projectLock = body.indexOf("'site-test-payment:'");
  const projectRowLock = body.indexOf("for update;", projectLock);
  const publicationLock = body.indexOf("for update;", projectRowLock + 1);
  const billingLock = body.indexOf("for update;", publicationLock + 1);
  const clockCheck = body.indexOf("v_checked_at := pg_catalog.clock_timestamp()");
  const recheck = body.indexOf("v_should_expire :=", clockCheck);
  const billingWrite = body.indexOf("update public.site_billing_accounts billing", recheck);
  assert.ok(ownerLock >= 0 && projectLock > ownerLock);
  assert.ok(projectRowLock > projectLock && publicationLock > projectRowLock && billingLock > publicationLock);
  assert.ok(clockCheck > billingLock && recheck > clockCheck && billingWrite > recheck);
  assert.match(body.slice(clockCheck), /billing_period_end <= v_checked_at/);
  assert.match(body.slice(clockCheck), /grace_ends_at <= v_checked_at/);
  assert.match(body.slice(clockCheck), /updated_at = v_checked_at/);
  assert.doesNotMatch(body.slice(clockCheck), /\bp_now\b/, "post-lock expiry decision must not reuse the pre-wait timestamp");
});
