import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationPath = new URL("../../supabase/migrations/20261124093931_expire_site_billing_grace_periods.sql", import.meta.url);

test("grace expiry is service-role only and changes only billing status", async () => {
  const sql = await readFile(migrationPath, "utf8");
  assert.ok(sql.includes("create or replace function public.expire_site_billing_grace_periods("));
  assert.ok(sql.includes("security definer"));
  assert.ok(sql.includes("set search_path = ''"));
  assert.ok(sql.includes("revoke all on function public.expire_site_billing_grace_periods(timestamptz)"));
  assert.ok(sql.includes("from public, anon, authenticated"));
  assert.ok(sql.includes("grant execute on function public.expire_site_billing_grace_periods(timestamptz)"));
  assert.ok(sql.includes("to service_role"));
  assert.ok(sql.includes("billing_status = 'grace'"));
  assert.ok(sql.includes("grace_ends_at <= p_now"));
  assert.ok(sql.includes("set billing_status = 'paused'"));
  assert.ok(sql.includes("updated_at = now()"));
  assert.ok(!sql.includes("update public.site_publications"));
  assert.ok(!sql.includes("delete from public.site_drafts"));
  assert.ok(!sql.includes("unpublish_site"));
});

test("grace expiry rejects a null clock and never accepts browser execution", async () => {
  const sql = await readFile(migrationPath, "utf8");
  assert.ok(sql.includes("if p_now is null then"));
  assert.ok(sql.includes("billing_grace_expiry_time_required"));
  assert.ok(!sql.includes("grant execute on function public.expire_site_billing_periods"));
});

test("grace expiry scheduler is a single idempotent five-minute Testing001 job", async () => {
  const schedulePath = new URL("../../supabase/migrations/20261124094756_schedule_site_billing_grace_expiry.sql", import.meta.url);
  const sql = await readFile(schedulePath, "utf8");
  assert.ok(sql.includes("where jobname = 'dimw-expire-site-billing-grace-periods'"));
  const unscheduleIndex = sql.indexOf("perform cron.unschedule(existing_job_id)");
  const scheduleIndex = sql.indexOf("perform cron.schedule(");
  assert.ok(unscheduleIndex >= 0 && scheduleIndex > unscheduleIndex, "existing named job must be removed before replacement");
  assert.ok(sql.includes("'*/5 * * * *'"));
  assert.ok(sql.includes("'select public.expire_site_billing_grace_periods();'"));
  assert.ok(sql.includes("Testing001 only"));
  assert.ok(!sql.includes("public.site_publications"));
  assert.ok(!sql.includes("site_drafts"));
});

test("grace expiry RPC has no browser execution grant and accepts only the service role", async () => {
  const sql = await readFile(migrationPath, "utf8");
  const grants = sql.slice(sql.indexOf("revoke all on function"), sql.indexOf("comment on function"));
  assert.ok(grants.includes("from public, anon, authenticated"));
  assert.ok(grants.includes("to service_role"));
  assert.ok(!grants.includes("to anon"));
  assert.ok(!grants.includes("to authenticated"));
});


test("a paused billing account does not imply public website access has been disabled", async () => {
  const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
  const workspace = await readFile(workspacePath, "utf8");
  assert.ok(workspace.includes('status === "paused"'));
  assert.ok(workspace.includes("Billing access controls are not enabled in this Preview."));
  const sql = await readFile(migrationPath, "utf8");
  assert.ok(!sql.includes("is_published = false"));
  assert.ok(!sql.includes("update public.site_projects"));
  assert.ok(!sql.includes("delete from public.site_publications"));
});
