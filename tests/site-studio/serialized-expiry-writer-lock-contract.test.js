import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/migrations/20261204094341_serialized_expiry_and_unpublish_writer_protocol.sql", import.meta.url),
  "utf8",
);

test("expiry worker serializes owner, project, project row, publication, then billing", () => {
  const start = proposal.indexOf("create or replace function public.expire_site_publication_entitlements");
  const end = proposal.indexOf("$function$;", start) + "$function$;".length;
  assert.ok(start >= 0 && end > start);
  const worker = proposal.slice(start, end);

  const ownerLock = worker.indexOf("hashtextextended(v_candidate.owner_user_id::text, 0)");
  const projectLock = worker.indexOf("site-test-payment:");
  const publicationLock = worker.indexOf("from public.site_publications publication");
  const billingLock = worker.indexOf("select billing.* into v_billing");
  const projectRowLock = worker.indexOf("select project.* into v_project");
  assert.ok(ownerLock >= 0);
  assert.ok(ownerLock < projectLock);
  assert.ok(projectLock < projectRowLock);
  assert.ok(projectRowLock < publicationLock);
  assert.ok(publicationLock < billingLock);
  assert.match(worker, /for update/i);
  assert.doesNotMatch(worker, /for update skip locked/i);
  assert.match(worker, /private\.account_deletion_jobs/);
  assert.match(worker, /if not coalesce\(v_should_expire, false\) then/);
});

test("public unpublish takes the shared owner/project lock before row locks", () => {
  const start = proposal.indexOf("create or replace function public.unpublish_site");
  const end = proposal.indexOf("create or replace function public.expire_site_publication_entitlements");
  assert.ok(start >= 0 && end > start);
  const unpublish = proposal.slice(start, end);
  const ownerGuard = unpublish.indexOf("private.is_active_account_for_write");
  const projectLock = unpublish.indexOf("site-test-payment:");
  const rowLock = unpublish.indexOf("for update");
  const publicationWrite = unpublish.indexOf("update public.site_publications");
  const projectWrite = unpublish.indexOf("update public.site_projects");
  assert.ok(ownerGuard >= 0 && ownerGuard < projectLock);
  assert.ok(projectLock < rowLock);
  assert.ok(rowLock < publicationWrite);
  assert.ok(publicationWrite < projectWrite);
  assert.match(unpublish, /set search_path = ''/i);
});

test("safe expiry proposal does not add authenticated private publication RPCs", () => {
  assert.doesNotMatch(proposal, /private\.publish_site_version_internal/i);
  assert.doesNotMatch(proposal, /private\.unpublish_site_internal/i);
  assert.match(proposal, /revoke all on function public\.expire_site_publication_entitlements\(timestamptz,integer\)[\s\S]*from public, anon, authenticated/i);
  assert.match(proposal, /grant execute on function public\.expire_site_publication_entitlements\(timestamptz,integer\)[\s\S]*to service_role/i);
  assert.match(proposal, /pg_cron must be installed\/approved separately/i);
});
