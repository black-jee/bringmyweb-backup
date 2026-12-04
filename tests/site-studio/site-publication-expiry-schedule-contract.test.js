import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [proposal, worker] = await Promise.all([
  readFile(new URL("../../supabase/proposals/20261204190000_schedule_site_publication_expiry.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/proposals/20261204160000_serialized_expiry_and_unpublish_writer_protocol.sql", import.meta.url), "utf8"),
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
