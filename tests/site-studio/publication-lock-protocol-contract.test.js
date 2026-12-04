import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130094238_restore_publication_project_lock_protocol.sql", import.meta.url),
  "utf8",
);
const recoveryMigration = await readFile(
  new URL("../../supabase/migrations/20261204100300_site_publishing_customer_order_recovery.sql", import.meta.url),
  "utf8",
);

const publishStart = migration.indexOf("create or replace function private.publish_site_version_internal");
const unpublishStart = migration.indexOf("create or replace function private.unpublish_site_internal");
const expireStart = migration.indexOf("create or replace function public.expire_site_publication_entitlements");
const verifyStart = migration.indexOf("do $verify$");
const publish = migration.slice(publishStart, unpublishStart);
const unpublish = migration.slice(unpublishStart, expireStart);
const expire = migration.slice(expireStart, verifyStart);

test("publication takes the active-account owner lock before project mutex and draft row lock", () => {
  assert.ok(publishStart >= 0 && unpublishStart > publishStart);
  const ownerGuard = publish.indexOf("private.is_active_account_for_write");
  const projectLock = publish.indexOf("site-test-payment:");
  const draftRowLock = publish.indexOf("for update");
  assert.ok(ownerGuard >= 0 && projectLock > ownerGuard && draftRowLock > projectLock);
  assert.match(publish, /on conflict on constraint site_publications_pkey/i);
  assert.match(publish, /set search_path = ''/i);
  assert.match(publish, /v_draft\.project_id is distinct from v_project_id/i);
});

test("unpublish serializes on the same project mutex before publication writes", () => {
  const ownerGuard = unpublish.indexOf("private.is_active_account_for_write");
  const projectLock = unpublish.indexOf("site-test-payment:");
  const publicationWrite = unpublish.indexOf("update public.site_publications");
  assert.ok(ownerGuard >= 0 && projectLock > ownerGuard && publicationWrite > projectLock);
  assert.match(unpublish, /set search_path = ''/i);
});

test("expiry discovers candidates without row locks and follows owner-project-publication-billing order", () => {
  const candidateLoop = expire.indexOf("for v_candidate in");
  const candidateLoopEnd = expire.indexOf("  loop", candidateLoop);
  const candidateQuery = expire.slice(candidateLoop, candidateLoopEnd);
  const ownerLock = expire.indexOf("hashtextextended(v_candidate.owner_user_id::text, 0)");
  const projectLock = expire.indexOf("site-test-payment:");
  const publicationLock = expire.indexOf("from public.site_publications publication");
  const billingLock = expire.indexOf("select billing.* into v_billing");
  const projectRowLock = expire.indexOf("select project.* into v_project");
  const eligibilityRecheck = expire.indexOf("v_should_expire :=");
  const rejectNotDue = expire.indexOf("if not coalesce(v_should_expire, false)");
  const billingWrite = expire.indexOf("update public.site_billing_accounts billing");
  const publicationWrite = expire.indexOf("update public.site_publications publication");
  const projectWrite = expire.indexOf("update public.site_projects project");

  assert.ok(candidateLoop >= 0 && candidateLoopEnd > candidateLoop);
  assert.doesNotMatch(candidateQuery, /for update/i);
  assert.match(candidateQuery, /order by billing\.owner_user_id, billing\.project_id/i);
  assert.ok(ownerLock > candidateLoopEnd && projectLock > ownerLock);
  assert.ok(publicationLock > projectLock && billingLock > publicationLock);
  assert.ok(projectRowLock > billingLock);
  assert.ok(eligibilityRecheck > projectRowLock);
  assert.ok(rejectNotDue > eligibilityRecheck);
  assert.ok(billingWrite > rejectNotDue);
  assert.ok(publicationWrite > billingWrite && projectWrite > publicationWrite);
  assert.match(expire, /private\.account_deletion_jobs/);
  assert.doesNotMatch(expire, /for update skip locked/i);
  assert.match(expire, /for update/i);
  assert.match(expire, /set search_path = ''/i);
});

test("migration verifies publication key, version uniqueness, and role boundaries", () => {
  const verify = migration.slice(verifyStart);
  assert.match(verify, /site_publications_pkey/);
  assert.match(verify, /site_publications_service_role_dml_boundary_invalid/);
  assert.match(migration, /revoke all privileges on table public\.site_publications from service_role/);
  assert.match(verify, /site_versions_project_id_version_number_key/);
  assert.match(verify, /has_function_privilege\('authenticated'[\s\S]*publish_site_version_internal/);
  assert.match(verify, /has_function_privilege\('service_role'[\s\S]*expire_site_publication_entitlements/);
  assert.match(verify, /site_expiry_lock_order_or_acl_invalid/);
  assert.match(verify, /v_expire_billing_lock < v_expire_project_row_lock/);
  assert.match(migration, /revoke all on function public\.expire_site_publication_entitlements[\s\S]*from public, anon, authenticated/i);
});


test("customer recovery takes owner and project mutexes before changing order state", () => {
  const fnStart = recoveryMigration.indexOf("create or replace function public.get_my_site_publishing_order_reconciliation_context");
  const fnEnd = recoveryMigration.indexOf("$function$;", fnStart);
  const recovery = recoveryMigration.slice(fnStart, fnEnd);
  const lookup = recovery.indexOf("select o.project_id into v_project_id");
  const ownerLock = recovery.indexOf("hashtextextended(v_owner_id::text, 0)");
  const projectLock = recovery.indexOf("site-test-payment:");
  const orderTransition = recovery.indexOf("update private.site_publishing_orders");
  const responseLookup = recovery.indexOf("return query");
  assert.ok(fnStart >= 0 && fnEnd > fnStart);
  assert.ok(lookup >= 0 && ownerLock > lookup && projectLock > ownerLock);
  assert.ok(orderTransition > projectLock && responseLookup > orderTransition);
  assert.match(recovery, /o\.owner_user_id = v_owner_id/);
  assert.match(recovery, /o\.project_id = v_project_id/);
  assert.match(recovery, /o\.status = 'requesting'/);
  assert.match(recovery, /pg_catalog\.clock_timestamp\(\) - interval '2 minutes'/);
  assert.match(recovery, /security definer[\s\S]*set search_path = ''/i);
  assert.match(recoveryMigration, /revoke all on function public\.get_my_site_publishing_order_reconciliation_context[\s\S]*from public, anon/i);
  assert.match(recoveryMigration, /grant execute on function public\.get_my_site_publishing_order_reconciliation_context[\s\S]*to authenticated/i);
});
